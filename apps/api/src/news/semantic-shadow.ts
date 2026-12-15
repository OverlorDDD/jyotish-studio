/** Parallel evidence, including during explicitly authorized V3 publication.
 * This module never inserts articles, translates or authorizes new sources. */
import {createHash} from 'node:crypto';
import type {PrismaService} from '../prisma.ts';
import {editorialDecision,publisherDomain,type Topic} from '../news-domain.ts';
import {selectedNewsSources,isScd21RightsHeld} from '../news-sources.ts';
import {pinnedGet,robotsPolicy} from '../news-safe-feed.mjs';
import {baseSourceKey} from './source-profile.ts';
import {evaluateEditorial,acceptedSemanticSourceKeys} from './selection.ts';
import {assess,route,RULESET,type SemanticInput,type SemanticAssessment} from './semantic-taxonomy.mjs';
import {readArticleEvidence,type ArticleEvidence} from './semantic-page.mjs';
const digest=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
type Capture={row:{sourceKey:string;urlHash:string;metadataHash:string;url:string;title:string;publisher:string;language:string;feedUrl:string|null;categories:string[];editorialDescription:string|null;topicHint:Topic;publishedAt:Date;publishedAccuracy:string};verdict:{decision:string;topic:Topic|null;contentKind:string;validUntilDay:string|null;evidence:{identity:string;rights:string;format:string;temporal:string}}};
// Universe Today explicitly licenses articles CC BY. No other source's
// RSS/metadata approval is treated as permission to retrieve article bodies.
// https://www.universetoday.com/contact-us
const PAGE_POLICY_KEYS=new Set(['universe-today']);
const PAGE_WINDOW=15*60_000,RETRY=24*3600_000;
export function createPageBudget(){
 let start=0,used=0;
 const hosts=new Map<string,number>(),seen=new Map<string,number>();
 return (row:SemanticInput,metadataHash:string,now:number)=>{
  if(now-start>=PAGE_WINDOW){start=now;used=0;for(const [k,t] of hosts)if(t<=now-PAGE_WINDOW)hosts.delete(k);for(const [k,t] of seen)if(t<=now-RETRY)seen.delete(k);}
  const host=publisherDomain(row.url),key=row.source_key+'|'+row.url+'|'+metadataHash;
  if(!host||used>=8||hosts.has(host)||seen.has(key)||seen.size>=1024)return false;
  used++;hosts.set(host,now);seen.set(key,now);return true;
 };
}
const pageBudget=createPageBudget();
export function semanticParallelEnabled(env=process.env){return (env.NEWS5R_SELECTION_MODE==='shadow'||acceptedSemanticSourceKeys(env).size>0)&&env.NEWS_SCD30_ENABLED==='1'&&env.NEWS5R_V3_PARALLEL_ENABLED==='1';}
export function semanticPageKeys(env=process.env){return new Set((env.NEWS5R_V3_PAGE_SOURCE_KEYS||'').split(',').map(k=>k.trim()).filter(k=>PAGE_POLICY_KEYS.has(k)));}
export function applyPrivatePage(input:SemanticInput,page:ArticleEvidence,now:Date):{assessment:SemanticAssessment;effectivePublishedAt:string;pageEvidence:{publishedAt:string|null;modifiedAt:string|null;publicationConflict:boolean;paragraphDigest:string;labels:string[]}}{
 const pageEvidence={publishedAt:page.publishedAt,modifiedAt:page.modifiedAt,publicationConflict:page.publicationConflict,paragraphDigest:digest(page.paragraph),labels:page.labels};
 const effectivePublishedAt=page.publishedAt??input.published_at;
 const categories=page.labels.length?page.labels:input.categories;
 const veto=input.editorial_veto==='REJECT'?'REJECT':page.paragraph?editorialDecision(input.title,page.paragraph):input.editorial_veto??'ACCEPT';
 let refreshed:SemanticInput={...input,categories,published_at:effectivePublishedAt,published_accuracy:page.publishedAt?'published':input.published_accuracy,editorial_veto:veto};
 // Ranges derived from a different publication date must be re-evaluated.
 if(page.publishedAt&&Date.parse(page.publishedAt)!==Date.parse(input.published_at)){
  const baseline=evaluateEditorial({url:input.url,title:input.title,source:input.source_key,language:'unknown',publishedAt:new Date(effectivePublishedAt),publishedAccuracy:'published',hint:input.source_topic,categories:[...categories],description:page.paragraph,sourceKey:input.source_key,identityConfirmed:input.shadow_evidence.identity==='verified',rightsAllowed:input.shadow_evidence.rights==='allowed'},+now);
  refreshed={...refreshed,shadow_decision:baseline.decision,shadow_topic:baseline.topic,shadow_kind:baseline.contentKind,shadow_valid_until:baseline.validUntil,shadow_evidence:baseline.evidence};
 }
 let assessment=assess(refreshed,+now,page.paragraph);
 if(page.publicationConflict)assessment={...assessment,decision:'review',reason:'conflicting_article_publication_dates',validUntil:null};
 return {assessment,effectivePublishedAt,pageEvidence};
}
export async function captureSemanticVerdicts(db:PrismaService,values:readonly Capture[],verifiedBefore:ReadonlySet<string>,now:Date,env=process.env,reader=readArticleEvidence){
 if(!semanticParallelEnabled(env))return 0;
 const active=new Map(selectedNewsSources(env).rss.map(s=>[s.key,s]));
 const blocked=new Set((await db.newsDiscoveredSource.findMany({where:{status:'BLOCKED'},select:{domain:true}})).map(r=>r.domain));
 const allowedKeys=semanticPageKeys(env);
 const prepared=values.filter(v=>!verifiedBefore.has(v.row.urlHash)).flatMap(v=>{
  const row=v.row,key=baseSourceKey(row.sourceKey),source=active.get(key);
  const host=publisherDomain(row.url);
  if(!source||source.url!==row.feedUrl||source.name!==row.publisher||source.hint!==row.topicHint||!host||blocked.has(host)||isScd21RightsHeld(key))return [];
  const input:SemanticInput={source_key:key,source_topic:row.topicHint,url:row.url,feed_url:row.feedUrl,title:row.title,categories:row.categories,description:row.editorialDescription,published_at:row.publishedAt.toISOString(),published_accuracy:row.publishedAccuracy,shadow_decision:v.verdict.decision,shadow_topic:v.verdict.topic,shadow_kind:v.verdict.contentKind,shadow_valid_until:v.verdict.validUntilDay,shadow_evidence:v.verdict.evidence,editorial_veto:editorialDecision(row.title,row.editorialDescription??'')};
  return [{row,input,assessment:assess(input,+now)}];
 }).sort((a,b)=>+b.row.publishedAt-+a.row.publishedAt);
 // A single bounded page lookup per batch, disabled until explicitly selected.
 // Metadata-only verdicts are still available when robots/body access fails.
 let pageAttempted=false;
 const data=[];
 // Only the explicitly permitted page source is queried for date differences.
 // Do not modify stored article dates in shadow.
 const pageCandidates=prepared.filter(x=>allowedKeys.has(x.input.source_key));
 const priorDates=new Map(pageCandidates.length?(await db.newsArticle.findMany({where:{urlHash:{in:pageCandidates.map(x=>x.row.urlHash)}},select:{urlHash:true,publishedAt:true}})).map(x=>[x.urlHash,+x.publishedAt]):[]);
 for(const item of prepared){
  const {row,input}=item;
  let assessment=item.assessment,effectivePublishedAt=input.published_at,pageEvidence:null|ReturnType<typeof applyPrivatePage>['pageEvidence']=null;
  if(!pageAttempted&&assessment.decision!=='reject'&&allowedKeys.has(input.source_key)&&(route(input).needsParagraph||input.published_accuracy!=='published'||(priorDates.has(row.urlHash)&&priorDates.get(row.urlHash)!==+row.publishedAt))&&pageBudget(input,row.metadataHash,+now)){
   pageAttempted=true;
   const page=await reader(input,{allowedKeys,get:pinnedGet,robots:robotsPolicy});
   if(page){const enriched=applyPrivatePage(input,page,now);assessment=enriched.assessment;effectivePublishedAt=enriched.effectivePublishedAt;pageEvidence=enriched.pageEvidence;}
  }
  const evidence={via:assessment.via,reason:assessment.reason,matchedTopics:assessment.tags,needsParagraph:assessment.needsParagraph,originalFeedPublishedAt:input.published_at,effectivePublishedAt,page:pageEvidence};
  data.push({id:digest([row.sourceKey,row.urlHash,row.metadataHash,RULESET,assessment,evidence]),sourceKey:row.sourceKey,urlHash:row.urlHash,metadataHash:row.metadataHash,rulesetVersion:RULESET,decision:assessment.decision,topic:assessment.topic,contentKind:assessment.kind,validUntilDay:assessment.validUntil,score:assessment.via==='publisher_prior'?4:assessment.topic?5:0,evidence,decidedAt:now});
 }
 if(data.length)await db.newsCandidateVerdict.createMany({data,skipDuplicates:true});
 return data.length;
}
