/** SCD: deterministic discovery planning. No LLM, scraping, schema change or
 * new external billing. Counts are DB facts; cost is a planning estimate. */
import type {PrismaService} from './prisma.ts';
import {TOPICS,cleanDescription,parseXml,classifyWithReason,SCD_EVERGREEN_TAG,kyivNewsDayStart,type Topic} from './news-domain.ts';
import {archiveFeedUrl,selectedNewsSources,smartDiscoveryEnabled,type RssSource} from './news-sources.ts';
import {azureNewsMonthlyCharLimit,utcNewsAccruedCharCeiling,utcTranslationPeriod} from './news-translation-budget.ts';
import {publicTitleForLocale} from './news-localization.ts';
import {headlineNmtBudgetCharacters} from './news-headline-nmt-plan.ts';
import {excerptSource,teaserNmtCharacterCost,sourceTeaserForLocale,teaserNeedsWork} from './news-teaser-nmt.ts';
import {headlineNeedsWork} from './news-headline-backlog.ts';
const HOUR=3600000,DAY=24*HOUR;
export type Coverage={topic:Topic;total:number;new24h:number;fresh24h:number;readyUk:number;readyEn:number;headlinePending:number;teaserPending:number;sampled:number;truncated:boolean;target:number;deficit:number;freshTarget:number;freshTodayKyiv:number;observed24h:number;evergreen24h:number;archiveDeficit:number};
type Scan={sourceKey:string;createdAt:Date;status:string;accepted:number;candidates:number;duplicates:number};
export type DiscoveryJob={key:string;topic:Topic;isGdelt:boolean;source?:RssSource;page?:number;query?:string;url?:string};
export function discoveryTarget(limit:number,now:Date,avgChars:number){
 const days=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+1,0)).getUTCDate();
 return Math.max(1,Math.min(80,Math.floor(limit/days/Math.max(1,avgChars)/TOPICS.length)));
}
export function buildDiscoveryPlan(sources:ReturnType<typeof selectedNewsSources>,coverage:readonly (Pick<Coverage,'topic'|'total'|'deficit'>&Partial<Pick<Coverage,'archiveDeficit'>>)[],
 history:readonly Scan[],archiveHistory:ReadonlyMap<string,number>,retry:ReadonlyMap<string,number>,gdeltRetry:number,now:Date,available:number,sourceFresh7d:ReadonlyMap<string,number>=new Map()){
 const ms=now.getTime(),latest=new Map<string,Scan>();
 for(const x of history){if(x.status==='cooldown')continue;const old=latest.get(x.sourceKey);if(!old||x.createdAt>old.createdAt)latest.set(x.sourceKey,x);}
 const info=new Map(coverage.map(c=>[c.topic,c]));
 const deficit=(topic:Topic)=>info.get(topic)?.deficit??0;
 const rank=(topic:Topic)=>((info.get(topic)?.total===0)?100:0)+deficit(topic);
 const age=(key:string)=>ms-(latest.get(key)?.createdAt.getTime()??0);
 const due=(key:string,interval:number)=>(retry.get(key)||0)<=ms&&age(key)>=interval;
 const order=(a:{key:string;topic:Topic},b:{key:string;topic:Topic})=>{
  // Once overdue, age wins. Popular topics cannot starve rarer ones.
  const overdueA=age(a.key)>=3*HOUR,overdueB=age(b.key)>=3*HOUR;
  if(overdueA!==overdueB)return overdueA?-1:1;
  if(overdueA&&overdueB&&age(a.key)!==age(b.key))return age(b.key)-age(a.key);
  return rank(b.topic)-rank(a.topic)||(sourceFresh7d.get(b.key)||0)-(sourceFresh7d.get(a.key)||0)||age(b.key)-age(a.key)||a.key.localeCompare(b.key);
 };
 const rss:DiscoveryJob[]=sources.rss.map(s=>({key:s.key,topic:s.hint,isGdelt:false,source:s,url:s.url}))
  .filter(s=>due(s.key,deficit(s.topic)>0?15*60000:60*60000)).sort(order).slice(0,12);
 const gdelt:DiscoveryJob[]=gdeltRetry>ms?[]:sources.gdelt.map(([key,query,topic])=>({key:'gdelt-'+key,topic,query,isGdelt:true}))
  .filter(s=>due(s.key,30*60000)).sort(order).slice(0,1);
 const archive:DiscoveryJob[]=[];
 if(available>0)for(const source of [...sources.rss].sort((a,b)=>rank(b.hint)-rank(a.hint)||a.key.localeCompare(b.key))){
  if(archive.length>=2)break;
  if((info.get(source.hint)?.archiveDeficit??deficit(source.hint))<=0||latest.get(source.key)?.status!=='ok'||(retry.get(source.key)||0)>ms)continue;
  // Persisted scan timestamps ensure page rotation survives restart.
  const pages=Array.from({length:12},(_,i)=>i+2).flatMap(page=>{
   const url=archiveFeedUrl(source,page),key='scd-archive:'+source.key+':'+page;
   return url?[{key,page,url,last:archiveHistory.get(key)||0}]:[];
  });
  if(!pages.length||pages.some(p=>ms-p.last<2*HOUR))continue;
  const next=pages.filter(p=>ms-p.last>=7*DAY&&(retry.get(p.key)||0)<=ms)
   .sort((a,b)=>a.last-b.last||a.page-b.page)[0];
  if(next)archive.push({key:next.key,topic:source.hint,isGdelt:false,source,page:next.page,url:next.url});
 }
 return [...rss,...gdelt,...archive];
}
type CostRow={title:string;language:string;feedDescription:string|null;summary:string|null;summaryKind:string};
export function estimatedArticleChars(row:CostRow){
 const title=cleanDescription(row.title).slice(0,240),excerpt=excerptSource(row);
 // Measure the input plan for each required target; this is not a paid-call
 // receipt. Native English is normally copied, not sent to Azure.
 let n=0;
 for(const locale of ['uk','en'] as const){
  if(!publicTitleForLocale({title, titleUk:null,titleEn:null},locale))
   n+=headlineNmtBudgetCharacters(title,locale);
  if(excerpt&&!sourceTeaserForLocale(excerpt,row.language,locale))n+=teaserNmtCharacterCost(excerpt,locale);
 }
 return n;
}
export async function discoverySnapshot(prisma:PrismaService,now=new Date()){
 const since=new Date(now.getTime()-DAY),week=new Date(now.getTime()-7*DAY);
 const where={status:'PUBLISHED'} as const;
 const [total,new24h,fresh24h,freshTodayKyiv,observed24h,evergreen24h,sample,usage,completedRecent,sourceRows,sourceFresh,sourceFreshToday]=await Promise.all([
  prisma.newsArticle.groupBy({by:['topic'],where,_count:{_all:true}}),
  prisma.newsArticle.groupBy({by:['topic'],where:{...where,discoveredAt:{gte:since}},_count:{_all:true}}),
  prisma.newsArticle.groupBy({by:['topic'],where:{...where,publishedAt:{gte:since,lte:now},publishedAccuracy:'published',NOT:{source:{startsWith:'Galaxiora'}}},_count:{_all:true}}),
  prisma.newsArticle.groupBy({by:['topic'],where:{...where,publishedAt:{gte:kyivNewsDayStart(now),lte:now},publishedAccuracy:'published',NOT:{source:{startsWith:'Galaxiora'}}},_count:{_all:true}}),
  prisma.newsArticle.groupBy({by:['topic'],where:{...where,publishedAt:{gte:since,lte:now},publishedAccuracy:'observed',NOT:{source:{startsWith:'Galaxiora'}}},_count:{_all:true}}),
  prisma.newsArticle.groupBy({by:['topic'],where:{...where,discoveredAt:{gte:since,lte:now},publishedAt:{lt:since},tags:{has:SCD_EVERGREEN_TAG}},_count:{_all:true}}),
  prisma.newsArticle.findMany({where:{...where,discoveredAt:{gte:week},NOT:{source:{startsWith:'Galaxiora'}}},take:240,orderBy:{discoveredAt:'desc'},select:{title:true,language:true,feedDescription:true,summary:true,summaryKind:true}}),
  prisma.newsTranslationUsage.findUnique({where:{period:utcTranslationPeriod(now)}}),
  prisma.newsArticle.count({where:{...where,editorialAttemptedAt:{gte:since},editorialNextAttemptAt:null,titleUk:{not:null}}}),
  prisma.newsSourceScan.groupBy({by:['sourceKey'],where:{createdAt:{gte:week},accepted:{gt:0}},_sum:{accepted:true}}),
  prisma.newsArticle.groupBy({by:['source'],where:{...where,publishedAt:{gte:week,lte:now},publishedAccuracy:'published',NOT:{source:{startsWith:'Galaxiora'}}},_count:{_all:true},_max:{publishedAt:true}}),
  prisma.newsArticle.groupBy({by:['source'],where:{...where,publishedAt:{gte:since,lte:now},publishedAccuracy:'published',NOT:{source:{startsWith:'Galaxiora'}}},_count:{_all:true}})
 ]);
 // A malformed historic title must not prevent all discovery or admin reports.
 let unplannable=0;
 const costs=sample.flatMap(row=>{try{const n=estimatedArticleChars(row);return Number.isFinite(n)&&n>0?[n]:[];}catch{unplannable++;return [];}});
 const avgChars=costs.length?Math.max(1,Math.round(costs.reduce((s,n)=>s+n,0)/costs.length)):400;
 const limit=azureNewsMonthlyCharLimit(),spent=usage?.characters??0;
 const ceiling=utcNewsAccruedCharCeiling(now,limit),available=Math.max(0,ceiling-spent);
 const target=discoveryTarget(limit,now,avgChars);
 const count=(rows:typeof total,topic:Topic)=>rows.find(r=>r.topic===topic)?._count._all??0;
 const coverage:Coverage[]=await Promise.all(TOPICS.map(async topic=>{
  const rows=await prisma.newsArticle.findMany({where:{...where,topic},take:2000,orderBy:{publishedAt:'desc'},select:{title:true,titleUk:true,titleEn:true,language:true,feedDescription:true,summary:true,summaryKind:true,summaryUk:true,summaryEn:true}});
  const n=count(total,topic),added=count(new24h,topic),fresh=count(fresh24h,topic),evergreen=count(evergreen24h,topic);
  // Search freshness regardless of archive volume or remaining translation quota.
  const freshTarget=5;
  return {topic,total:n,new24h:added,fresh24h:fresh,freshTodayKyiv:count(freshTodayKyiv,topic),observed24h:count(observed24h,topic),evergreen24h:evergreen,sampled:rows.length,truncated:n>rows.length,target,freshTarget,deficit:Math.max(0,freshTarget-fresh),archiveDeficit:Math.max(0,Math.min(80,target)-Math.max(fresh,Math.max(0,added-evergreen))-evergreen),
   readyUk:rows.filter(r=>Boolean(publicTitleForLocale(r,'uk'))).length,
   readyEn:rows.filter(r=>Boolean(publicTitleForLocale(r,'en'))).length,
   headlinePending:rows.filter(headlineNeedsWork).length,teaserPending:rows.filter(teaserNeedsWork).length};
 }));
 const configured=selectedNewsSources();
 const proven=coverage.map(c=>({topic:c.topic,configured:configured.rss.filter(s=>s.hint===c.topic).length,
  acceptedIn7d:configured.rss.filter(s=>s.hint===c.topic&&sourceRows.some(r=>r.sourceKey===s.key)).map(s=>s.key)}));
 const sourcePerformance=configured.rss.map(s=>({key:s.key,topic:s.hint,source:s.name,fresh7d:sourceFresh.find(x=>x.source===s.name)?._count._all??0,fresh24h:sourceFreshToday.find(x=>x.source===s.name)?._count._all??0,latestConfirmedPublishedAt:sourceFresh.find(x=>x.source===s.name)?._max.publishedAt??null,acceptedIn7d:sourceRows.find(x=>x.sourceKey===s.key)?._sum.accepted??0}));
 return {enabled:smartDiscoveryEnabled(),generatedAt:now.toISOString(),coverage,sourceEvidence:proven,sourcePerformance,kyivDayStart:kyivNewsDayStart(now).toISOString(),nonemptyCategories:coverage.filter(c=>c.total>0).length,
  new24h:coverage.reduce((n,c)=>n+c.new24h,0),fresh24h:coverage.reduce((n,c)=>n+c.fresh24h,0),freshTodayKyiv:coverage.reduce((n,c)=>n+c.freshTodayKyiv,0),observed24h:coverage.reduce((n,c)=>n+c.observed24h,0),evergreen24h:coverage.reduce((n,c)=>n+c.evergreen24h,0),recentSuccessfulEditorialRows:completedRecent,
  quota:{period:utcTranslationPeriod(now),limit,spent,available,remaining:Math.max(0,limit-spent),accruedCeiling:ceiling,
   estimatedCharsPerArticle:avgChars,costSample:costs.length,unplannable,estimatedAvailableArticles:Math.floor(available/avgChars),
   note:'Internal reserved characters include failed attempts; estimated article cost is based on recent publisher metadata, not Azure billing.'},
  limits:{maxRssPerCycle:12,maxIndexPerCycle:1,maxArchivePerCycle:2,maxArchiveAgeDays:null,archiveAgePolicy:'positive_evergreen_evidence_no_age_limit'}};
}


