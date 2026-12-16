/** NEWS6 follow-up: on-demand, administrator-only source and visibility evidence.
 * No fetch, provider call, DB mutation, archive approval or policy change.
 * Historic observations, rolling current visibility and scan occurrences are
 * intentionally separate measures. */
import {Prisma} from '@prisma/client';
import type {PrismaService} from '../prisma.ts';
import {TOPICS} from '../news-domain.ts';
import {selectedNewsSources} from '../news-sources.ts';
import {loadFreshVisibility} from '../news-portal-policy.ts';
import {semanticPromotionPreview,semanticPublicationSources} from './semantic-publication.ts';

const DAY=86400000;
const windows=[['24h',1],['7d',7],['28d',28]] as const;
type WindowKey=typeof windows[number][0];
type Scan={label:WindowKey;sourceKey:string;status:string;attempts:number;candidates:number;accepted:number;duplicates:number;rejected:number;errors:number};
type Evidence={label:WindowKey;dimension:'all'|'source'|'topic';key:string|null;uniqueSeen:number;newlySeen:number;publisherDated:number;observedBoth:number};
type Article={label:WindowKey;topic:string|null;inserted:number;olderAtInsert:number;ownInserted:number;versionedInserted:number;observedUk:number;observedEn:number;observedBoth:number;latencySample:number;within30m:number;medianMinutes:number|null};
const emptyEvidence={uniqueSeen:0,newlySeen:0,publisherDated:0,observedBoth:0};
const emptyArticle={inserted:0,olderAtInsert:0,ownInserted:0,versionedInserted:0,observedUk:0,observedEn:0,observedBoth:0,latencySample:0,within30m:0,medianMinutes:null};
const compactEvidence=(x:Evidence|undefined)=>x?{uniqueSeen:x.uniqueSeen,newlySeen:x.newlySeen,publisherDated:x.publisherDated,observedBoth:x.observedBoth}:emptyEvidence;
const compactArticle=(x:Article|undefined)=>x?{inserted:x.inserted,olderAtInsert:x.olderAtInsert,ownInserted:x.ownInserted,versionedInserted:x.versionedInserted,
 observedUk:x.observedUk,observedEn:x.observedEn,observedBoth:x.observedBoth,latencySample:x.latencySample,within30m:x.within30m,medianMinutes:x.medianMinutes}:emptyArticle;
