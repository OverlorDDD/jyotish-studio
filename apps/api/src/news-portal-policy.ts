/** Shared public-feed contract. Keep metrics and visitor-facing selection in lockstep. */
import type {Prisma} from '@prisma/client';
import type {PrismaService} from './prisma.ts';
import {TOPICS,SCD_EVERGREEN_TAG,SCD_TOPIC_EVIDENCE_TAG,timeSensitiveTitle,scdEligibleDate,smartNewsTopic,editorialDecision} from './news-domain.ts';
import {sourceKindFor,editorialSourceTier} from './news-sources.ts';
import {collapseNewsEvents,type QualityArticle} from './news-quality.ts';
import {publicTitleForLocale} from './news-localization.ts';
import {publicVerdictVisible,type PublishedVerdict} from './news/publication.ts';
export const PUBLIC_SELECT={
 id:true,url:true,title:true,source:true,language:true,topic:true,tags:true,publishedAt:true,discoveredAt:true,
 publishedAccuracy:true,score:true,summary:true,summaryKind:true,summaryUk:true,summaryEn:true,
 titleUk:true,titleEn:true,imageUrl:true,imageCredit:true,imageLicense:true,imageLicenseUrl:true,imagePageUrl:true,
 editorialRuleset:true,editorialSourceKey:true,editorialKind:true,editorialValidUntilDay:true
} as const;

type DatedRow={tags:string[];publishedAt?:Date;discoveredAt?:Date};
/** Old SCD2 marked freshly published educational titles evergreen too.
 * Interpret legacy tags by the actual publication-to-discovery delay.
 * Never rewrite stored source timestamps or move a story to today's date. */
export function isArchiveImport(row:DatedRow):boolean{
 return Boolean(row.tags.includes(SCD_EVERGREEN_TAG)&&row.discoveredAt&&row.publishedAt&&
  row.discoveredAt.getTime()-row.publishedAt.getTime()>86400000);
}
export function portalDate(row:DatedRow):Date|undefined{
 return isArchiveImport(row)?row.discoveredAt:row.publishedAt;
}
export function portalEligible(row:{url:string;source:string;title:string;topic:string;language:string;titleUk?:string|null;titleEn?:string|null;publishedAt:Date;publishedAccuracy?:string|null;summary?:string|null;tags?:string[]}&PublishedVerdict,now=Date.now()){
 if(row.editorialRuleset)return publicVerdictVisible(row,now);
 const kind=sourceKindFor(row);
 if(kind==='own')return true;
 if(editorialDecision(row.title,row.summary||'')!=='ACCEPT')return false;
 const candidate={url:row.url,title:row.title,description:row.summary||'',source:row.source,language:row.language,
  publishedAt:row.publishedAt,publishedAccuracy:row.publishedAccuracy==='published'?'published' as const:'observed' as const,
  hint:TOPICS.find(t=>t===row.topic),curatedSource:true};
 if(timeSensitiveTitle(row.title)&&!scdEligibleDate(candidate,now))return false;
 return kind!=='brand'||Boolean(smartNewsTopic(candidate))||Boolean(candidate.hint&&row.tags?.includes(SCD_TOPIC_EVIDENCE_TAG));
}
export const PORTAL_CANDIDATE_LIMIT=600;
export const PORTAL_PUBLIC_PAGE_LIMIT=20*48;
type LatestRow=DatedRow&{id:string;publishedAt:Date;publishedAccuracy?:string|null;source?:string;url?:string};
/** Current confirmed publisher news precedes archive imports regardless of
 * their discovery timestamp. Preserve prior ordering inside each cohort. */
export function recentPublisherPriority(row:LatestRow,now:number){
 const age=now-row.publishedAt.getTime();
 return Boolean(row.source&&sourceKindFor({url:row.url||'',source:row.source})!=='own'&&row.publishedAccuracy==='published'&&!isArchiveImport(row)&&age>=0&&age<=7*86400000)?1:0;
}
export function compareLatestPortalRows(a:LatestRow,b:LatestRow,now=Date.now()){
 return recentPublisherPriority(b,now)-recentPublisherPriority(a,now)|| (portalDate(b)||b.publishedAt).getTime()-(portalDate(a)||a.publishedAt).getTime()||a.id.localeCompare(b.id);
}
export async function loadPublicNewsCandidates(prisma:PrismaService,where:Prisma.NewsArticleWhereInput,limit=PORTAL_CANDIDATE_LIMIT){
 const [original,evergreen]=await Promise.all([
  prisma.newsArticle.findMany({where,take:limit,orderBy:[{publishedAt:'desc'},{id:'asc'}],select:PUBLIC_SELECT}),
  prisma.newsArticle.findMany({where:{AND:[where,{tags:{has:SCD_EVERGREEN_TAG}}]},take:limit,orderBy:[{discoveredAt:'desc'},{id:'asc'}],select:PUBLIC_SELECT})
 ]);
 return [...new Map([...original,...evergreen].map(a=>[a.id,a])).values()];
}

