import {createHash} from 'node:crypto';
import type {PrismaService} from '../prisma.ts';
import {canonicalUrl,publisherDomain,type Candidate,type Topic} from '../news-domain.ts';
import {headlineOnlyNewsSource,isScd21RightsHeld,selectedNewsSources,isScd21Feed} from '../news-sources.ts';
import {baseSourceKey} from './source-profile.ts';
import {publicTitleForLocale} from '../news-localization.ts';
import {evaluateEditorial,NEWS5R_RULESET,news5rShadowEnabled,selectEditorialCandidates} from './selection.ts';
import {captureSemanticVerdicts,semanticParallelEnabled} from './semantic-shadow.ts';
const digest=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
export type ShadowContext={sourceKey:string;feedUrl?:string;hint:Topic;allowSnippet:boolean;archiveOnly?:boolean;metadataOnly?:boolean;isGdelt:boolean};
export function shadowEvidence(item:Candidate,ctx:ShadowContext,now:Date){
 const url=canonicalUrl(item.url);if(!url||url.length>2048||!Number.isFinite(+item.publishedAt))return null;
 const urlHash=createHash('sha256').update(url).digest('hex');
 const categories=[...new Set((item.categories??[]).map(x=>x.slice(0,100)))].sort().slice(0,12);
 const canStoreDescription=ctx.allowSnippet&&!ctx.archiveOnly&&!ctx.metadataOnly&&!headlineOnlyNewsSource(url,item.source);
 const editorialDescription=canStoreDescription?item.description?.slice(0,600)||null:null;
 const base=baseSourceKey(ctx.sourceKey);
 const identityConfirmed=!ctx.isGdelt&&Boolean(ctx.feedUrl&&publisherDomain(ctx.feedUrl)&&publisherDomain(ctx.feedUrl)===publisherDomain(url));
 const rightsAllowed=!isScd21RightsHeld(base);
 const metadata={publisher:item.source.slice(0,200),language:item.language.slice(0,16),feedUrl:ctx.feedUrl?.slice(0,2048)??null,categories,editorialDescription,archiveOnly:Boolean(ctx.archiveOnly)};
 const publishedAccuracy=item.publishedAccuracy==='published'?'published':'observed';
 const metadataHash=digest([url,item.title,item.publishedAt.toISOString(),publishedAccuracy,ctx.hint,metadata,rightsAllowed,identityConfirmed]);
 const assessment=evaluateEditorial({...item,url,description:editorialDescription??undefined,categories,sourceKey:base,hint:ctx.hint,feedUrl:ctx.feedUrl,identityConfirmed,rightsAllowed},+now);
 const row={sourceKey:ctx.sourceKey,urlHash,url,title:item.title.slice(0,300),topicHint:ctx.hint,publishedAt:item.publishedAt,publishedAccuracy,lastSeenAt:now,...metadata,metadataHash};
 const verdict={id:digest([ctx.sourceKey,urlHash,metadataHash,NEWS5R_RULESET,assessment]),sourceKey:ctx.sourceKey,urlHash,metadataHash,rulesetVersion:NEWS5R_RULESET,decision:assessment.decision,topic:assessment.topic,contentKind:assessment.contentKind,validUntilDay:assessment.validUntil,score:assessment.score,evidence:assessment.evidence,decidedAt:now};
 return {row,verdict};
}
export async function captureShadowBatch(db:PrismaService,items:readonly Candidate[],ctx:ShadowContext,now:Date){
 // Preserve existing rights holds. Do not record newly prohibited material.
 if(isScd21RightsHeld(baseSourceKey(ctx.sourceKey)))return 0;
 const unique=new Map<string,NonNullable<ReturnType<typeof shadowEvidence>>>();
 for(const item of items.slice(0,150)){const value=shadowEvidence(item,ctx,now);if(value)unique.set(value.row.urlHash,value);}
 const values=[...unique.values()];if(!values.length)return 0;
 // Legacy evidence may retain a previously verified publisher date when a
 // later feed omits it. Do not bind a new observed-date verdict to that row.
 const observed=values.filter(({row})=>row.publishedAccuracy!=='published').map(({row})=>row.urlHash);
 const verifiedBefore=new Set(observed.length?(await db.newsCandidateEvidence.findMany({where:{sourceKey:ctx.sourceKey,urlHash:{in:observed},publishedAccuracy:'published'},select:{urlHash:true}})).map(row=>row.urlHash):[]);
 await db.$transaction([
  ...values.map(({row})=>db.newsCandidateEvidence.upsert({where:{sourceKey_urlHash:{sourceKey:row.sourceKey,urlHash:row.urlHash}},create:row,update:{url:row.url,title:row.title,topicHint:row.topicHint,lastSeenAt:row.lastSeenAt,publisher:row.publisher,language:row.language,feedUrl:row.feedUrl,categories:row.categories,editorialDescription:row.editorialDescription,archiveOnly:row.archiveOnly,...(verifiedBefore.has(row.urlHash)?{metadataHash:null}:{publishedAt:row.publishedAt,publishedAccuracy:row.publishedAccuracy,metadataHash:row.metadataHash})}})),
  db.newsCandidateVerdict.createMany({data:values.map(v=>v.verdict),skipDuplicates:true})
 ]);
 // Isolate RC evidence from the current accepted V2.3 write path.
 if(semanticParallelEnabled())await captureSemanticVerdicts(db,values,verifiedBefore,now).catch(()=>console.warn('[news5r] semantic parallel evidence unavailable'));
 return values.length;
}
export async function appendLegacyVerdict(db:PrismaService,sourceKey:string,urlHash:string,decision:string,topic?:string){
 const row=await db.newsCandidateEvidence.findUnique({where:{sourceKey_urlHash:{sourceKey,urlHash}},select:{metadataHash:true}});
 if(!row?.metadataHash||['news5r_deferred','news5r_capture_unavailable'].includes(decision))return;
 const id=digest([sourceKey,urlHash,row.metadataHash,'legacy-v1',decision,topic??null]);
 await db.newsCandidateVerdict.createMany({data:[{id,sourceKey,urlHash,metadataHash:row.metadataHash,rulesetVersion:'legacy-v1',decision:decision==='accepted'||decision==='duplicate'?'accept':'reject',topic:topic??null,contentKind:'unknown',score:0,evidence:{decision}}],skipDuplicates:true});
}

