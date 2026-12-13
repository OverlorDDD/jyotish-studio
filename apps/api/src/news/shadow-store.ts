import {createHash} from 'node:crypto';
import type {PrismaService} from '../prisma.ts';
import {canonicalUrl,publisherDomain,type Candidate,type Topic} from '../news-domain.ts';
import {headlineOnlyNewsSource,isScd21RightsHeld} from '../news-sources.ts';
import {baseSourceKey} from './source-profile.ts';
import {evaluateEditorial,NEWS5R_RULESET} from './selection.ts';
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
 const verdict={id:digest([ctx.sourceKey,urlHash,metadataHash,NEWS5R_RULESET,assessment]),sourceKey:ctx.sourceKey,urlHash,metadataHash,rulesetVersion:NEWS5R_RULESET,decision:assessment.decision,topic:assessment.topic,contentKind:assessment.contentKind,validUntil:assessment.validUntil?new Date(assessment.validUntil+'T00:00:00Z'):null,score:assessment.score,evidence:assessment.evidence,decidedAt:now};
 return {row,verdict};
}
export async function captureShadowBatch(db:PrismaService,items:readonly Candidate[],ctx:ShadowContext,now:Date){
 // Preserve existing rights holds. Do not record newly prohibited material.
 if(isScd21RightsHeld(baseSourceKey(ctx.sourceKey)))return 0;
 const unique=new Map<string,NonNullable<ReturnType<typeof shadowEvidence>>>();
 for(const item of items.slice(0,150)){const value=shadowEvidence(item,ctx,now);if(value)unique.set(value.row.urlHash,value);}
 const values=[...unique.values()];if(!values.length)return 0;
 await db.$transaction([
  ...values.map(({row})=>db.newsCandidateEvidence.upsert({where:{sourceKey_urlHash:{sourceKey:row.sourceKey,urlHash:row.urlHash}},create:row,update:{publisher:row.publisher,language:row.language,feedUrl:row.feedUrl,categories:row.categories,editorialDescription:row.editorialDescription,archiveOnly:row.archiveOnly,metadataHash:row.metadataHash}})),
  db.newsCandidateVerdict.createMany({data:values.map(v=>v.verdict),skipDuplicates:true})
 ]);
 return values.length;
}
export async function appendLegacyVerdict(db:PrismaService,sourceKey:string,urlHash:string,decision:string,topic?:string){
 const row=await db.newsCandidateEvidence.findUnique({where:{sourceKey_urlHash:{sourceKey,urlHash}},select:{metadataHash:true}});
 if(!row?.metadataHash)return;
 const id=digest([sourceKey,urlHash,row.metadataHash,'legacy-v1',decision,topic??null]);
 await db.newsCandidateVerdict.createMany({data:[{id,sourceKey,urlHash,metadataHash:row.metadataHash,rulesetVersion:'legacy-v1',decision:decision==='accepted'||decision==='duplicate'?'accept':'reject',topic:topic??null,contentKind:'unknown',score:0,evidence:{decision}}],skipDuplicates:true});
}
