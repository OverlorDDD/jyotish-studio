/** SCD30 source-side evidence. Store only bounded attributable metadata;
 * no copied descriptions, public exposure or remote requests from this module. */
import {createHash,randomUUID} from 'node:crypto';
import type {PrismaService} from './prisma.ts';
import {canonicalUrl,TOPICS,kyivNewsDay,kyivNewsDayStart,type Candidate,type Topic} from './news-domain.ts';
import {portalEligible,selectPublicNewsRows,compareLatestPortalRows,PUBLIC_SELECT,loadPublicNewsCandidates,isArchiveImport} from './news-portal-policy.ts';
import {publicTitleForLocale} from './news-localization.ts';
import {sourceKindFor,selectedNewsSources} from './news-sources.ts';
import {newsStability,type ReferenceSchedule} from './news-stability.ts';
import {news5rShadowEnabled} from './news/selection.ts';
import {appendLegacyVerdict} from './news/shadow-store.ts';
const DAY=86400000;
/** Prefer successful or pending evidence over source-specific rejects for duplicate URLs. */
function uniqueEvidence<T extends {urlHash:string;decision:string}>(rows:readonly T[]){
 const rank=(r:T)=>r.decision==='accepted'||r.decision==='duplicate'?2:r.decision==='pending'||r.decision==='item_write_error'?1:0;
 const map=new Map<string,T>();for(const row of rows){const previous=map.get(row.urlHash);if(!previous||rank(row)>rank(previous))map.set(row.urlHash,row);}return map;
}
export const continuousNewsEnabled=(env=process.env)=>env.NEWS_SCD30_ENABLED==='1';
export const evidenceKey=(url:string)=>{const u=canonicalUrl(url);return u&&u.length<=2048?{url:u,urlHash:createHash('sha256').update(u).digest('hex')}:null;};
export function evidenceRows(sourceKey:string,hint:Topic,items:readonly Candidate[],now:Date){
 const rows=new Map<string,{sourceKey:string;urlHash:string;url:string;title:string;topicHint:Topic;publishedAt:Date;publishedAccuracy:string;lastSeenAt:Date}>();
 for(const item of items.slice(0,150)){
  const key=evidenceKey(item.url);
  if(!key||!Number.isFinite(+item.publishedAt))continue;
  rows.set(key.urlHash,{sourceKey,...key,title:item.title.slice(0,300),topicHint:hint,publishedAt:item.publishedAt,publishedAccuracy:item.publishedAccuracy==='published'?'published':'observed',lastSeenAt:now});
 }
 return [...rows.values()];
}
export async function recordSourceCandidates(db:PrismaService,sourceKey:string,hint:Topic,items:readonly Candidate[],now:Date){
 const rows=evidenceRows(sourceKey,hint,items,now);
 // A bounded transaction precedes editorial processing, so a crash leaves
 // a detectable pending candidate rather than silently losing it.
 if(rows.length)await db.$transaction(rows.map(row=>db.newsCandidateEvidence.upsert({
  where:{sourceKey_urlHash:{sourceKey:row.sourceKey,urlHash:row.urlHash}},
  create:row,update:{lastSeenAt:now,title:row.title,topicHint:row.topicHint,metadataHash:null,
   ...(row.publishedAccuracy==='published'?{publishedAt:row.publishedAt,publishedAccuracy:row.publishedAccuracy}:{})}
 })));
 return rows;
}
export async function recordCandidateDecision(db:PrismaService,sourceKey:string,url:string,decision:string,actualTopic?:string){
 const key=evidenceKey(url);if(!key)return;
 await db.newsCandidateEvidence.updateMany({where:{sourceKey,urlHash:key.urlHash},data:{decision:decision.slice(0,80),actualTopic:actualTopic??null}});
 if(news5rShadowEnabled())await appendLegacyVerdict(db,sourceKey,key.urlHash,decision.slice(0,80),actualTopic).catch(()=>console.warn('[news5r] legacy verdict unavailable'));
}
export async function recordSourceState(db:PrismaService,input:{key:string;now:Date;status:string;failure:string|null;retryUntil:number;rawCount:number;freshCount:number;acceptedCount:number;latestDate:Date|null}){
 if(input.status==='cooldown')return; // not a network attempt
 const ok=input.status==='ok'||input.status==='empty';
 const data={lastAttemptAt:input.now,lastStatus:input.status,lastError:input.failure?.slice(0,300)??null,
  retryUntil:input.retryUntil>+input.now?new Date(input.retryUntil):null};
 await db.newsSourceState.upsert({where:{key:input.key},create:{key:input.key,...data,
  lastSuccessAt:ok?input.now:null,lastPublisherDate:input.latestDate,rawCount:input.rawCount,freshCount:input.freshCount,acceptedCount:input.acceptedCount,failureStreak:ok?0:1},
  update:{...data,...(ok?{lastSuccessAt:input.now,rawCount:input.rawCount,freshCount:input.freshCount,acceptedCount:input.acceptedCount,failureStreak:0,
   ...(input.latestDate?{lastPublisherDate:input.latestDate}:{})}:{failureStreak:{increment:1}})}});
}
export async function rawSourceYield(db:PrismaService,now:Date){
 const week=new Date(+now-7*DAY);
 const rows=await db.newsCandidateEvidence.groupBy({by:['sourceKey'],where:{publishedAccuracy:'published',publishedAt:{gte:week,lte:now},NOT:{sourceKey:{startsWith:'scd-archive:'}}},_count:{_all:true}});
 return new Map(rows.map(r=>[r.sourceKey,r._count._all]));
}
export function candidateVisibility(decision:string,article:{status:string;title:string;language:string;titleUk?:string|null;titleEn?:string|null}|undefined,eligible:boolean,visible:boolean){
 if(!article)return decision==='accepted'||decision==='duplicate'?'missing_article':decision;
 if(article.status!=='PUBLISHED')return 'moderated';
 if(!eligible)return 'portal_rejected';
 if(!publicTitleForLocale(article,'uk')||!publicTitleForLocale(article,'en'))return 'translation_pending';
 return visible?'visible_bilingual':'deduped_or_outside_window';
}
/** Administrator only. 24h publisher-dated evidence; bounded sample, not
 * total global publisher capacity. Identical URL across sources is counted once. */
