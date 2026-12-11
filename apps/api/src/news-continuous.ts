/** SCD30 source-side evidence. Store only bounded attributable metadata;
 * no copied descriptions, public exposure or remote requests from this module. */
import {createHash} from 'node:crypto';
import type {PrismaService} from './prisma.ts';
import {canonicalUrl,TOPICS,type Candidate,type Topic} from './news-domain.ts';
import {portalEligible,selectPublicNewsRows,compareLatestPortalRows,PUBLIC_SELECT} from './news-portal-policy.ts';
import {publicTitleForLocale} from './news-localization.ts';
const DAY=86400000;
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
  create:row,update:{lastSeenAt:now,title:row.title,
   ...(row.publishedAccuracy==='published'?{publishedAt:row.publishedAt,publishedAccuracy:row.publishedAccuracy}:{})}
 })));
 return rows;
}
export async function recordCandidateDecision(db:PrismaService,sourceKey:string,url:string,decision:string,actualTopic?:string){
 const key=evidenceKey(url);if(!key)return;
 await db.newsCandidateEvidence.updateMany({where:{sourceKey,urlHash:key.urlHash},data:{decision:decision.slice(0,80),actualTopic:actualTopic??null}});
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
export async function continuousSnapshot(db:PrismaService,now=new Date()){
 const since=new Date(+now-DAY);
 const [states,observed]=await Promise.all([
  db.newsSourceState.findMany({orderBy:{lastAttemptAt:'desc'},take:1001}),
  db.newsCandidateEvidence.findMany({where:{publishedAccuracy:'published',publishedAt:{gte:since,lte:now},NOT:{sourceKey:{startsWith:'scd-archive:'}}},orderBy:[{publishedAt:'desc'},{sourceKey:'asc'}],take:2001})
 ]);
 const rows=observed.slice(0,2000);
 const unique=new Map(rows.map(r=>[r.urlHash,r]));
 const hashes=[...unique.keys()];
 const articles=hashes.length?await db.newsArticle.findMany({where:{urlHash:{in:hashes}},select:{...PUBLIC_SELECT,urlHash:true,status:true}}):[];
 const map=new Map(articles.map(a=>[a.urlHash,a]));
 const visible=new Set<string>();
 // Reconcile the sample with the complete same-policy category window,
 // not with a filtered subset of candidate evidence.
 for(const topic of TOPICS){
  const {loadPublicNewsCandidates}=await import('./news-portal-policy.ts');
  const pool=await loadPublicNewsCandidates(db,{status:'PUBLISHED',topic});
  const sorted=pool.filter(a=>portalEligible(a,+now)).sort((a,b)=>compareLatestPortalRows(a,b,+now));
  const en=new Set(selectPublicNewsRows(sorted,'en').slice(0,960).map(a=>a.id));
  for(const a of selectPublicNewsRows(sorted,'uk').slice(0,960))if(en.has(a.id))visible.add(a.id);
 }
 const counts:Record<string,number>={},byTopic:Record<string,Record<string,number>>={};
 const misses:{sourceKey:string;title:string;url:string;reason:string;publishedAt:Date}[]=[];
 for(const row of unique.values()){
  const a=map.get(row.urlHash),reason=candidateVisibility(row.decision,a,Boolean(a&&portalEligible(a,+now)),Boolean(a&&visible.has(a.id)));
  counts[reason]=(counts[reason]??0)+1;
  const t=byTopic[a?.topic??row.topicHint]??={};t[reason]=(t[reason]??0)+1;
  if(reason!=='visible_bilingual'&&misses.length<30)misses.push({sourceKey:row.sourceKey,title:row.title,url:row.url,reason,publishedAt:row.publishedAt});
 }
 return {generatedAt:now.toISOString(),window:'rolling24h',uniqueCandidates:unique.size,truncated:observed.length>2000||states.length>1000,counts,byTopic,misses,states:states.slice(0,1000),scope:'Recorded source candidates since SCD30; duplicate URLs collapsed; visibility reconciled against category feeds'};
}
