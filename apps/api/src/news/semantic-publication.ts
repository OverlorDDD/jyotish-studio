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
const DAY=86400000;
export const SEMANTIC_MAX_CYCLE=12,SEMANTIC_MAX_DAY=80,SEMANTIC_PENDING_LIMIT=24;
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
export function chooseSemanticPublications(rows:readonly Prepared[],limit:number,chars:number,archiveRemaining:(topic:Topic)=>number,now:Date){
 const out:Prepared[]=[],seen=new Set<string>(),publisher=new Map<string,number>(),older=new Map<Topic,number>();
 // All fresh items precede archives, with topic round robin inside each class.
 for(const fresh of [true,false]){
  const groups=TOPICS.map(t=>rows.filter(r=>r.topic===t&&(+now-+r.publishedAt<=DAY)===fresh).sort((a,b)=>+b.publishedAt-+a.publishedAt||a.urlHash.localeCompare(b.urlHash)||a.sourceKey.localeCompare(b.sourceKey)));
  while(out.length<limit&&groups.some(g=>g.length)){
   for(const g of groups)while(g.length&&out.length<limit){
    const r=g.shift()!,key=r.data.source.toLowerCase(),archive=r.kind==='evergreen'&&!fresh;
    const left=older.get(r.topic)??Math.max(0,Math.min(4,archiveRemaining(r.topic)));
    if(seen.has(r.urlHash)||(publisher.get(key)??0)>=3||archive&&left<=0||r.estimatedChars>chars)continue;
    seen.add(r.urlHash);publisher.set(key,(publisher.get(key)??0)+1);if(archive)older.set(r.topic,left-1);
    chars-=r.estimatedChars;out.push(r);break;
   }
  }
 }
 return out;
}
export async function promoteSemanticPool(db:PrismaService,now:Date,archiveRemaining:(topic:Topic)=>number,env=process.env){
 const sources=semanticPublicationSources(env),byKey=new Map(sources.map(s=>[s.key,s]));
 // Accept either existing approved Azure scope. V3 rows are metadata-only;
 // the existing editor prioritizes headlines and has no excerpt for these rows.
 if(!sources.length||env.NEWS_TRANSLATION_ENABLED==='0'||!newsScopeApproved(env)||selectedNewsTranslationProvider(env)!=='azure')return 0;
 const since=new Date(+now-DAY),limit=azureNewsMonthlyCharLimit(env),ceiling=env.NEWS_AZURE_PACING_ENABLED==='0'?limit:utcNewsAccruedCharCeiling(now,limit);
 const [usage,added,pending]=await Promise.all([
  db.newsTranslationUsage.findUnique({where:{period:utcTranslationPeriod(now)},select:{characters:true}}),
  db.newsArticle.count({where:{editorialRuleset:RULESET,discoveredAt:{gte:since}}}),
  db.newsArticle.findMany({where:{editorialRuleset:RULESET,status:'PUBLISHED',editorialSourceKey:{in:sources.map(s=>s.key)},editorialAttempts:{lt:6},OR:[{editorialKind:'evergreen'},{editorialKind:'news',publishedAt:{gte:new Date(+now-7*DAY),lte:now}},{editorialKind:'event',editorialValidUntilDay:{gte:kyivNewsDay(+now)}}]},select:{title:true,titleUk:true,titleEn:true,language:true},take:10001})
 ]);
 if(pending.length>=10001)return 0;
 const debt=pending.filter(x=>!publicTitleForLocale(x,'uk')||!publicTitleForLocale(x,'en'));
 const capacity=Math.min(SEMANTIC_MAX_CYCLE,SEMANTIC_MAX_DAY-added,SEMANTIC_PENDING_LIMIT-debt.length);
 if(capacity<=0)return 0;
 let chars=ceiling-(usage?.characters??0);
 for(const row of debt){try{chars-=(!publicTitleForLocale(row,'uk')?headlineNmtBudgetCharacters(row.title,'uk'):0)+(!publicTitleForLocale(row,'en')?headlineNmtBudgetCharacters(row.title,'en'):0);}catch{return 0;}}
 if(chars<=0)return 0;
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
  const data=semanticPublicationData(row,source,now,env);return data?[data]:[];
 });
 const chosen=chooseSemanticPublications(candidates,capacity,chars,archiveRemaining,now);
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
   return (await tx.newsArticle.createMany({data:[c.data],skipDuplicates:true})).count;
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
 }
 return inserted;
}
