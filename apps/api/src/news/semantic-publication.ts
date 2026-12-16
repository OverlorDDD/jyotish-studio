/** Bounded V3 publication, invoked only by the existing ingestion lease.
 * No new providers, direct translation calls, schema changes or title rewrites.
 * A stored row is queued for the existing editor; public surfaces require both titles. */
import {Prisma,type NewsCandidateEvidence} from '@prisma/client';
import type {PrismaService} from '../prisma.ts';
import {canonicalUrl,publisherDomain,TOPICS,kyivNewsDay,editorialDecision,SCD_EVERGREEN_TAG,SCD_TOPIC_EVIDENCE_TAG,cleanDescription,type Topic} from '../news-domain.ts';
import {selectedNewsSources,isScd21RightsHeld,isScd21Feed,type RssSource} from '../news-sources.ts';
import {acceptedSemanticSourceKeys} from './selection.ts';
import {baseSourceKey} from './source-profile.ts';
import {shadowEvidence} from './shadow-store.ts';
import {assess,RULESET,trustedIdentity,type SemanticInput} from './semantic-taxonomy.mjs';
import {applyPrivatePage,semanticPageKeys} from './semantic-shadow.ts';
import {publicTitleForLocale,canReuseEnglishSource,isLocalizedNewsTitle} from '../news-localization.ts';
import {selectedNewsTranslationProvider,newsScopeApproved} from '../news-translation.ts';
import {azureNewsMonthlyCharLimit,utcNewsAccruedCharCeiling,utcTranslationPeriod} from '../news-translation-budget.ts';
import {headlineNmtBudgetCharacters} from '../news-headline-nmt-plan.ts';
import {DAY,SEMANTIC_MAX_DAY,SEMANTIC_OLDER_DAY,semanticCapacity,choosePublicationRows,type SemanticDateCapacity} from './semantic-capacity.ts';
export {SEMANTIC_MAX_CYCLE,SEMANTIC_MAX_DAY,SEMANTIC_PENDING_LIMIT} from './semantic-capacity.ts';
type PoolRow=NewsCandidateEvidence&{v3Topic:string|null;v3Kind:string;v3End:string|null;v3Evidence:Prisma.JsonValue;v3Decision:string};
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
export function semanticPublicationSources(env=process.env){
 const keys=acceptedSemanticSourceKeys(env);
 return selectedNewsSources(env).rss.filter(s=>keys.has(s.key)&&!isScd21RightsHeld(s.key));
}
export function semanticPublicationData(row:PoolRow,source:RssSource,now:Date,env=process.env){
 if(row.v3Decision!=='accept'||!row.metadataHash||!row.publisher||!row.language||row.feedUrl!==source.url||row.publisher!==source.name||row.topicHint!==source.hint||baseSourceKey(row.sourceKey)!==source.key||isScd21RightsHeld(source.key)||canonicalUrl(row.url)!==row.url)return null;
 const item={url:row.url,title:row.title,source:row.publisher,language:row.language,description:row.editorialDescription??undefined,categories:row.categories,publishedAt:row.publishedAt,publishedAccuracy:row.publishedAccuracy==='published'?'published' as const:'observed' as const};
 const replay=shadowEvidence(item,{sourceKey:row.sourceKey,feedUrl:source.url,hint:source.hint,allowSnippet:source.allowSnippet&&!row.archiveOnly,metadataOnly:isScd21Feed(source.key),archiveOnly:row.archiveOnly,isGdelt:false},now);
 if(!replay||replay.row.metadataHash!==row.metadataHash||replay.row.urlHash!==row.urlHash)return null;
 const v=replay.verdict,input:SemanticInput={source_key:source.key,source_topic:source.hint,url:row.url,feed_url:source.url,title:row.title,categories:row.categories,description:row.editorialDescription,published_at:row.publishedAt.toISOString(),published_accuracy:row.publishedAccuracy,shadow_decision:v.decision,shadow_topic:v.topic,shadow_kind:v.contentKind,shadow_valid_until:v.validUntilDay,shadow_evidence:v.evidence,editorial_veto:editorialDecision(row.title,row.editorialDescription??'')};
 if(!trustedIdentity(input))return null;
 const evidence=obj(row.v3Evidence),page=obj(evidence.page);
 if(evidence.originalFeedPublishedAt!==input.published_at)return null;
 let a=assess(input,+now),published=row.publishedAt;
 if(Object.keys(page).length){
  // Stored private page evidence is hash-bound. Do not reconstruct or store its
  // paragraph. If the result depends on that paragraph alone, defer it.
  if(!semanticPageKeys(env).has(source.key)||page.publicationConflict!==false||typeof page.paragraphDigest!=='string'||!/^[a-f0-9]{64}$/.test(page.paragraphDigest)||!Array.isArray(page.labels)||page.labels.length>12||page.labels.some(x=>typeof x!=='string'||x.length>100))return null;
  const date=page.publishedAt,modified=page.modifiedAt;
  if(date!==null&&(typeof date!=='string'||!Number.isFinite(Date.parse(date))||new Date(date).toISOString()!==date))return null;
  if(modified!==null&&typeof modified!=='string')return null;
  const result=applyPrivatePage(input,{paragraph:'',publishedAt:date as string|null,modifiedAt:modified as string|null,publicationConflict:false,labels:page.labels as string[]},now);
  a=result.assessment;published=new Date(result.effectivePublishedAt);
 }
 if(evidence.effectivePublishedAt!==published.toISOString()||a.decision!=='accept'||!a.topic||a.topic!==row.v3Topic||a.kind!==row.v3Kind||a.validUntil!==row.v3End||+published>+now)return null;
 if(a.kind==='event'&&(!a.validUntil||a.validUntil<kyivNewsDay(+now)))return null;
 if(a.kind==='news'&&+now-+published>7*DAY)return null;
 if(!['news','evergreen','event'].includes(a.kind))return null;
 const title=cleanDescription(row.title);
 if(title!==row.title.trim()||title.length<8||title.length>240)return null;
 const titleEn=canReuseEnglishSource(title,row.language)?title:null;
 const titleUk=/^uk(?:[-_]|$)/i.test(row.language)&&isLocalizedNewsTitle(title,'uk')?title:null;
 // Current approved translation path has a hard ledger and pacing. Cost is an
 // estimate of the first headline attempt, not a reservation or Azure quota.
 let estimatedChars=0;
 try{estimatedChars=(titleUk?0:headlineNmtBudgetCharacters(title,'uk'))+(titleEn?0:headlineNmtBudgetCharacters(title,'en'));}catch{return null;}
 return {urlHash:row.urlHash,sourceKey:source.key,topic:a.topic,kind:a.kind,publishedAt:published,estimatedChars,metadataHash:row.metadataHash,sourceRowKey:row.sourceKey,
 data:{urlHash:row.urlHash,url:row.url,title, titleUk,titleEn,source:row.publisher,language:row.language,topic:a.topic,score:a.via==='publisher_prior'?20:25,tags:[...new Set<string>([a.topic,...a.tags,SCD_TOPIC_EVIDENCE_TAG,...(a.kind==='evergreen'?[SCD_EVERGREEN_TAG,'scd:archive-link-only']:[])])],summaryKind:'no_context',publishedAccuracy:'published',publishedAt:published,editorialRuleset:RULESET,editorialSourceKey:source.key,editorialKind:a.kind,editorialValidUntilDay:a.validUntil}};
}
type Prepared=NonNullable<ReturnType<typeof semanticPublicationData>>;
export function chooseSemanticPublications(rows:readonly Prepared[],limit:number,chars:number,archiveRemaining:(topic:Topic)=>number,now:Date,policy?:SemanticDateCapacity){
 return choosePublicationRows(rows,TOPICS,limit,chars,archiveRemaining,now,policy);
}
/** Identical accounting for promotion and private admin diagnostics. */
export async function semanticPublicationBudget(db:PrismaService,now:Date,env=process.env){
 const sources=semanticPublicationSources(env);
 const since=new Date(+now-DAY),limit=azureNewsMonthlyCharLimit(env),ceiling=env.NEWS_AZURE_PACING_ENABLED==='0'?limit:utcNewsAccruedCharCeiling(now,limit);
 const [usage,added,pending]=await Promise.all([
  db.newsTranslationUsage.findUnique({where:{period:utcTranslationPeriod(now)},select:{characters:true}}),
  db.newsArticle.findMany({where:{editorialRuleset:RULESET,discoveredAt:{gt:since,lte:now}},select:{publishedAt:true,discoveredAt:true},orderBy:{discoveredAt:'desc'},take:SEMANTIC_MAX_DAY+1}),
  db.newsArticle.findMany({where:{editorialRuleset:RULESET,status:'PUBLISHED',editorialSourceKey:{in:sources.map(s=>s.key)},editorialAttempts:{lt:6},OR:[{editorialKind:'evergreen'},{editorialKind:'news',publishedAt:{gte:new Date(+now-7*DAY),lte:now}},{editorialKind:'event',editorialValidUntilDay:{gte:kyivNewsDay(+now)}}]},select:{title:true,titleUk:true,titleEn:true,language:true},take:10001})
 ]);
 const debt=pending.filter(x=>!publicTitleForLocale(x,'uk')||!publicTitleForLocale(x,'en'));
 const policy=semanticCapacity(added,debt.length,now);
 let chars=ceiling-(usage?.characters??0),estimateValid=true;
 for(const row of debt){try{chars-=(!publicTitleForLocale(row,'uk')?headlineNmtBudgetCharacters(row.title,'uk'):0)+(!publicTitleForLocale(row,'en')?headlineNmtBudgetCharacters(row.title,'en'):0);}catch{estimateValid=false;chars=0;break;}}
 const truncated=pending.length>=10001||added.length>SEMANTIC_MAX_DAY;
 const translationApproved=env.NEWS_TRANSLATION_ENABLED!=='0'&&newsScopeApproved(env)&&selectedNewsTranslationProvider(env)==='azure';
 const reason=!sources.length?'no_approved_sources':!translationApproved?'translation_not_approved':truncated?'accounting_truncated':!estimateValid?'translation_estimate_invalid':policy.capacity<=0?policy.reason:chars<=0?'translation_headroom':policy.reason;
 return {...policy,capacity:!sources.length||!translationApproved||truncated||!estimateValid||chars<=0?0:policy.capacity,
  reason,chars:Math.max(0,chars),approvedSources:sources.length,truncated,translationApproved};
}
/** Reuse the exact bounded promoter pool, including current hash replay,
 * approval and source/domain checks, for on-demand staff evidence. No writes. */
