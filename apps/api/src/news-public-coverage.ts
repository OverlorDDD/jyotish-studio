/** SCD 2.1 evidence, separate from ingestion scheduling until calibrated.
 * Public totals use the exact category Latest feed window, grouping and locale gates.
 * Historical first-visible timestamps are not recorded yet: no invented lag. */
import type {PrismaClient} from '@prisma/client';
import {TOPICS,SCD_EVERGREEN_TAG,kyivNewsDayStart} from './news-domain.ts';
import {sourceKindFor} from './news-sources.ts';
import {compareLatest,finalizePublicNews,loadPublicNewsCandidates,portalEligible,PUBLIC_PAGE_LIMIT} from './news-public-policy.ts';
import {publicTitleForLocale} from './news-localization.ts';
const DAY=86400000;
type Row={id:string;url:string;source:string;title:string;topic:string;language:string;tags:string[];publishedAt:Date;discoveredAt:Date;publishedAccuracy?:string|null;summary?:string|null;titleUk?:string|null;titleEn?:string|null};
export function measurePublicCoverage(rows:readonly Row[],now:Date,candidateWindowLimited=false){
 const ms=now.getTime(),since=ms-DAY,today=kyivNewsDayStart(now).getTime();
 const between=(d:Date,start:number)=>d.getTime()>=start&&d.getTime()<=ms;
 const own=(r:Row)=>sourceKindFor(r)==='own';
 const fresh=(r:Row,start=since)=>!own(r)&&r.publishedAccuracy==='published'&&between(r.publishedAt,start);
 const evergreen=(r:Row)=>!own(r)&&r.tags.includes(SCD_EVERGREEN_TAG)&&r.publishedAt.getTime()<since&&between(r.discoveredAt,since);
 const ordered=rows.filter(r=>portalEligible(r,ms)).sort(compareLatest);
 const grouped=finalizePublicNews(ordered,'all');
 const uk=finalizePublicNews(ordered,'uk'),en=finalizePublicNews(ordered,'en');
 const ukWindow=uk.slice(0,PUBLIC_PAGE_LIMIT),enWindow=en.slice(0,PUBLIC_PAGE_LIMIT);
 const ids=new Set(enWindow.map(r=>r.id)),both=ukWindow.filter(r=>ids.has(r.id));
 const count=(rr:readonly Row[],fn:(r:Row)=>boolean)=>rr.filter(fn).length;
 const freshVisibleBoth24h=count(both,r=>fresh(r));
 const stats=(rr:readonly Row[])=>({fresh24h:count(rr,r=>fresh(r)),freshTodayKyiv:count(rr,r=>fresh(r,today)),evergreen24h:count(rr,evergreen),ownAdded24h:count(rr,r=>own(r)&&between(r.discoveredAt,since)),observed24h:count(rr,r=>!own(r)&&r.publishedAccuracy==='observed'&&between(r.publishedAt,since))});
 return {candidateWindowLimited,pageWindowLimited:uk.length>PUBLIC_PAGE_LIMIT||en.length>PUBLIC_PAGE_LIMIT,
  candidateRows:rows.length,portalEligible:ordered.length,grouped:grouped.length,duplicateCardsSuppressed:ordered.length-grouped.length,
  publicTotalUk:uk.length,publicTotalEn:en.length,visibleUk:stats(ukWindow),visibleEn:stats(enWindow),visibleBoth:stats(both),
  freshVisibleUk24h:count(ukWindow,r=>fresh(r)),freshVisibleEn24h:count(enWindow,r=>fresh(r)),freshVisibleBoth24h,
  freshDeficit:Math.max(0,5-freshVisibleBoth24h),freshTarget:5,
  freshEligibleBeforeLocalization:count(grouped,r=>fresh(r)),
  freshMissingUk:count(grouped,r=>fresh(r)&&!publicTitleForLocale(r,'uk')),
  freshMissingEn:count(grouped,r=>fresh(r)&&!publicTitleForLocale(r,'en')),
  freshFilteredByPortal:count(rows,r=>fresh(r))-count(ordered,r=>fresh(r)),
  firstVisibleLag:null};
}
export async function publicCoverageSnapshot(db:Pick<PrismaClient,'newsArticle'>,now=new Date()){
 const topics=[];
 // Bounded sequential category reads; do not fan out unbounded DB connections.
 for(const topic of TOPICS){
  const {rows,candidateWindowLimited}=await loadPublicNewsCandidates(db,{status:'PUBLISHED',topic});
  topics.push({topic,...measurePublicCoverage(rows,now,candidateWindowLimited)});
 }
 return {version:'scd21-public-coverage-v1',generatedAt:now.toISOString(),kyivDayStart:kyivNewsDayStart(now).toISOString(),
  scope:'portal/category/latest; same candidate and page limits as public API',topics,
  totals:{freshVisibleUk24h:topics.reduce((n,t)=>n+t.freshVisibleUk24h,0),freshVisibleEn24h:topics.reduce((n,t)=>n+t.freshVisibleEn24h,0),freshVisibleBoth24h:topics.reduce((n,t)=>n+t.freshVisibleBoth24h,0)},
  limited:topics.some(t=>t.candidateWindowLimited||t.pageWindowLimited)};
}
