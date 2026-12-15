import type {PrismaService} from '../prisma.ts';
import {Prisma,type NewsCandidateEvidence} from '@prisma/client';
import {canonicalUrl,publisherDomain,SCD_EVERGREEN_TAG,SCD_TOPIC_EVIDENCE_TAG,TOPICS,kyivNewsDay,type Topic} from '../news-domain.ts';
import {selectedNewsSources,isScd21RightsHeld,isScd21Feed} from '../news-sources.ts';
import {acceptedSourceKeys,acceptedSemanticSourceKeys,evaluateEditorial,NEWS5R_RULESET,selectEditorialCandidates,type RankedCandidate} from './selection.ts';
import {baseSourceKey} from './source-profile.ts';
import {shadowEvidence} from './shadow-store.ts';
import {RULESET as SEMANTIC_RULESET} from './semantic-taxonomy.mjs';
import {publicTitleForLocale} from '../news-localization.ts';
import {promoteSemanticPool} from './semantic-publication.ts';
export type PublishedVerdict={editorialRuleset?:string|null;editorialSourceKey?:string|null;editorialKind?:string|null;editorialValidUntilDay?:string|null;publishedAt?:Date;publishedAccuracy?:string|null};
const DAY=86400000;
export function activatedSources(env=process.env){
 const keys=new Set([...acceptedSourceKeys(env),...acceptedSemanticSourceKeys(env)]);
 return selectedNewsSources(env).rss.filter(s=>keys.has(s.key)&&!isScd21RightsHeld(s.key));
}
export function storedVerdictVisible(row:PublishedVerdict,now=Date.now(),env=process.env){
 if(!row.editorialRuleset)return true; // preserve legacy compatibility
 if(![NEWS5R_RULESET,SEMANTIC_RULESET].includes(row.editorialRuleset)||row.editorialRuleset!==env.NEWS5R_ACCEPTED_RULESET||!row.editorialSourceKey||row.publishedAccuracy!=='published'||!row.publishedAt||!Number.isFinite(+row.publishedAt)||+row.publishedAt>now)return false;
 if(!activatedSources(env).some(s=>s.key===row.editorialSourceKey))return false;
 if(row.editorialKind==='evergreen')return !row.editorialValidUntilDay;
 if(row.editorialKind==='news')return now-+row.publishedAt<=7*DAY&&!row.editorialValidUntilDay;
 return row.editorialKind==='event'&&Boolean(row.editorialValidUntilDay&&/^\d{4}-\d{2}-\d{2}$/.test(row.editorialValidUntilDay)&&row.editorialValidUntilDay>=kyivNewsDay(now));
}
/** V3 stored queue rows can be translated but not publicly served until BOTH
 * locale titles pass the existing localization guard. Legacy/V2 unchanged. */
export function publicVerdictVisible(row:PublishedVerdict&{title:string;titleUk?:string|null;titleEn?:string|null;language?:string|null},now=Date.now(),env=process.env){
 return storedVerdictVisible(row,now,env)&&(row.editorialRuleset!==SEMANTIC_RULESET||Boolean(publicTitleForLocale(row,'uk')&&publicTitleForLocale(row,'en')));
}
/** A pure, fail-closed public row builder. No inferred dates, summary, image,
 * title rewriting, or changes to existing publisher records. */
export function publicationData(row:{urlHash:string;url:string;title:string;publisher:string;language:string;publishedAt:Date;sourceKey:string},assessment:ReturnType<typeof evaluateEditorial>,now:Date){
 if(assessment.decision!=='accept'||!assessment.topic||!canonicalUrl(row.url)||!Number.isFinite(+row.publishedAt)||+row.publishedAt>+now)return null;
 if(assessment.contentKind==='event'&&(!assessment.validUntil||assessment.validUntil<kyivNewsDay(+now)))return null;
 if(assessment.contentKind==='news'&&+now-+row.publishedAt>7*DAY)return null;
 if(!['news','evergreen','event'].includes(assessment.contentKind))return null;
 return {urlHash:row.urlHash,url:row.url,title:row.title,source:row.publisher,language:row.language,topic:assessment.topic,score:assessment.score*5,
  tags:[...new Set<string>([assessment.topic,...(assessment.evidence.matchedTopics??[])])].concat(SCD_TOPIC_EVIDENCE_TAG,...(assessment.contentKind==='evergreen'?[SCD_EVERGREEN_TAG,'scd:archive-link-only']:[])),
  summaryKind:'no_context',publishedAccuracy:'published',publishedAt:row.publishedAt,editorialRuleset:NEWS5R_RULESET,editorialSourceKey:baseSourceKey(row.sourceKey),editorialKind:assessment.contentKind,editorialValidUntilDay:assessment.validUntil};
}
/** Apply eligibility and duplicate exclusion BEFORE the bounded query.
 * Already published or rejected URLs cannot consume the entire archive window.
 * All SQL values are bound parameters; promotion still rechecks current policy. */
