/** Read-only SCD 2.1 evidence, no Azure calls, writes, or network fetches. */
import type {PrismaService} from './prisma.ts';
import {TOPICS,kyivNewsDayStart} from './news-domain.ts';
import {sourceKindFor,selectedNewsSources} from './news-sources.ts';
import {collapseNewsEvents,type QualityArticle} from './news-quality.ts';
import {publicTitleForLocale} from './news-localization.ts';
import {portalEligible,compareLatestPortalRows,loadPublicNewsCandidates,PORTAL_PUBLIC_PAGE_LIMIT,isArchiveImport,selectPublicNewsRows} from './news-portal-policy.ts';
type Row=QualityArticle&{url:string;language:string;tags:string[];discoveredAt:Date;titleEn?:string|null};
const DAY=86400000;
export function measurePortalTopic<T extends Row>(rows:readonly T[],now:Date){
 const end=now.getTime(),since=end-DAY,utc=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()),kyiv=kyivNewsDayStart(now).getTime();
 const eligible=rows.filter(r=>portalEligible(r,end)).sort((a,b)=>compareLatestPortalRows(a,b,end));
 const ranked=selectPublicNewsRows(eligible,'all');
 const uk=selectPublicNewsRows(eligible,'uk').slice(0,PORTAL_PUBLIC_PAGE_LIMIT);
 const en=selectPublicNewsRows(eligible,'en').slice(0,PORTAL_PUBLIC_PAGE_LIMIT);
 const enIds=new Set(en.map(r=>r.id));
 const visible=[...new Map([...uk,...en].map(r=>[r.id,r])).values()];
 const both=uk.filter(r=>enIds.has(r.id));
 const external=(r:T)=>sourceKindFor(r)!=='own';
 const inWindow=(date:Date,from:number)=>date.getTime()>=from&&date.getTime()<=end;
 const fresh=(r:T,from=since)=>external(r)&&!isArchiveImport(r)&&r.publishedAccuracy==='published'&&inWindow(r.publishedAt,from);
 const archive=(r:T)=>external(r)&&isArchiveImport(r)&&r.publishedAccuracy==='published'&&r.publishedAt.getTime()<since&&inWindow(r.discoveredAt,since);
 const unique=(items:T[])=>collapseNewsEvents(items);
 const f=unique(visible.filter(r=>fresh(r))),a=unique(visible.filter(archive)),own=unique(visible.filter(r=>!external(r)&&inWindow(r.publishedAt,since)));
 // Current public bilingual availability among newly discovered records, not
 // a measured first-publication event or a count of Azure translations.
 const addedBoth=both.filter(r=>external(r)&&inWindow(r.discoveredAt,since));
 return {freshUk:uk.filter(r=>fresh(r)).length,freshEn:en.filter(r=>fresh(r)).length,
  freshBoth:both.filter(r=>fresh(r)).length,freshEither:f.length,
  freshToday:unique(visible.filter(r=>fresh(r,utc))).length,freshTodayKyiv:unique(visible.filter(r=>fresh(r,kyiv))).length,freshTodayBothKyiv:both.filter(r=>fresh(r,kyiv)).length,
  evergreen:a.length,original:own.length,addedBoth24h:addedBoth.length,pendingTranslation:ranked.filter(r=>external(r)&&inWindow(r.discoveredAt,since)&&(!publicTitleForLocale(r,'uk')||!publicTitleForLocale(r,'en'))).length,
  candidates:rows.length,portalEligible:rows.filter(r=>portalEligible(r,end)).length,afterGrouping:ranked.length,
  visibleUk:uk.length,visibleEn:en.length,distinctPublishers:[...new Set(visible.filter(external).map(r=>r.source))]};
}
export function hasRecordedHeadlineNmt(tags:readonly string[],now:Date){
 const prefix='scd:headline-nmt-v1:',end=now.getTime();
 return tags.some(tag=>{if(!tag.startsWith(prefix))return false;const at=Date.parse(tag.slice(prefix.length));return Number.isFinite(at)&&at>=end-86400000&&at<=end;});
}
export async function publicCoverageSnapshot(prisma:PrismaService,now=new Date(),budget?:{spent:number;limit:number},includeNmtTelemetry=false){
 const configured=selectedNewsSources(),categories:Record<string,ReturnType<typeof measurePortalTopic>&{activeSources:null;configuredRss:number;freshDeficit:number}>={};
 // Sequential per topic to bound database concurrency; same candidate windows as public Latest.
 for(const topic of TOPICS){
  const rows=await loadPublicNewsCandidates(prisma,{status:'PUBLISHED',topic});
  const metric=measurePortalTopic(rows,now);
  categories[topic]={...metric,activeSources:null,configuredRss:configured.rss.filter(s=>s.hint===topic).length,freshDeficit:Math.max(0,5-metric.freshBoth)};
 }
 // Admin only; bounded distinct article count, never infer historical translation success.
 const translated=includeNmtTelemetry?await prisma.newsArticle.findMany({where:{status:'PUBLISHED',editorialAttemptedAt:{gte:new Date(now.getTime()-86400000),lte:now}},select:{tags:true},take:10001}):null;
 const values=Object.values(categories),sum=(key:'freshEither'|'freshBoth'|'freshToday'|'freshTodayKyiv'|'freshTodayBothKyiv'|'evergreen'|'original'|'addedBoth24h')=>values.reduce((n,r)=>n+r[key],0);
 return {version:1 as const,window:'rolling24h' as const,generatedAt:now.toISOString(),freshToday:sum('freshToday'),freshTodayKyiv:sum('freshTodayKyiv'),freshTodayBothKyiv:sum('freshTodayBothKyiv'),
  fresh24h:sum('freshEither'),freshBoth24h:sum('freshBoth'),evergreen24h:sum('evergreen'),original24h:sum('original'),
  activeSources:null,activePublishers:null,configuredSources:configured.rss.length+configured.gdelt.length,
  translated24h:translated&&translated.length<=10000?translated.filter(row=>hasRecordedHeadlineNmt(row.tags,now)).length:null,available24h:sum('addedBoth24h'),medianDelayMinutes:null,
  translationBudgetUsed:budget?.spent??null,translationBudgetLimit:budget?.limit??null,categories,
  scope:'category latest; same 600+600 candidate windows and 960 accessible rows per locale; available24h counts newly discovered external records currently visible in both category feeds; no first-visibility event ledger; translated24h is a lower bound of records with a persisted successful headline translation since SCD23; evergreen date is discovery, not measured first visibility; freshToday UTC; freshTodayKyiv separate'};
}