export async function continuousSnapshot(db:PrismaService,now=new Date(),references:readonly ReferenceSchedule[]=[]){
 const since=new Date(+now-DAY);
 const [states,observed]=await Promise.all([
  db.newsSourceState.findMany({orderBy:{lastAttemptAt:'desc'},take:1001}),
  db.newsCandidateEvidence.findMany({where:{publishedAccuracy:'published',publishedAt:{gte:since,lte:now},NOT:{sourceKey:{startsWith:'scd-archive:'}}},orderBy:[{publishedAt:'desc'},{sourceKey:'asc'}],take:2001})
 ]);
 const rows=observed.slice(0,2000);
 const unique=uniqueEvidence(rows);
 const hashes=[...unique.keys()];
 const articles=hashes.length?await db.newsArticle.findMany({where:{urlHash:{in:hashes}},select:{...PUBLIC_SELECT,urlHash:true,status:true}}):[];
 const map=new Map(articles.map(a=>[a.urlHash,a]));
 const visible=new Set<string>(),rolling:Partial<Record<Topic,number>>={};
 // Reconcile the sample with the complete same-policy category window,
 // not with a filtered subset of candidate evidence.
 for(const topic of TOPICS){
  const pool=await loadPublicNewsCandidates(db,{status:'PUBLISHED',topic});
  const sorted=pool.filter(a=>portalEligible(a,+now)).sort((a,b)=>compareLatestPortalRows(a,b,+now));
  const en=new Set(selectPublicNewsRows(sorted,'en').slice(0,960).map(a=>a.id));
  const both=selectPublicNewsRows(sorted,'uk').slice(0,960).filter(a=>en.has(a.id));
  for(const a of both)visible.add(a.id);
  rolling[topic]=both.filter(a=>sourceKindFor(a)!=='own'&&!isArchiveImport(a)&&a.publishedAccuracy==='published'&&a.publishedAt>=since&&a.publishedAt<=now).length;
 }
 const counts:Record<string,number>={},byTopic:Record<string,Record<string,number>>={};
 const misses:{sourceKey:string;title:string;url:string;reason:string;publishedAt:Date}[]=[];
 for(const row of unique.values()){
  const a=map.get(row.urlHash),reason=candidateVisibility(row.decision,a,Boolean(a&&portalEligible(a,+now)),Boolean(a&&visible.has(a.id)));
  counts[reason]=(counts[reason]??0)+1;
  const t=byTopic[a?.topic??row.topicHint]??={};t[reason]=(t[reason]??0)+1;
  if(reason!=='visible_bilingual'&&misses.length<30)misses.push({sourceKey:row.sourceKey,title:row.title,url:row.url,reason,publishedAt:row.publishedAt});
 }
 const daily=await db.newsDailyMetric.findMany({where:{day:{gte:kyivNewsDay(+now-14*DAY)}},orderBy:[{day:'desc'},{topic:'asc'}],take:120});
 const configured=selectedNewsSources();
 const schedule=[...configured.rss.map(s=>({key:s.key,topic:s.hint,format:'text' as const,interval:(s.reserve?6:12)*3600000,reserve:s.reserve})),...configured.gdelt.map(([key,_query,topic])=>({key:'gdelt-'+key,topic,format:'index' as const,interval:12*3600000})),...references];
 const stability=newsStability(daily,rolling,schedule,states,now);
 return {generatedAt:now.toISOString(),window:'rolling24h',daily:daily.map(d=>({...d,videoCurrent:null})),stability,uniqueCandidates:unique.size,truncated:observed.length>2000||states.length>1000,counts,byTopic,misses,states:states.slice(0,1000).map(s=>/^scd\d+-video:/.test(s.key)?{...s,rawCount:null,freshCount:null,acceptedCount:null,lastPublisherDate:null}:s),scope:'Recorded source candidates since SCD30; duplicate URLs collapsed; visibility reconciled against category feeds'};
}