/** Read-only preflight for the previously empty topic, using only the configured
 * public feeds, with the same same-site redirect rule as ingestion. No DB writes,
 * no Azure calls, no user-supplied network endpoints. */
export async function probeGrowthSources(fetcher:typeof fetch=fetch,env=process.env){
 const feeds=selectedNewsSources(env).rss.filter(s=>s.hint==='self-development').slice(0,8);
 const results:{key:string;status:string;candidates:number;eligible:number;exampleTitles:string[]}[]=[];
 for(const source of feeds){
  let candidates=0,eligible=0;const exampleTitles:string[]=[];
  try{
   let target=source.url,response:Response|null=null;
   for(let hop=0;hop<4;hop++){
    response=await fetcher(target,{redirect:'manual',signal:AbortSignal.timeout(9000),
     headers:{Accept:'application/rss+xml,application/atom+xml,application/xml,text/xml','User-Agent':'GalaxioraNews/1.2 (+https://galaxiora.com/en/methodology)'}});
    if(response.status<300||response.status>=400)break;
    const loc=response.headers.get('location');if(!loc||hop===3)throw Error('redirect refused');
    const next=new URL(loc,target),prev=new URL(target);
    if(next.protocol!=='https:'||next.username||next.password||next.port||next.hostname.replace(/^www\./,'')!==prev.hostname.replace(/^www\./,''))throw Error('cross-site redirect refused');
    target=next.toString();
   }
   if(!response?.ok)throw Error('HTTP '+(response?.status??0));
   if(Number(response.headers.get('content-length')||0)>1500000)throw Error('feed too large');
   const type=response.headers.get('content-type')||'';
   if(!/xml|rss|atom|text|octet-stream/i.test(type))throw Error('unexpected content type');
   const xml=await response.text();if(xml.length>1500000)throw Error('feed too large');
   const items=parseXml(xml,source.name);candidates=items.length;
   for(const item of items){
    const {article}=classifyWithReason({...item,hint:source.hint,smartDiscovery:true,curatedSource:true,allowEvergreenArchive:true,allowSnippet:false});
    if(article?.topic==='self-development'){eligible++;if(exampleTitles.length<2)exampleTitles.push(article.title);}
   }
   results.push({key:source.key,status:eligible?'eligible':candidates?'no_eligible_items':'empty',candidates,eligible,exampleTitles});
  }catch(error){results.push({key:source.key,status:String(error instanceof Error?error.message:error).slice(0,120),candidates,eligible,exampleTitles});}
  if(results.filter(x=>x.eligible>0).length>=2)break;
 }
 return {results,provenEligibleFeeds:results.filter(x=>x.eligible>0).length};
}