async function loadSemanticPublicationCandidates(db:PrismaService,now:Date,env:NodeJS.ProcessEnv,sources:ReturnType<typeof semanticPublicationSources>){
 if(!sources.length)return {rows:0,candidates:[]};
 const byKey=new Map(sources.map(s=>[s.key,s]));
 const since=new Date(+now-DAY);
 const keys=sources.flatMap(s=>[s.key,...Array.from({length:12},(_,i)=>'scd-archive:'+s.key+':'+(i+2))]);
 const rows=await db.$queryRaw<PoolRow[]>(Prisma.sql`
 WITH eligible AS (
 SELECT c.*,v.topic AS "v3Topic",v."contentKind" AS "v3Kind",v."validUntilDay" AS "v3End",v.evidence AS "v3Evidence",v.decision AS "v3Decision",
 ROW_NUMBER() OVER(PARTITION BY v.topic ORDER BY CASE WHEN c."publishedAt">=${since} THEN 0 ELSE 1 END,c."publishedAt" DESC,c."urlHash",c."sourceKey") AS rn
 FROM "NewsCandidateEvidence" c
 JOIN LATERAL (
 SELECT * FROM "NewsCandidateVerdict" v WHERE v."sourceKey"=c."sourceKey" AND v."urlHash"=c."urlHash" AND v."metadataHash"=c."metadataHash" AND v."rulesetVersion"=${RULESET}
 ORDER BY CASE WHEN jsonb_typeof(v.evidence->'page')='object' THEN 0 ELSE 1 END,v."decidedAt" DESC,v.id DESC LIMIT 1
 ) v ON TRUE
 WHERE c."sourceKey" IN (${Prisma.join(keys)}) AND c."metadataHash" IS NOT NULL AND c."lastSeenAt">=${new Date(+now-7*DAY)}
 AND v.decision='accept' AND v.topic IN (${Prisma.join([...TOPICS])})
 AND NOT EXISTS (SELECT 1 FROM "NewsArticle" a WHERE a."urlHash"=c."urlHash")
 ) SELECT * FROM eligible WHERE rn<=150
 `);
 const blocked=new Set((await db.newsDiscoveredSource.findMany({where:{status:'BLOCKED'},select:{domain:true}})).map(x=>x.domain));
 const candidates=rows.flatMap(row=>{
  const source=byKey.get(baseSourceKey(row.sourceKey)),host=publisherDomain(row.url);
  if(!source||!host||blocked.has(host)||blocked.has(publisherDomain(source.url)||''))return [];
  const data=semanticPublicationData(row,source,now,env);return data?[{...data,firstSeenAt:row.firstSeenAt}]:[];
 });
 return {rows:rows.length,candidates};
}
export async function semanticPromotionPreview(db:PrismaService,now:Date,env=process.env){
 const sources=semanticPublicationSources(env),policy=await semanticPublicationBudget(db,now,env);
 const {rows,candidates}=await loadSemanticPublicationCandidates(db,now,env,sources);
 const fresh=candidates.filter(r=>+r.publishedAt>=+now-DAY&&+r.publishedAt<=+now);
 const unique=new Map<string,typeof fresh[number]>();
 for(const r of fresh){const prev=unique.get(r.urlHash);if(!prev||r.firstSeenAt<prev.firstSeenAt)unique.set(r.urlHash,r);}
 const distinct=[...unique.values()];
 const selected=chooseSemanticPublications(fresh,policy.capacity,policy.chars,()=>0,now,policy);
 return {poolSourceRows:rows,distinctEligibleFresh:distinct.length,selectableFreshThisCycle:new Set(selected.map(r=>r.urlHash)).size,
  firstSeenOver30m:distinct.filter(r=>+now-+r.firstSeenAt>30*60000).length,
  oldestFirstSeenAt:distinct.reduce<Date|null>((d,r)=>!d||r.firstSeenAt<d?r.firstSeenAt:d,null)?.toISOString()??null,
  byTopic:TOPICS.map(topic=>({topic,eligibleFresh:distinct.filter(r=>r.topic===topic).length})),
  // This is a possible inherited quota pressure, not proof all candidates were eligible on first sight.
  inheritedArchivePressure:policy.olderDayUsed>SEMANTIC_OLDER_DAY&&policy.dailyFree===0&&distinct.length>0,
  policy,scope:'exact capped promotion replay, no writes; first-seen age is not time waiting since acceptance'};
}
export async function promoteSemanticPool(db:PrismaService,now:Date,archiveRemaining:(topic:Topic)=>number,env=process.env){
 const sources=semanticPublicationSources(env),byKey=new Map(sources.map(s=>[s.key,s]));
 // Accept either existing approved Azure scope; no change to provider or ledger.
 if(!sources.length)return 0;
 const policy=await semanticPublicationBudget(db,now,env);
 const {capacity,chars}=policy;
 if(capacity<=0)return 0;
 const {candidates}=await loadSemanticPublicationCandidates(db,now,env,sources);
 const chosen=chooseSemanticPublications(candidates,capacity,chars,archiveRemaining,now,policy);
 let inserted=0;
 for(const c of chosen){
  // The world lease serializes normal ingestion. Recheck current hash and
  // source block in a transaction before the unique URL insert.
  inserted+=await db.$transaction(async tx=>{
   const row=await tx.newsCandidateEvidence.findUnique({where:{sourceKey_urlHash:{sourceKey:c.sourceRowKey,urlHash:c.urlHash}},select:{metadataHash:true}});
   if(row?.metadataHash!==c.metadataHash)return 0;
   const source=byKey.get(c.sourceKey)!;
   const domains=[publisherDomain(c.data.url),publisherDomain(source.url)].filter((d):d is string=>!!d);
   if(await tx.newsDiscoveredSource.count({where:{domain:{in:domains},status:'BLOCKED'}}))return 0;
   return (await tx.newsArticle.createMany({data:[{...c.data,discoveredAt:now}],skipDuplicates:true})).count;
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
 }
 return inserted;
}