/** Read-only replay: only current registered RSS sources and recorded metadata.
 * Old evidence without a matching metadata hash is explicitly not replayable. */
export async function shadowPoolSnapshot(db:PrismaService,now=new Date(),env=process.env){
 if(!news5rShadowEnabled(env))return {enabled:false as const,scope:'shadow disabled'};
 const byKey=new Map(selectedNewsSources(env).rss.map(s=>[s.key,s]));
 const rows=await db.newsCandidateEvidence.findMany({where:{metadataHash:{not:null},lastSeenAt:{gte:new Date(+now-7*86400000)}},orderBy:[{lastSeenAt:'desc'},{sourceKey:'asc'},{urlHash:'asc'}],take:3001});
 const blockedHosts=new Set((await db.newsDiscoveredSource.findMany({where:{status:'BLOCKED'},select:{domain:true}})).map(r=>r.domain));
 const replayable=new Map<string,{urlHash:string;sourceKey:string;sourceTopic:Topic;publisher:string;publishedAt:Date;assessment:ReturnType<typeof evaluateEditorial>;legacyDecision:string}>();
 const priority={accept:2,review:1,reject:0};
 let incomplete=0;
 for(const row of rows.slice(0,3000)){
  const source=byKey.get(baseSourceKey(row.sourceKey));
  if(!source||!row.publisher||!row.language||row.feedUrl!==source.url||row.publisher!==source.name||row.topicHint!==source.hint||isScd21RightsHeld(source.key)){incomplete++;continue;}
  const item={url:row.url,title:row.title,source:row.publisher,language:row.language,description:row.editorialDescription??undefined,categories:row.categories,publishedAt:row.publishedAt,publishedAccuracy:row.publishedAccuracy==='published'?'published' as const:'observed' as const};
  const v=shadowEvidence(item,{sourceKey:row.sourceKey,feedUrl:source.url,hint:source.hint,allowSnippet:source.allowSnippet&&!row.archiveOnly,metadataOnly:isScd21Feed(source.key),archiveOnly:row.archiveOnly,isGdelt:false},now);
  if(!v||v.row.metadataHash!==row.metadataHash){incomplete++;continue;}
  const assessment=evaluateEditorial({...item,sourceKey:source.key,hint:source.hint,identityConfirmed:publisherDomain(row.url)===publisherDomain(source.url),rightsAllowed:!blockedHosts.has(publisherDomain(row.url)||'')},+now);
  const old=replayable.get(row.urlHash);
  const candidate={urlHash:row.urlHash,sourceKey:row.sourceKey,sourceTopic:source.hint,publisher:row.publisher,publishedAt:row.publishedAt,assessment,legacyDecision:row.decision};
  if(old&&['accepted','duplicate'].includes(old.legacyDecision))candidate.legacyDecision=old.legacyDecision;
  if(!old||priority[assessment.decision]>priority[old.assessment.decision])replayable.set(row.urlHash,candidate);
  else if(['accepted','duplicate'].includes(candidate.legacyDecision))old.legacyDecision=candidate.legacyDecision;
 }
 const unique=[...replayable.values()];
 const counts={accept:0,review:0,reject:0,legacyAcceptedOrDuplicate:0,newlyQualified:0,legacyOnly:0,legacyUnknown:0};
 const byTopic:Record<string,{accept:number;review:number;reject:number}>={};
 const bySource:Record<string,{unique:number;accept:number;review:number;reject:number;rerouted:number}>={};
 const byKind:Record<string,number>={},routes:Record<string,number>={},reasons:Record<string,number>={};
 let rerouted=0;
 for(const row of unique){
  const d=row.assessment.decision;counts[d]++;
  const legacy=['accepted','duplicate'].includes(row.legacyDecision);
  if(legacy)counts.legacyAcceptedOrDuplicate++;
  const known=legacy||!['pending','item_write_error','news5r_deferred','news5r_capture_unavailable'].includes(row.legacyDecision);
  if(!known)counts.legacyUnknown++;
  if(d==='accept'&&!legacy&&known)counts.newlyQualified++;
  if(d!=='accept'&&legacy)counts.legacyOnly++;
  const key=row.assessment.topic??'unresolved';const group=byTopic[key]??{accept:0,review:0,reject:0};group[d]++;byTopic[key]=group;
  const sourceKey=baseSourceKey(row.sourceKey),source=bySource[sourceKey]??{unique:0,accept:0,review:0,reject:0,rerouted:0};source.unique++;source[d]++;bySource[sourceKey]=source;
  if(d==='accept'){byKind[row.assessment.contentKind]=(byKind[row.assessment.contentKind]??0)+1;if(row.assessment.topic!==row.sourceTopic){rerouted++;source.rerouted++;const route=row.sourceTopic+' → '+key;routes[route]=(routes[route]??0)+1;}}
  else {const e=row.assessment.evidence;const reason=e.rights==='blocked'?'blocked_rights_or_source':e.identity!=='verified'?'identity':e.date!=='verified'?'date_'+e.date:e.format==='promotion'?'promotion':e.temporal==='expired'?'expired':e.topic==='insufficient'?'topic_insufficient':e.temporal;reasons[reason]=(reasons[reason]??0)+1;}
 }
 // Join the SAME canonical URL cohort; stored publication and localized
 // titles are not evidence of actual public-page visibility.
 const publication={stored:0,storedPublished:0,ukTitleReady:0,enTitleReady:0,bothTitlesReady:0};
 const accepted=unique.filter(x=>x.assessment.decision==='accept').map(x=>x.urlHash);
 for(let i=0;i<accepted.length;i+=500){
  const articles=await db.newsArticle.findMany({where:{urlHash:{in:accepted.slice(i,i+500)}},select:{status:true,title:true,titleUk:true,titleEn:true,language:true}});
  for(const row of articles){publication.stored++;if(row.status!=='PUBLISHED')continue;publication.storedPublished++;
   const uk=!!publicTitleForLocale(row,'uk'),en=!!publicTitleForLocale(row,'en');if(uk)publication.ukTitleReady++;if(en)publication.enTitleReady++;if(uk&&en)publication.bothTitlesReady++;}
 }
 return {enabled:true as const,ruleset:NEWS5R_RULESET,generatedAt:now.toISOString(),scope:'last 7d observed; at most 3000 source/URL rows; replayable RSS metadata only; distinct canonical URL; not human-labelled accuracy',truncated:rows.length>3000,observations:Math.min(rows.length,3000),incomplete,unique:unique.length,counts,byTopic,bySource,byKind,rerouted,routes,reasons,publication,selectedPreview:selectEditorialCandidates(unique,24,2,+now).length};
}
