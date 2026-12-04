/** Read-only SCD 2.1 evidence, no Azure calls, writes, or network fetches. */
import type {PrismaService} from './prisma.ts';
import {TOPICS,SCD_EVERGREEN_TAG,kyivNewsDayStart} from './news-domain.ts';
import {sourceKindFor,selectedNewsSources} from './news-sources.ts';
import {collapseNewsEvents,type QualityArticle} from './news-quality.ts';
import {publicTitleForLocale} from './news-localization.ts';
import {portalEligible,compareLatestPortalRows,loadPublicNewsCandidates,PORTAL_PUBLIC_PAGE_LIMIT} from './news-portal-policy.ts';
type Row=QualityArticle&{url:string;language:string;tags:string[];discoveredAt:Date;titleEn?:string|null};
const DAY=86400000;
export function measurePortalTopic<T extends Row>(rows:readonly T[],now:Date){
 const end=now.getTime(),since=end-DAY,utc=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()),kyiv=kyivNewsDayStart(now).getTime();
 const ranked=collapseNewsEvents(rows.filter(r=>portalEligible(r,end)).sort(compareLatestPortalRows));
 const uk=ranked.filter(r=>publicTitleForLocale(r,'uk')).slice(0,PORTAL_PUBLIC_PAGE_LIMIT);
 const en=ranked.filter(r=>publicTitleForLocale(r,'en')).slice(0,PORTAL_PUBLIC_PAGE_LIMIT);
 const ukIds=new Set(uk.map(r=>r.id)),enIds=new Set(en.map(r=>r.id));
 const visible=ranked.filter(r=>ukIds.has(r.id)||enIds.has(r.id));
 const external=(r:T)=>sourceKindFor(r)!=='own';
 const inWindow=(date:Date,from:number)=>date.getTime()>=from&&date.getTime()<=end;
 const fresh=(r:T,from=since)=>external(r)&&!r.tags.includes(SCD_EVERGREEN_TAG)&&r.publishedAccuracy==='published'&&inWindow(r.publishedAt,from);
 const archive=(r:T)=>external(r)&&r.tags.includes(SCD_EVERGREEN_TAG)&&r.publishedAccuracy==='published'&&r.publishedAt.getTime()<since&&inWindow(r.discoveredAt,since);
 const f=visible.filter(r=>fresh(r)),a=visible.filter(archive),own=visible.filter(r=>!external(r)&&inWindow(r.publishedAt,since));
 return {freshUk:f.filter(r=>ukIds.has(r.id)).length,freshEn:f.filter(r=>enIds.has(r.id)).length,
  freshBoth:f.filter(r=>ukIds.has(r.id)&&enIds.has(r.id)).length,freshEither:f.length,
  freshToday:f.filter(r=>fresh(r,utc)).length,freshTodayKyiv:f.filter(r=>fresh(r,kyiv)).length,
  evergreen:a.length,original:own.length,pendingTranslation:ranked.filter(r=>(fresh(r)||archive(r))&&(!publicTitleForLocale(r,'uk')||!publicTitleForLocale(r,'en'))).length,
  candidates:rows.length,portalEligible:rows.filter(r=>portalEligible(r,end)).length,afterGrouping:ranked.length,
  visibleUk:uk.length,visibleEn:en.length,distinctPublishers:[...new Set(visible.filter(external).map(r=>r.source))]};
}
export async function publicCoverageSnapshot(prisma:PrismaService,now=new Date(),budget?:{spent:number;limit:number}){
 const configured=selectedNewsSources(),categories:Record<string,ReturnType<typeof measurePortalTopic>&{activeSources:null;configuredRss:number;freshDeficit:number}>={};
 // Sequential per topic to bound database concurrency; same candidate windows as public Latest.
 for(const topic of TOPICS){
  const rows=await loadPublicNewsCandidates(prisma,{status:'PUBLISHED',topic});
  const metric=measurePortalTopic(rows,now);
  categories[topic]={...metric,activeSources:null,configuredRss:configured.rss.filter(s=>s.hint===topic).length,freshDeficit:Math.max(0,5-metric.freshBoth)};
 }
 const values=Object.values(categories),sum=(key:'freshEither'|'freshBoth'|'freshToday'|'freshTodayKyiv'|'evergreen'|'original')=>values.reduce((n,r)=>n+r[key],0);
 return {version:1 as const,window:'rolling24h' as const,generatedAt:now.toISOString(),freshToday:sum('freshToday'),freshTodayKyiv:sum('freshTodayKyiv'),
  fresh24h:sum('freshEither'),freshBoth24h:sum('freshBoth'),evergreen24h:sum('evergreen'),original24h:sum('original'),
  activeSources:null,activePublishers:null,configuredSources:configured.rss.length+configured.gdelt.length,
  translated24h:null,available24h:null,medianDelayMinutes:null,
  translationBudgetUsed:budget?.spent??null,translationBudgetLimit:budget?.limit??null,categories,
  scope:'category latest; same 600+600 candidate windows and 960 accessible rows per locale; evergreen date is discovery, not measured first visibility; freshToday UTC; freshTodayKyiv separate'};
}
