/** The same candidate window, eligibility, latest ordering and locale filter
 * used by the public feed and operational coverage. No HTTP or writes. */
import type {Prisma,PrismaClient} from '@prisma/client';
import {TOPICS,SCD_EVERGREEN_TAG,timeSensitiveTitle,scdEligibleDate,smartNewsTopic,editorialDecision} from './news-domain.ts';
import {sourceKindFor} from './news-sources.ts';
import {collapseNewsEvents,type QualityArticle} from './news-quality.ts';
import {publicTitleForLocale} from './news-localization.ts';
export const PUBLIC_SELECT={
 id:true,url:true,title:true,source:true,language:true,topic:true,tags:true,publishedAt:true,discoveredAt:true,
 publishedAccuracy:true,score:true,summary:true,summaryKind:true,summaryUk:true,summaryEn:true,
 titleUk:true,titleEn:true,imageUrl:true,imageCredit:true,imageLicense:true,imageLicenseUrl:true,imagePageUrl:true
} as const;
export function portalDate(row:{tags:string[];discoveredAt?:Date;publishedAt?:Date}):Date|undefined{
 return row.tags.includes(SCD_EVERGREEN_TAG)&&row.discoveredAt?row.discoveredAt:row.publishedAt;
}
export function portalEligible(row:{url:string;source:string;title:string;topic:string;language:string;publishedAt:Date;publishedAccuracy?:string|null;summary?:string|null},now=Date.now()){
 const kind=sourceKindFor(row);
 if(kind==='own')return true;
 if(editorialDecision(row.title,row.summary||'')!=='ACCEPT')return false;
 const candidate={url:row.url,title:row.title,description:row.summary||'',source:row.source,language:row.language,
  publishedAt:row.publishedAt,publishedAccuracy:row.publishedAccuracy==='published'?'published' as const:'observed' as const,
  hint:TOPICS.find(t=>t===row.topic),curatedSource:true};
 if(timeSensitiveTitle(row.title)&&!scdEligibleDate(candidate,now))return false;
 // Allow editorially relevant brand articles, not the publisher's entire shop.
 return kind!=='brand'||Boolean(smartNewsTopic(candidate));
}

export const PUBLIC_CANDIDATE_LIMIT=600;
export const PUBLIC_PAGE_LIMIT=960;
export async function loadPublicNewsCandidates(db:Pick<PrismaClient,'newsArticle'>,where:Prisma.NewsArticleWhereInput){
 const [original,evergreen]=await Promise.all([
  db.newsArticle.findMany({where,take:PUBLIC_CANDIDATE_LIMIT+1,orderBy:[{publishedAt:'desc'},{id:'asc'}],select:PUBLIC_SELECT}),
  db.newsArticle.findMany({where:{AND:[where,{tags:{has:SCD_EVERGREEN_TAG}}]},take:PUBLIC_CANDIDATE_LIMIT+1,orderBy:[{discoveredAt:'desc'},{id:'asc'}],select:PUBLIC_SELECT})
 ]);
 const rows=[...new Map([...original.slice(0,PUBLIC_CANDIDATE_LIMIT),...evergreen.slice(0,PUBLIC_CANDIDATE_LIMIT)].map(a=>[a.id,a])).values()];
 return {rows,candidateWindowLimited:original.length>PUBLIC_CANDIDATE_LIMIT||evergreen.length>PUBLIC_CANDIDATE_LIMIT};
}
export function compareLatest(a:{id:string;tags:string[];publishedAt:Date;discoveredAt?:Date},b:{id:string;tags:string[];publishedAt:Date;discoveredAt?:Date}){
 return (portalDate(b)||b.publishedAt).getTime()-(portalDate(a)||a.publishedAt).getTime()||a.id.localeCompare(b.id);
}
export function finalizePublicNews<T extends QualityArticle&{titleEn?:string|null}>(rows:readonly T[],lang:string):T[]{
 const grouped=collapseNewsEvents(rows);
 return lang==='uk'||lang==='en'?grouped.filter(a=>Boolean(publicTitleForLocale(a,lang))):grouped;
}