export async function loadEditorialPromotionPool(db:PrismaService,keys:string[],now:Date,perTopic=250){
 if(!keys.length)return [];
 if(!Number.isInteger(perTopic)||perTopic<1||perTopic>250)throw Error('invalid promotion pool bound');
 const batches:NewsCandidateEvidence[][]=[];
 for(let i=0;i<TOPICS.length;i+=2){
  batches.push(...await Promise.all(TOPICS.slice(i,i+2).map(topic=>db.$queryRaw<NewsCandidateEvidence[]>(Prisma.sql`
   SELECT c.* FROM "NewsCandidateEvidence" c
   WHERE c."sourceKey" IN (${Prisma.join(keys)}) AND c."topicHint"=${topic}
     AND c."metadataHash" IS NOT NULL AND c."publishedAccuracy"='published'
     AND c."publishedAt"<=${now} AND c."lastSeenAt">=${new Date(+now-90*DAY)}
     AND NOT EXISTS (SELECT 1 FROM "NewsArticle" a WHERE a."urlHash"=c."urlHash")
     AND EXISTS (SELECT 1 FROM "NewsCandidateVerdict" v
       WHERE v."sourceKey"=c."sourceKey" AND v."urlHash"=c."urlHash"
       AND v."metadataHash"=c."metadataHash" AND v."rulesetVersion"=${NEWS5R_RULESET}
       AND v."decision"='accept'
       AND (v."contentKind"='evergreen'
        OR (v."contentKind"='news' AND c."publishedAt">=${new Date(+now-7*DAY)})
        OR (v."contentKind"='event' AND v."validUntilDay">=${kyivNewsDay(+now)})))
   ORDER BY CASE WHEN c."publishedAt">=${new Date(+now-DAY)} THEN 0 ELSE 1 END,
     c."publishedAt" DESC,c."firstSeenAt" ASC,c."urlHash" ASC,c."sourceKey" ASC LIMIT ${perTopic}
  `))));
 }
 return batches.flat();
}
/** Called under the existing world lease, only after explicit owner activation.
 * Re-evaluate stored input using current policy, not a stale verdict, and
 * reserve publication capacity independently of discovery. Legacy records
 * remain untouched; first promotion is metadata-only. */
export async function promoteEditorialPool(db:PrismaService,now:Date,archiveRemaining:(topic:Topic)=>number,env=process.env){
 if(acceptedSemanticSourceKeys(env).size)return promoteSemanticPool(db,now,archiveRemaining,env);
 const active=activatedSources(env),byKey=new Map(active.map(s=>[s.key,s]));
 if(!active.length)return 0;
 const keys=active.flatMap(s=>[s.key,...Array.from({length:12},(_,i)=>'scd-archive:'+s.key+':'+(i+2))]);
 const pool=await loadEditorialPromotionPool(db,keys,now);
 if(!pool.length)return 0;
 const known=await db.newsArticle.findMany({where:{urlHash:{in:[...new Set(pool.map(x=>x.urlHash))]}},select:{urlHash:true}});
 const existing=new Set(known.map(x=>x.urlHash));
 const blocked=new Set((await db.newsDiscoveredSource.findMany({where:{status:'BLOCKED'},select:{domain:true}})).map(r=>r.domain));
 const candidates:Array<RankedCandidate&{data:NonNullable<ReturnType<typeof publicationData>>}>=[];
 for(const row of pool){
  const source=byKey.get(baseSourceKey(row.sourceKey));
  if(!source||existing.has(row.urlHash)||row.feedUrl!==source.url||row.publisher!==source.name||!row.language||row.topicHint!==source.hint)continue;
  const host=publisherDomain(row.url);if(!host||blocked.has(host)||host!==publisherDomain(source.url))continue;
  const item={url:row.url,title:row.title,source:row.publisher,language:row.language,description:row.editorialDescription??undefined,categories:row.categories,publishedAt:row.publishedAt,publishedAccuracy:'published' as const};
  const ctx={sourceKey:row.sourceKey,feedUrl:source.url,hint:source.hint,allowSnippet:source.allowSnippet&&!row.archiveOnly,archiveOnly:row.archiveOnly,metadataOnly:isScd21Feed(source.key),isGdelt:false};
  const replay=shadowEvidence(item,ctx,now);
  if(!replay||replay.row.metadataHash!==row.metadataHash)continue; // inconsistent/old evidence is not publication authority
  const assessment=evaluateEditorial({...item,sourceKey:source.key,hint:source.hint,identityConfirmed:true,rightsAllowed:true},+now);
  const data=publicationData({...row,publisher:row.publisher,language:row.language},assessment,now);
  if(data)candidates.push({urlHash:row.urlHash,sourceKey:row.sourceKey,publisher:row.publisher,publishedAt:row.publishedAt,assessment,data});
 }
 const selected=selectEditorialCandidates(candidates.filter(c=>c.assessment.contentKind!=='evergreen'||+now-+c.publishedAt<=DAY||archiveRemaining(c.assessment.topic!)>0),24,2,+now);
 const remaining=new Map<Topic,number>(),chosen=new Map(candidates.map(c=>[c.urlHash+'|'+c.sourceKey,c]));
 let inserted=0;
 for(const r of selected){
  const c=chosen.get(r.urlHash+'|'+r.sourceKey);if(!c||!c.assessment.topic)continue;
  const topic=c.assessment.topic,archive=c.assessment.contentKind==='evergreen'&&+now-+c.publishedAt>DAY;
  const left=remaining.get(topic)??Math.max(0,Math.min(4,archiveRemaining(topic)));
  if(archive&&left<=0)continue;
  const result=await db.newsArticle.createMany({data:[c.data],skipDuplicates:true});
  inserted+=result.count;if(archive&&result.count)remaining.set(topic,left-1);
 }
 return inserted;
}