function summarizeScans(rows:readonly Scan[]){
 const statuses:Record<string,number>={};
 for(const r of rows)statuses[r.status]=(statuses[r.status]??0)+r.attempts;
 const sum=(key:'attempts'|'candidates'|'accepted'|'duplicates'|'rejected'|'errors')=>rows.reduce((n,r)=>n+r[key],0);
 return {attempts:sum('attempts'),successful:(statuses.ok??0)+(statuses.empty??0),failed:statuses.error??0,cooldown:statuses.cooldown??0,
  candidateOccurrences:sum('candidates'),acceptedOccurrences:sum('accepted'),duplicateOccurrences:sum('duplicates'),rejectedOccurrences:sum('rejected'),errors:sum('errors'),statuses};
}
export async function newsFunnelSnapshot(db:PrismaService,now=new Date(),env=process.env){
 const configured=selectedNewsSources(env),approved=new Set(semanticPublicationSources(env).map(s=>s.key));
 const registry=[...configured.rss.map(s=>({key:s.key,topic:s.hint,publisher:s.name,kind:s.reserve?'reserve':'rss',v3Approved:approved.has(s.key)})),
  ...configured.gdelt.map(([key,_q,topic])=>({key:'gdelt-'+key,topic,publisher:null,kind:'index',v3Approved:false}))];
 const spans=Prisma.join(windows.map(([label,days])=>Prisma.sql`(${label}::text,${new Date(+now-days*DAY)}::timestamp)`));
 // One bounded, read-only consistent DB snapshot for historical SQL.
 // No per-candidate query and no repeated API polling on page refresh.
 const historical=await db.$transaction(async tx=>{
  await tx.$executeRaw`SET TRANSACTION READ ONLY`;
  await tx.$executeRaw`SET LOCAL statement_timeout = '12000ms'`;
  const scans=await tx.$queryRaw<Scan[]>(Prisma.sql`
   WITH spans(label,since) AS (VALUES ${spans})
   SELECT w.label, CASE WHEN s."sourceKey" LIKE 'scd-archive:%' THEN split_part(s."sourceKey",':',2) ELSE s."sourceKey" END AS "sourceKey",s.status,
   count(*)::int AS attempts,coalesce(sum(s.candidates),0)::int AS candidates,coalesce(sum(s.accepted),0)::int AS accepted,
   coalesce(sum(s.duplicates),0)::int AS duplicates,coalesce(sum(s.rejected),0)::int AS rejected,coalesce(sum(s.errors),0)::int AS errors
   FROM spans w JOIN "NewsSourceScan" s ON s."createdAt" BETWEEN w.since AND ${now}
   GROUP BY 1,2,3 ORDER BY 1,2,3 LIMIT 6001
  `);
  const evidence=await tx.$queryRaw<Evidence[]>(Prisma.sql`
   WITH spans(label,since) AS (VALUES ${spans}),
   vis AS (SELECT "articleId", max("firstObservedAt") FILTER(WHERE locale='uk') AS uk,
      max("firstObservedAt") FILTER(WHERE locale='en') AS en
      FROM "NewsVisibilityObservation" WHERE "firstObservedAt" BETWEEN ${new Date(+now-28*DAY)} AND ${now} GROUP BY "articleId"),
   global_first AS (SELECT "urlHash",min("firstSeenAt") AS first_seen FROM "NewsCandidateEvidence" GROUP BY "urlHash"),
   e AS (SELECT w.label,w.since,c."urlHash",CASE WHEN c."sourceKey" LIKE 'scd-archive:%' THEN split_part(c."sourceKey",':',2) ELSE c."sourceKey" END AS key,
    coalesce(c."actualTopic",c."topicHint") AS topic,c."firstSeenAt",f.first_seen,c."publishedAt",c."publishedAccuracy",v.uk,v.en
    FROM spans w JOIN "NewsCandidateEvidence" c ON c."lastSeenAt" BETWEEN w.since AND ${now}
    LEFT JOIN global_first f ON f."urlHash"=c."urlHash" LEFT JOIN "NewsArticle" a ON a."urlHash"=c."urlHash" LEFT JOIN vis v ON v."articleId"=a.id)
   SELECT label,CASE WHEN GROUPING(key)=0 THEN 'source' WHEN GROUPING(topic)=0 THEN 'topic' ELSE 'all' END AS dimension,
    CASE WHEN GROUPING(key)=0 THEN key WHEN GROUPING(topic)=0 THEN topic ELSE NULL END AS key,
    count(DISTINCT "urlHash")::int AS "uniqueSeen",
    CASE WHEN GROUPING(key)=0 THEN count(DISTINCT "urlHash") FILTER (WHERE "firstSeenAt" BETWEEN since AND ${now})::int ELSE count(DISTINCT "urlHash") FILTER (WHERE first_seen BETWEEN since AND ${now})::int END AS "newlySeen",
    count(DISTINCT "urlHash") FILTER (WHERE "publishedAccuracy"='published' AND "publishedAt" BETWEEN since AND ${now})::int AS "publisherDated",
    count(DISTINCT "urlHash") FILTER (WHERE "publishedAccuracy"='published' AND "publishedAt" BETWEEN since AND ${now} AND uk>=since AND en>=since)::int AS "observedBoth"
   FROM e GROUP BY GROUPING SETS ((label,key),(label,topic),(label)) ORDER BY label,dimension,key LIMIT 6001
  `);
  const articles=await tx.$queryRaw<Article[]>(Prisma.sql`
   WITH spans(label,since) AS (VALUES ${spans}),
    vis AS (SELECT "articleId",min("firstObservedAt") FILTER(WHERE locale='uk') AS uk,
     min("firstObservedAt") FILTER(WHERE locale='en') AS en FROM "NewsVisibilityObservation"
     WHERE "firstObservedAt" BETWEEN ${new Date(+now-28*DAY)} AND ${now} GROUP BY "articleId"),
    earliest AS (SELECT "urlHash", min("firstSeenAt") AS first_seen FROM "NewsCandidateEvidence" GROUP BY "urlHash"),
    evidence AS (SELECT w.label,w.since,a.topic,a.source,a.status,a."discoveredAt",a."publishedAt",a."publishedAccuracy",a."editorialRuleset",v.uk,v.en,
     CASE WHEN v.uk IS NOT NULL AND v.en IS NOT NULL AND f.first_seen IS NOT NULL AND greatest(v.uk,v.en)>=f.first_seen
     THEN extract(epoch FROM (greatest(v.uk,v.en)-f.first_seen))/60 ELSE NULL END AS latency
     FROM spans w JOIN "NewsArticle" a ON (a."discoveredAt" BETWEEN w.since AND ${now} OR a."publishedAt" BETWEEN w.since AND ${now})
     LEFT JOIN vis v ON v."articleId"=a.id LEFT JOIN earliest f ON f."urlHash"=a."urlHash"),
    flags AS (SELECT *,status='PUBLISHED' AND "discoveredAt" BETWEEN since AND ${now} AS inserted,
       source NOT LIKE 'Galaxiora%' AND "publishedAccuracy"='published' AND "publishedAt" BETWEEN since AND ${now} AS dated FROM evidence)
    SELECT label,topic,count(*) FILTER(WHERE inserted)::int AS inserted,
      count(*) FILTER(WHERE inserted AND source NOT LIKE 'Galaxiora%' AND "discoveredAt"-"publishedAt">interval '24 hours')::int AS "olderAtInsert",
      count(*) FILTER(WHERE inserted AND source LIKE 'Galaxiora%')::int AS "ownInserted",
      count(*) FILTER(WHERE inserted AND "editorialRuleset" IS NOT NULL)::int AS "versionedInserted",
      count(*) FILTER(WHERE dated AND uk>=since)::int AS "observedUk",
      count(*) FILTER(WHERE dated AND en>=since)::int AS "observedEn",
      count(*) FILTER(WHERE dated AND uk>=since AND en>=since)::int AS "observedBoth",
      count(*) FILTER(WHERE dated AND uk>=since AND en>=since AND latency IS NOT NULL)::int AS "latencySample",
      count(*) FILTER(WHERE dated AND uk>=since AND en>=since AND latency<=30)::int AS "within30m",
      percentile_cont(0.5) WITHIN GROUP(ORDER BY latency::double precision)
        FILTER(WHERE dated AND uk>=since AND en>=since AND latency IS NOT NULL) AS "medianMinutes"
    FROM flags GROUP BY GROUPING SETS ((label,topic),(label)) ORDER BY label,topic LIMIT 1001
  `);
  const coverage=await tx.$queryRaw<{firstScan:Date|null;firstRecordedCandidate:Date|null;firstVisibility:Date|null}[]>`
    SELECT (SELECT min("createdAt") FROM "NewsSourceScan") AS "firstScan",
    (SELECT min("firstSeenAt") FROM "NewsCandidateEvidence") AS "firstRecordedCandidate",
    (SELECT min("firstObservedAt") FROM "NewsVisibilityObservation") AS "firstVisibility"
  `;
  const leases=await tx.newsIngestionLease.findMany({where:{expiresAt:{gt:now}},select:{id:true,expiresAt:true},take:31,orderBy:{expiresAt:'asc'}});
  return {scans:scans.slice(0,6000),evidence:evidence.slice(0,6000),articles:articles.slice(0,1000),coverage:coverage[0],
   truncated:scans.length>6000||evidence.length>6000||articles.length>1000,leases:leases.slice(0,30),leasesTruncated:leases.length>30};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:45000});
 const totals=windows.map(([label,days])=>{
  const scans=historical.scans.filter(r=>r.label===label),ev=historical.evidence.filter(r=>r.label===label),art=historical.articles.filter(r=>r.label===label);
  const sources=registry.map(r=>({...r,scans:summarizeScans(scans.filter(s=>s.sourceKey===r.key)),...compactEvidence(ev.find(e=>e.dimension==='source'&&e.key===r.key))}))
   .sort((a,b)=>b.observedBoth-a.observedBoth||b.publisherDated-a.publisherDated||a.key.localeCompare(b.key));
  return {label,since:new Date(+now-days*DAY).toISOString(),scan:summarizeScans(scans),...compactEvidence(ev.find(e=>e.dimension==='all')),
   articles:compactArticle(art.find(a=>a.topic===null)),sources,topics:TOPICS.map(topic=>({topic,configured:sources.filter(s=>s.topic===topic).length,
     ...compactEvidence(ev.find(e=>e.dimension==='topic'&&e.key===topic)),articles:compactArticle(art.find(a=>a.topic===topic))}))};
 });
 // Keep the expensive exact selector replay off the 45-second dashboard polling path.
 const current=await loadFreshVisibility(db,now);
 const promotion=await semanticPromotionPreview(db,now,env);
 return {generatedAt:now.toISOString(),configured:registry.length,approved:approved.size,reserve:registry.filter(r=>r.kind==='reserve').length,
  truncated:historical.truncated,coverage:historical.coverage,leases:historical.leases,leasesTruncated:historical.leasesTruncated,
  windows:totals,current,promotion,scope:'scan counters are occurrences; unique URLs from retained current evidence, not historical verdicts; observed bilingual is recorded first visibility, not current public reach; source-linked observation can overlap across sources'};
}
