/** Private read-only RC recovery diagnostics; never authorizes publication.
 * Current metadata hashes, selected RSS sources, last 7d seen. */
import {Prisma} from '@prisma/client';
import type {PrismaService} from '../prisma.ts';
import {kyivNewsDay,publisherDomain,TOPICS,smartNewsTopic,type Topic} from '../news-domain.ts';
import {selectedNewsSources,isScd21RightsHeld} from '../news-sources.ts';
import {baseSourceKey} from './source-profile.ts';
import {NEWS5R_RULESET} from './selection.ts';
import {RULESET} from './semantic-taxonomy.mjs';
import {semanticParallelEnabled} from './semantic-shadow.ts';
import {semanticPublicationBudget} from './semantic-publication.ts';
type Row={sourceKey:string;urlHash:string;url:string;title:string;topicHint:string;publisher:string|null;feedUrl:string|null;language:string|null;publishedAt:Date;publishedAccuracy:string;v2Decision:string|null;v3Decision:string|null;v3Topic:string|null;v3Kind:string|null;v3End:string|null;v3Evidence:Prisma.JsonValue|null;storedStatus:string|null;storedTopic?:string|null;storedRuleset?:string|null;storedSource?:string|null;categories?:string[]};
const DAY=86400000;
const obj=(x:unknown):Record<string,unknown>=>x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{};
export function recoveryEligibility(r:Row,now:Date){
 const evidence=obj(r.v3Evidence),page=obj(evidence.page),hasPage=Object.keys(page).length>0;
 const pageDate=typeof page.publishedAt==='string'?Date.parse(page.publishedAt):NaN;
 const published=hasPage&&Number.isFinite(pageDate)?pageDate:+r.publishedAt;
 const verified=hasPage&&Number.isFinite(pageDate)||r.publishedAccuracy==='published';
 const fresh=verified&&published<=+now&&published>=+now-DAY;
 let eligible=r.v3Decision==='accept'&&!!r.v3Topic&&TOPICS.some(t=>t===r.v3Topic)&&verified&&Number.isFinite(published)&&published<=+now&&!page.publicationConflict;
 if(hasPage&&(!Number.isFinite(published)||evidence.effectivePublishedAt!==new Date(published).toISOString()))eligible=false;
 if(r.v3Kind==='news')eligible=eligible&&+now-published<=7*DAY&&!r.v3End;
 else if(r.v3Kind==='event')eligible=eligible&&!!r.v3End&&/^\d{4}-\d{2}-\d{2}$/.test(r.v3End)&&r.v3End>=kyivNewsDay(+now);
 else if(r.v3Kind==='evergreen')eligible=eligible&&!r.v3End;
 else eligible=false;
 return {eligible,fresh,published,pageVerified:hasPage&&Number.isFinite(pageDate)&&!page.publicationConflict};
}
export async function semanticRecoverySnapshot(db:PrismaService,now=new Date(),env=process.env){
 if(!semanticParallelEnabled(env))return {enabled:false as const};
 const active=new Map(selectedNewsSources(env).rss.map(s=>[s.key,s]));
 const blocked=new Set((await db.newsDiscoveredSource.findMany({where:{status:'BLOCKED'},select:{domain:true}})).map(x=>x.domain));
 const rows=await db.$queryRaw<Row[]>(Prisma.sql`
 WITH cohort AS (
 SELECT c.* FROM "NewsCandidateEvidence" c
 WHERE c."metadataHash" IS NOT NULL AND c."lastSeenAt">=${new Date(+now-7*DAY)}
 ORDER BY c."lastSeenAt" DESC,c."sourceKey",c."urlHash" LIMIT 3001
 )
 SELECT c."sourceKey",c."urlHash",c.url,c.title,c."topicHint",c.publisher,c."feedUrl",c.language,c."publishedAt",c."publishedAccuracy",
 c.categories,b.decision AS "v2Decision",v.decision AS "v3Decision",v.topic AS "v3Topic",v."contentKind" AS "v3Kind",v."validUntilDay" AS "v3End",v.evidence AS "v3Evidence",a.status AS "storedStatus",a.topic AS "storedTopic",a."editorialRuleset" AS "storedRuleset",a.source AS "storedSource"
 FROM cohort c
 LEFT JOIN LATERAL (
 SELECT decision FROM "NewsCandidateVerdict" b WHERE b."sourceKey"=c."sourceKey" AND b."urlHash"=c."urlHash" AND b."metadataHash"=c."metadataHash" AND b."rulesetVersion"=${NEWS5R_RULESET}
 ORDER BY b."decidedAt" DESC,b.id DESC LIMIT 1
 ) b ON TRUE
 LEFT JOIN LATERAL (
 SELECT decision,topic,"contentKind","validUntilDay",evidence FROM "NewsCandidateVerdict" v WHERE v."sourceKey"=c."sourceKey" AND v."urlHash"=c."urlHash" AND v."metadataHash"=c."metadataHash" AND v."rulesetVersion"=${RULESET}
 ORDER BY CASE WHEN jsonb_typeof(v.evidence->'page')='object' THEN 0 ELSE 1 END,v."decidedAt" DESC,v.id DESC LIMIT 1
 ) v ON TRUE
 LEFT JOIN "NewsArticle" a ON a."urlHash"=c."urlHash"
 ORDER BY c."lastSeenAt" DESC,c."sourceKey",c."urlHash"
 `);
 let excluded=0;
 const priority=(r:Row)=>recoveryEligibility(r,now).eligible?4:r.v3Decision==='accept'?3:r.v3Decision==='review'?2:r.v3Decision==='reject'?1:0;
 const byUrl=new Map<string,Row>();
 for(const r of rows.slice(0,3000)){
  const source=active.get(baseSourceKey(r.sourceKey)),host=publisherDomain(r.url);
  if(!source||!host||blocked.has(host)||isScd21RightsHeld(source.key)||source.url!==r.feedUrl||source.name!==r.publisher||source.hint!==r.topicHint||!r.language){excluded++;continue;}
  const old=byUrl.get(r.urlHash);
  if(!old||priority(r)>priority(old))byUrl.set(r.urlHash,r);
 }
 const cohort=[...byUrl.values()],both=cohort.filter(r=>r.v2Decision&&r.v3Decision);
 const totals={unique:cohort.length,paired:both.length,awaitingV3:cohort.filter(r=>!r.v3Decision).length,v2Accept:both.filter(r=>r.v2Decision==='accept').length,v3Accept:both.filter(r=>r.v3Decision==='accept').length,eligible:0,eligibleFresh24h:0,missing:0,missingFresh24h:0,existingHidden:0,pageDateVerified:0,unpairedV3:cohort.filter(r=>r.v3Decision&&!r.v2Decision).length};
 const byTopic=Object.fromEntries(TOPICS.map(t=>[t,{eligible:0,fresh24h:0,missing:0,missingFresh24h:0}]));
 const legacyTopicRepairPreview:Array<{url:string;title:string;from:string;to:string;source:string;reason:string}>=[];
 const recovery:Array<{url:string;title:string;topic:string;kind:string;publishedAt:string;fresh24h:boolean;source:string}>=[];
 for(const r of cohort){
  // Preview only. Confirm the original publisher/category metadata before
  // proposing a legacy reroute; never mutate visibility, IDs, or dates.
  if(r.storedStatus==='PUBLISHED'&&!r.storedRuleset&&r.storedTopic==='astrology'&&r.storedSource===r.publisher&&r.topicHint==='jyotish'&&
   r.categories?.some(label=>/^(?:vedic[\s_-]+astrology|jyotish|sidereal[\s_-]+astrology)$/iu.test(label.trim()))&&
   smartNewsTopic({url:r.url,title:r.title,source:r.publisher!,language:r.language!,publishedAt:r.publishedAt,hint:'jyotish',curatedSource:true,categories:r.categories})?.primary==='jyotish'){
   legacyTopicRepairPreview.push({url:r.url,title:r.title,from:'astrology',to:'jyotish',source:r.publisher!,reason:'verified_publisher_vedic_taxonomy'});
  }
  const e=recoveryEligibility(r,now);if(e.pageVerified)totals.pageDateVerified++;
  if(!e.eligible||!r.v3Topic||!r.v3Kind)continue;
  const t=byTopic[r.v3Topic as Topic];totals.eligible++;t.eligible++;
  if(e.fresh){totals.eligibleFresh24h++;t.fresh24h++;}
  if(r.storedStatus){if(r.storedStatus!=='PUBLISHED')totals.existingHidden++;continue;}
  totals.missing++;t.missing++;
  if(e.fresh){totals.missingFresh24h++;t.missingFresh24h++;}
  recovery.push({url:r.url,title:r.title,topic:r.v3Topic,kind:r.v3Kind,publishedAt:new Date(e.published).toISOString(),fresh24h:e.fresh,source:r.publisher!});
 }
 recovery.sort((a,b)=>Number(b.fresh24h)-Number(a.fresh24h)||b.publishedAt.localeCompare(a.publishedAt)||a.url.localeCompare(b.url));
 const publicationBudget=await semanticPublicationBudget(db,now,env).catch(()=>({reason:'budget_snapshot_unavailable'}));
 return {enabled:true as const,ruleset:RULESET,generatedAt:now.toISOString(),publicationBudget,legacyTopicRepair:{count:legacyTopicRepairPreview.length,preview:legacyTopicRepairPreview.slice(0,24),scope:"current matched metadata, dry-run only"},scope:'private read-only preview, selected registry and current metadata hash; not publication approval, not event deduplication',sourceRows:Math.min(rows.length,3000),truncated:rows.length>3000,excluded,totals,byTopic,recoveryPreview:recovery.slice(0,24)};
}