/** Separate source/translation/visibility evidence. Unknown before coverage.
 * Used for persistent daily watchdog, not to loosen editorial checks. */
export function watchdogStatus(x:{configured:number;observed:number;failed:number;candidates:number;visible:number;pending:number;rejected:number}){
 if(x.visible>=5)return 'target_met';
 if(!x.configured||!x.observed)return 'source_unobserved';
 if(x.failed>=x.observed)return 'source_failures';
 if(x.pending>0)return 'translation_or_processing_gap';
 if(x.rejected>0&&x.candidates>=5)return 'classification_or_portal_gap';
 return x.candidates<5?'source_supply_gap':'below_target';
}
export async function observeDailyNews(db:PrismaService,now=new Date(),references:readonly ReferenceSchedule[]=[]){
 if(!continuousNewsEnabled())return;
 const token=randomUUID(),lease='scd30-watchdog';
 await db.newsIngestionLease.upsert({where:{id:lease},create:{id:lease,token:'unclaimed',expiresAt:new Date(0)},update:{}});
 if(!(await db.newsIngestionLease.updateMany({where:{id:lease,expiresAt:{lte:now}},data:{token,expiresAt:new Date(+now+5*60000)}})).count)return;
 try{
  const day=kyivNewsDay(+now),start=kyivNewsDayStart(now),since=new Date(+now-DAY);
  const configured=selectedNewsSources().rss;
  const [states,candidates,refs]=await Promise.all([
   db.newsSourceState.findMany({where:{key:{in:configured.map(s=>s.key)}}}),
   db.newsCandidateEvidence.findMany({where:{publishedAccuracy:'published',publishedAt:{gte:start,lte:now},NOT:{sourceKey:{startsWith:'scd-archive:'}}},select:{urlHash:true,topicHint:true,actualTopic:true,decision:true},take:10001}),
   db.newsReference.groupBy({by:['topic','format'],where:{expiresAt:{gt:now},sourceKey:{in:references.filter(s=>s.format!=='video').map(s=>s.key)},format:{not:'video'}},_count:{_all:true}})
  ]);
  if(candidates.length>10000)throw Error('SCD30 daily candidate sample capped; no false exact daily count');
  const distinctCandidates=[...uniqueEvidence(candidates).values()];
  for(const topic of TOPICS){
   const pool=await loadPublicNewsCandidates(db,{status:'PUBLISHED',topic});
   const eligible=pool.filter(a=>portalEligible(a,+now)).sort((a,b)=>compareLatestPortalRows(a,b,+now));
   const rows=(['uk','en'] as const).flatMap(locale=>selectPublicNewsRows(eligible,locale).slice(0,960).filter(a=>sourceKindFor(a)!=='own'&&!isArchiveImport(a)&&a.publishedAccuracy==='published'&&a.publishedAt>=since&&a.publishedAt<=now).map(a=>({articleId:a.id,locale,topic,publisherDate:a.publishedAt,firstObservedAt:now})));
   if(rows.length)await db.newsVisibilityObservation.createMany({data:rows,skipDuplicates:true});
   const observed=await db.newsVisibilityObservation.findMany({where:{topic,publisherDate:{gte:start,lte:now},firstObservedAt:{gte:start,lte:now}},select:{articleId:true,locale:true}});
   const en=new Set(observed.filter(r=>r.locale==='en').map(r=>r.articleId));
   const visible=observed.filter(r=>r.locale==='uk'&&en.has(r.articleId)).length;
   const raw=distinctCandidates.filter(r=>(r.actualTopic??r.topicHint)===topic);
   const articleMap=new Map(pool.flatMap(a=>{const key=evidenceKey(a.url);return key?[[key.urlHash,a] as const]:[];}));
   const processingGap=raw.filter(r=>{const a=articleMap.get(r.urlHash);return a?portalEligible(a,+now)&&(!publicTitleForLocale(a,'uk')||!publicTitleForLocale(a,'en')):r.decision==='pending'||r.decision==='item_write_error';}).length;
   const keys=new Set(configured.filter(s=>s.hint===topic).map(s=>s.key));
   const health=states.filter(s=>keys.has(s.key)&&+s.lastAttemptAt>=+since);
   const status=watchdogStatus({configured:keys.size,observed:health.length,failed:health.filter(s=>s.lastStatus==='error').length,candidates:raw.length,visible,
    pending:processingGap,
    rejected:raw.filter(r=>!['accepted','duplicate','pending'].includes(r.decision)).length});
   const count=(format:string)=>refs.find(r=>r.topic===topic&&r.format===format)?._count._all??0;
   const data={lastRunAt:now,candidateCount:raw.length,visibleBoth:visible,videoCurrent:0,researchCurrent:count('research'),socialCurrent:count('social'),status};
   await db.newsDailyMetric.upsert({where:{day_topic:{day,topic}},create:{day,topic,firstRunAt:now,...data},update:{...data,runs:{increment:1}}});
  }
  await db.newsVisibilityObservation.deleteMany({where:{firstObservedAt:{lt:new Date(+now-90*DAY)}}});
  await db.newsDailyMetric.deleteMany({where:{day:{lt:kyivNewsDay(+now-90*DAY)}}});
 }finally{await db.newsIngestionLease.updateMany({where:{id:lease,token},data:{token:'unclaimed',expiresAt:new Date(0)}});}
}