/** Only language-ready stories compete in that language. Prefer a bilingual
 * representative in a matching event, but keep own/external provenance and
 * source date class. Results retain their representative's original order. */
export function selectPublicNewsRows<T extends QualityArticle&{tags:string[];discoveredAt?:Date}>(rows:readonly T[],lang:string):T[]{
 const ready=(r:T)=>(publicTitleForLocale(r,'uk')?1:0)+(publicTitleForLocale(r,'en')?1:0);
 const available=lang==='uk'||lang==='en'?rows.filter(r=>Boolean(publicTitleForLocale(r,lang))):rows;
 const own=(r:T)=>sourceKindFor({url:r.url||'',source:r.source})==='own';
 return collapseNewsEvents(available,(candidate,previous)=>
  own(candidate)===own(previous)&&isArchiveImport(candidate)===isArchiveImport(previous)&&ready(candidate)>ready(previous));
}

// Round-robin by actual editorial topic, preserving order within each topic.
// No artificial stories or duplicates for sparse categories.
export function balancePortalTopics<T extends {topic:string}>(rows:readonly T[]):T[]{
 const groups=TOPICS.map(topic=>rows.filter(r=>r.topic===topic));
 const rest=rows.filter(r=>!(TOPICS as readonly string[]).includes(r.topic));
 const out:T[]=[];
 const length=Math.max(0,...groups.map(g=>g.length));
 for(let i=0;i<length;i++)for(const group of groups)if(group[i])out.push(group[i]);
 return [...out,...rest];
}

/** Two topics at a time: bounded database concurrency on the small Oracle VM. */
export async function loadBalancedPublicNewsCandidates(prisma:PrismaService,where:Prisma.NewsArticleWhereInput){
 const batches:Awaited<ReturnType<typeof loadPublicNewsCandidates>>[]=[];
 for(let i=0;i<TOPICS.length;i+=2){
  batches.push(...await Promise.all(TOPICS.slice(i,i+2).map(topic=>loadPublicNewsCandidates(prisma,{...where,topic},120))));
 }
 return batches.flat();
}

/** Stable tiered selection for the public editorial page; freshness section and
 * search retain their own existing order. Keep all eligible records reachable. */
export function editorialPortalOrder<T extends LatestRow&{url:string;source:string;topic:string;relevance:number}>(rows:readonly T[],allTopics:boolean,now=Date.now()){
 const order=(items:T[])=>{
  const sorted=items.sort((a,b)=>recentPublisherPriority(b,now)-recentPublisherPriority(a,now)||b.relevance-a.relevance||compareLatestPortalRows(a,b,now));
  const seen=new Map<string,number>(),first:T[]=[],rest:T[]=[];
  for(const row of sorted){
   let host=row.source;try{host=new URL(row.url).hostname.replace(/^www\./,'').toLowerCase();}catch{}const count=seen.get(host)||0;
   (count<2?first:rest).push(row);seen.set(host,count+1);
  }
  return allTopics?[...balancePortalTopics(first),...balancePortalTopics(rest)]:[...first,...rest];
 };
 return [...order(rows.filter(r=>editorialSourceTier(r)==='primary')),...order(rows.filter(r=>editorialSourceTier(r)==='reserve'))];
}

/** Current rolling publisher-dated public feed. One shared contract for
 * public and staff status; grouped representatives follow latest ordering. */
export async function loadFreshVisibility(prisma:PrismaService,now:Date){
 const rows=await prisma.newsArticle.findMany({where:{status:'PUBLISHED',publishedAccuracy:'published',
  publishedAt:{gte:new Date(+now-86400000),lte:now}},take:PORTAL_CANDIDATE_LIMIT+1,
  orderBy:[{publishedAt:'desc'},{id:'asc'}],select:PUBLIC_SELECT});
 const eligible=rows.slice(0,PORTAL_CANDIDATE_LIMIT).filter(a=>sourceKindFor(a)!=='own'&&!isArchiveImport(a)&&publicVerdictVisible(a,+now)&&portalEligible(a,+now))
  .sort((a,b)=>compareLatestPortalRows(a,b,+now));
 const uk=selectPublicNewsRows(eligible,'uk'),en=selectPublicNewsRows(eligible,'en');
 const enIds=new Set(en.map(a=>a.id)),both=uk.filter(a=>enIds.has(a.id));
 return {uk:uk.length,en:en.length,bilingual:both.length,publishersBilingual:new Set(both.map(a=>a.source)).size,
  sampled:Math.min(rows.length,PORTAL_CANDIDATE_LIMIT),truncated:rows.length>PORTAL_CANDIDATE_LIMIT,
  asOf:now.toISOString(),scope:'rolling publisher-dated external articles, latest grouped locale-ready feed'};
}
