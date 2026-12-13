/** GalaxiNews translation pipeline v2. No cloud LLM calls or AI summarization.
 * Factual publisher metadata only, never full article bodies or headline speculation.
 */
import type {PrismaService} from './prisma.ts';
import {randomUUID} from 'node:crypto';
import {cleanDescription,TOPICS,SCD_EVERGREEN_TAG,timeSensitiveTitle,scdEligibleDate} from './news-domain.ts';
import {smartDiscoveryEnabled} from './news-sources.ts';
import {storedVerdictVisible,type PublishedVerdict} from './news/publication.ts';
import {editorialSourceFacts,hasEditorialEvidence} from './news-editorial-coverage.ts';
import {checkNewsTranslator,newsScopeApproved,newsTranslationScope,selectedNewsTranslationProvider,translateNewsText,translateLocalizedHeadline,type TranslationFetch} from './news-translation.ts';
import {reserveAzureNewsCharacters,NewsTranslationBudgetExceeded,NewsTranslationPaceExceeded} from './news-translation-budget.ts';
import {isLocalizedNewsTitle,canReuseEnglishSource} from './news-localization.ts';
import {headlineNmtBudgetCharacters} from './news-headline-nmt-plan.ts';
import {headlineNeedsWork,NEWS_HEADLINE_RETRY_LIMIT} from './news-headline-backlog.ts';
import {excerptSource,teaserNeedsWork,teaserLocaleReady,teaserNmtCharacterCost,
 sourceTeaserForLocale,validNewsTeaser,translateLocalizedTeaser} from './news-teaser-nmt.ts';

type Draft={id:string;title:string;titleUk?:string|null;titleEn?:string|null;summaryUk?:string|null;summaryEn?:string|null;
 feedDescription:string|null;summary:string|null;summaryKind:string;language:string};
type Output={headlineNmt?:true;id:string;titleUk:string;titleEn?:string;summaryUk:string;summaryEn:string};
export const NEWS_TRANSLATION_MODE='local_nmt_only';
/** Never reserve translation quota for an expired or disabled NEWS5-R row. */
export const translationVerdictEligible=(row:PublishedVerdict,now=Date.now(),env=process.env)=>!row.editorialRuleset||storedVerdictVisible(row,now,env);
/** Stop repeated billed attempts on permanently untranslatable publisher titles. */
export const MAX_NEWS_TRANSLATION_ATTEMPTS=NEWS_HEADLINE_RETRY_LIMIT;
const MAX_TEASER_SOURCE=280;

/** Translate a concise publisher-supplied RSS description, not a generated synopsis.
 * The original attribution/link stays in the public news card. A missing usable
 * source description is a TITLE-ONLY card, not license to invent an abstract.
 */
export function extractSourceTeaser(article:Draft):string{
 if(!hasEditorialEvidence(article))return '';
 const source=editorialSourceFacts(article);
 const cut=source.slice(0,MAX_TEASER_SOURCE);
 // Avoid cutting in the middle of a word whenever possible.
 const trimmed=cut.length<source.length?cut.replace(/\s+\S*$/,''):cut;
 return cleanDescription(trimmed);
}
const isUkrainian=(language:string)=>/^(?:uk|ua)(?:$|[-_])/i.test(language);
const isEnglish=(language:string)=>/^(?:en)(?:$|[-_])/i.test(language);

/** Kept under the former exported name to avoid disrupting scheduler callers.
 * fetcher injection is for tests, not a fallback. No GROQ/GEMINI/OPENROUTER keys.
 */
export function headlineFailureClass(error:unknown):string{
 const message=error instanceof Error?error.message:String(error);
 const http=/^Azure headlines HTTP (\d{3})$/.exec(message);
 if(http)return 'http_'+http[1];
 if(/Incomplete (?:uk|en) localization/.test(message))return 'incomplete_localization';
 if(/Known poor|editor review|manual review/i.test(message))return 'editorial_quality';
 if(/lost numerical|numerical facts|missing numeric|number.*(?:lost|changed)|numerical|protected|placeholder/i.test(message))return 'fact_integrity';
 if(/Invalid publisher headline size/.test(message))return 'invalid_source';
 if(/did not return text|Invalid machine translation|HTML/i.test(message))return 'invalid_provider_output';
 if(error instanceof Error&&['TimeoutError','AbortError'].includes(error.name))return 'timeout';
 return 'provider_or_validation_error';
}
export async function generateNewsMicrocopy(items:Draft[],fetcher:TranslationFetch=fetch,scopeOverride?:ReturnType<typeof newsTranslationScope>,onHeadlineFailure?:(locale:'uk'|'en',kind:string)=>void):Promise<Output[]>{
 if(process.env.NEWS_TRANSLATION_ENABLED==='0'||!items.length)return [];
 const outputs:Output[]=[];
 const scope=scopeOverride??newsTranslationScope();
 for(const article of items){
  const title=cleanDescription(article.title).slice(0,240);
  if(!title)continue;
  let headlineNmt=false;
  if(scope==='headlines'){
   let titleUk=isLocalizedNewsTitle(article.titleUk,'uk')?article.titleUk!.trim():'';
   let titleEn=isLocalizedNewsTitle(article.titleEn,'en')?article.titleEn!.trim():'';
   const canReuseEnglish=canReuseEnglishSource(title,article.language);
   // One failed locale must not prevent saving a valid translation in the other.
   if(!titleUk)try{titleUk=await translateLocalizedHeadline(title,'uk',fetcher);headlineNmt=true;}
   catch(error){const kind=headlineFailureClass(error);onHeadlineFailure?.('uk',kind);console.warn('[news-nmt] headline pending',article.id,'uk',kind);}
   if(!titleEn&&!canReuseEnglish)try{titleEn=await translateLocalizedHeadline(title,'en',fetcher);headlineNmt=true;}
   catch(error){const kind=headlineFailureClass(error);onHeadlineFailure?.('en',kind);console.warn('[news-nmt] headline pending',article.id,'en',kind);}
   if(titleUk||titleEn||canReuseEnglish)outputs.push({...headlineNmt?{headlineNmt:true as const}:{},id:article.id,titleUk,titleEn,summaryUk:article.summaryUk?.trim()||'',summaryEn:''});
   continue;
  }
  // Backward compatibility with self-hosted English-to-Ukrainian NMT.
  // Production multilingual/full rollout is Azure-only and uses the branch below.
  if(selectedNewsTranslationProvider()!=='azure'){
   const uk=isUkrainian(article.language);
   if(!uk&&!isEnglish(article.language))continue;
   let titleUk=article.titleUk?.trim()||'';
   try{
    if(!titleUk){if(uk)titleUk=title;else{titleUk=await translateNewsText(title,fetcher);headlineNmt=true;}}
    const src=extractSourceTeaser(article);
    const summaryUk=article.summaryUk?.trim()||(src?(uk?src:await translateNewsText(src,fetcher)):'');
    outputs.push({...headlineNmt?{headlineNmt:true as const}:{},id:article.id,titleUk,summaryUk,summaryEn:!uk&&src?src:''});
   }catch(error){
    console.warn('[news-nmt] legacy local NMT unavailable',article.id,String(error));
    if(titleUk)outputs.push({...headlineNmt?{headlineNmt:true as const}:{},id:article.id,titleUk,summaryUk:'',summaryEn:''});
   }
   continue;
  }
  // FULL mode: never use EN-only legacy translation for Hindi/mixed RSS.
  // Translate validated publisher-supplied bounded excerpt, not article body.
  const sourceExcerpt=excerptSource(article);
  let titleUk=isLocalizedNewsTitle(article.titleUk,'uk')?article.titleUk!.trim():'';
  let titleEn=isLocalizedNewsTitle(article.titleEn,'en')?article.titleEn!.trim():'';
  let summaryUk=validNewsTeaser(article.summaryUk,'uk')?article.summaryUk!.trim():'';
  let summaryEn=validNewsTeaser(article.summaryEn,'en')?article.summaryEn!.trim():'';
  const sourceEnglish=canReuseEnglishSource(title,article.language);
  const sourceUkrainian=isUkrainian(article.language)&&isLocalizedNewsTitle(title,'uk');
  // Each locale is independent: preserve valid UK even if EN fails, and vice versa.
  if(!titleUk){
   if(sourceUkrainian)titleUk=title;
   else try{titleUk=await translateLocalizedHeadline(title,'uk',fetcher);headlineNmt=true;}
   catch(error){const kind=headlineFailureClass(error);onHeadlineFailure?.('uk',kind);console.warn('[news-nmt] headline pending',article.id,'uk',kind);}
  }
  if(!titleEn&&!sourceEnglish){
   try{titleEn=await translateLocalizedHeadline(title,'en',fetcher);headlineNmt=true;}
   catch(error){const kind=headlineFailureClass(error);onHeadlineFailure?.('en',kind);console.warn('[news-nmt] headline pending',article.id,'en',kind);}
  }
  if(sourceExcerpt){
   if(!summaryUk){
    summaryUk=sourceTeaserForLocale(sourceExcerpt,article.language,'uk')||'';
    if(!summaryUk)try{summaryUk=await translateLocalizedTeaser(sourceExcerpt,'uk',fetcher);}
    catch(error){console.warn('[news-nmt] UK excerpt pending',article.id,String(error));}
   }
   if(!summaryEn){
    summaryEn=sourceTeaserForLocale(sourceExcerpt,article.language,'en')||'';
    if(!summaryEn)try{summaryEn=await translateLocalizedTeaser(sourceExcerpt,'en',fetcher);}
    catch(error){console.warn('[news-nmt] EN excerpt pending',article.id,String(error));}
   }
  }
  outputs.push({...headlineNmt?{headlineNmt:true as const}:{},id:article.id,titleUk,titleEn,summaryUk,summaryEn});
 }
 return outputs;
}
/** A DB lease prevents the 5-minute scheduler and manual archive repair from
 * translating the same article simultaneously and double-reserving Azure cost.
 * Tests can inject PrismaService-shaped fakes without a lease table.
 */
export async function enrichPendingNews(prisma:PrismaService,fetcher:TranslationFetch=fetch){
 const db=prisma.newsIngestionLease;
 if(!db)return enrichPendingNewsUnlocked(prisma,fetcher);
 const id='news-translation',token=randomUUID(),now=new Date();
 await db.upsert({where:{id},create:{id,token:'unclaimed',expiresAt:new Date(0)},update:{}});
 const claimed=await db.updateMany({where:{id,expiresAt:{lte:now}},
  data:{token,expiresAt:new Date(now.getTime()+25*60*1000)}});
 if(!claimed.count)return {processed:0,reason:'translation_lease_held'};
 try{return await enrichPendingNewsUnlocked(prisma,fetcher);}
 finally{await db.updateMany({where:{id,token},data:{token:'unclaimed',expiresAt:new Date(0)}});}
}
/** Rotate the first category each UTC five-minute slot. A sparse topic can
 * draw from older existing eligible publisher records; never invent or duplicate
 * a story, reset quarantines, or change the original publication date.
 * Bounded cursor scan avoids the global newest-1000 starvation problem. */
export async function balancedNewsQueue<T extends {id:string;topic:string}>(limit:number,now:Date,
 page:(topic:string,cursor?:string)=>Promise<T[]>,eligible:(row:T)=>boolean):Promise<T[]>{
 if(!Number.isSafeInteger(limit)||limit<1||limit>12||!Number.isFinite(now.getTime()))throw Error('Invalid balanced news queue input');
 const offset=Math.floor(now.getTime()/300000)%TOPICS.length;
 const topics=[...TOPICS.slice(offset),...TOPICS.slice(0,offset)];
 const buckets:T[][]=[];
 const seen=new Set<string>();
 for(const topic of topics){
  const bucket:T[]=[];let cursor:string|undefined;
  // At most 2,000 scanned rows per topic and 12 selected, no unbounded DB loop.
  for(let n=0;n<10&&bucket.length<limit;n++){
   const batch=await page(topic,cursor);
   if(!batch.length)break;
   for(const row of batch){
    if(row.topic!==topic||seen.has(row.id)||!eligible(row))continue;
    seen.add(row.id);bucket.push(row);
    if(bucket.length>=limit)break;
   }
   const last=batch.at(-1)!.id;
   if(batch.length<200||last===cursor)break;
   cursor=last;
  }
  buckets.push(bucket);
 }
 const out:T[]=[];
 for(let rank=0;rank<limit&&out.length<limit;rank++)
  for(const bucket of buckets){
   if(bucket[rank])out.push(bucket[rank]);
   if(out.length===limit)break;
  }
 return out;
}

async function enrichPendingNewsUnlocked(prisma:PrismaService,fetcher:TranslationFetch=fetch){
 if(process.env.NEWS_TRANSLATION_ENABLED==='0')return {processed:0,reason:'translation_disabled'};
 // No machine translations are persisted until the selected EN->UK engine
 // passes REAL examples and the site owner explicitly accepts the quality.
 if(!newsScopeApproved())return {processed:0,reason:'translation_quality_not_approved',scope:newsTranslationScope()};
 // An offline or not-yet-installed EN→UK model must not consume the retry
 // budget for the whole archive. Nothing is written until readiness is proven.
 try{
  const ready=await checkNewsTranslator(fetcher);
  if(!ready.available)return {processed:0,reason:'local_en_uk_model_missing'};
 }catch(error){
  return {processed:0,reason:'local_translator_unavailable',
   detail:error instanceof Error?error.message:String(error)};
 }
 const raw=Number(process.env.NEWS_TRANSLATION_BATCH_LIMIT);
 const limit=Math.min(12,Math.max(1,Number.isFinite(raw)&&raw>0?Math.floor(raw):6));
 const now=new Date();
 const configuredScope=newsTranslationScope();
 let scope=configuredScope;
 const where={status:'PUBLISHED',
   AND:[
    {OR:[{editorialNextAttemptAt:null},{editorialNextAttemptAt:{lte:now}}]},
    {editorialAttempts:{lt:MAX_NEWS_TRANSLATION_ATTEMPTS}},
    scope==='headlines'?{}:
     {OR:[{titleUk:null},{titleUk:''},{titleEn:null},{titleEn:''},{summaryUk:null},{summaryUk:''},{summaryEn:null},{summaryEn:''}]}
   ]};
 const select={id:true,title:true,titleUk:true,titleEn:true,feedDescription:true,summary:true,summaryUk:true,summaryEn:true,summaryKind:true,
   language:true,editorialAttempts:true,topic:true,publishedAt:true,publishedAccuracy:true,discoveredAt:true,tags:true,source:true,url:true,
    editorialRuleset:true,editorialSourceKey:true,editorialKind:true,editorialValidUntilDay:true} as const;
 const localLegacy=scope==='full'&&selectedNewsTranslationProvider()!=='azure';
 const needsWork=(x:Draft&PublishedVerdict)=>translationVerdictEligible(x,+now)&&(scope==='headlines'?headlineNeedsWork(x):
  localLegacy?(!x.titleUk?.trim()||(!x.summaryUk?.trim()&&hasEditorialEvidence(x))):
  (headlineNeedsWork(x)||teaserNeedsWork(x)));
 // Explicit opt-in for the balanced Azure rollout. No change to other providers.
 const scd=smartDiscoveryEnabled();
 const balanced=(scd||process.env.NEWS_TRANSLATION_TOPIC_BALANCE==='1')&&selectedNewsTranslationProvider()==='azure';
 const candidates=balanced?[]:await prisma.newsArticle.findMany({
  where,orderBy:[{discoveredAt:'desc'},{id:'desc'}],take:scope==='headlines'?10000:1000,select});
 type QueueRow=Draft&PublishedVerdict&{topic:string;editorialAttempts:number;publishedAt:Date;publishedAccuracy?:string;discoveredAt?:Date;tags?:string[];source?:string;url?:string};
 let rows:QueueRow[]=balanced?await balancedNewsQueue<QueueRow>(limit,now,async(topic,cursor)=>{
  return prisma.newsArticle.findMany({
   where:{...where,topic},select,orderBy:[{publishedAt:'desc'},{id:'desc'}],take:200,
   ...(cursor?{cursor:{id:cursor},skip:1}:{})
  });
 },row=>needsWork(row)&&(Boolean(row.editorialRuleset)||!row.publishedAt||now.getTime()-row.publishedAt.getTime()<=7*86400000||
  !/\b(?:today|tomorrow|yesterday|this week|next week|daily horoscope|weekly horoscope|rashifal)\b|гороскоп на сьогодні|гороскоп на завтра|आज का राशिफल|कल का राशिफल/iu.test(row.title))):candidates.filter(needsWork).slice(0,limit);
 if(scd&&balanced){
  const since=new Date(now.getTime()-24*3600000),seen=new Set<string>();
  const eligible=(row:QueueRow)=>needsWork(row)&&(Boolean(row.editorialRuleset)||!timeSensitiveTitle(row.title)||scdEligibleDate({
   title:row.title,publishedAt:row.publishedAt,publishedAccuracy:row.publishedAccuracy==='published'?'published':'observed',
   url:row.url||'',source:row.source||'',language:row.language
  },now.getTime()));
  const first=await balancedNewsQueue<QueueRow>(limit,now,async(topic,cursor)=>prisma.newsArticle.findMany({
   where:{AND:[where,{topic,publishedAt:{gte:since,lte:now},publishedAccuracy:'published'}]},select,
   orderBy:[{publishedAt:'desc'},{id:'desc'}],take:200,...(cursor?{cursor:{id:cursor},skip:1}:{})
  }),row=>row.publishedAt>=since&&row.publishedAt<=now&&row.publishedAccuracy==='published'&&eligible(row));
  first.forEach(row=>seen.add(row.id));
  const second=first.length===limit?[]:await balancedNewsQueue<QueueRow>(limit-first.length,now,async(topic,cursor)=>prisma.newsArticle.findMany({
   where:{AND:[where,{topic,tags:{has:SCD_EVERGREEN_TAG}}]},select,
   orderBy:[{discoveredAt:'desc'},{id:'desc'}],take:200,...(cursor?{cursor:{id:cursor},skip:1}:{})
  }),row=>Boolean(row.tags?.includes(SCD_EVERGREEN_TAG))&&!seen.has(row.id)&&eligible(row));
  second.forEach(row=>seen.add(row.id));
  rows=[...first,...second,...rows.filter(row=>!seen.has(row.id)&&eligible(row))].slice(0,limit);
 }
 // SCD22: fill all topics with bilingual headlines before spending quota on optional excerpts.
 if(scd&&balanced&&scope==='full'){
  const headlineSince=new Date(now.getTime()-7*86400000);
  const headlineWhere={AND:[where,{OR:[{titleUk:null},{titleUk:''},{titleEn:null},{titleEn:''}]}]};
  const headlineEligible=(row:QueueRow)=>headlineNeedsWork(row)&&translationVerdictEligible(row,+now)&&(Boolean(row.editorialRuleset)||!timeSensitiveTitle(row.title)||scdEligibleDate({
   title:row.title,publishedAt:row.publishedAt,publishedAccuracy:row.publishedAccuracy==='published'?'published':'observed',
   url:row.url||'',source:row.source||'',language:row.language,curatedSource:true,hint:TOPICS.find(t=>t===row.topic)
  },now.getTime()));
  const freshHeadlines=await balancedNewsQueue<QueueRow>(limit,now,async(topic,cursor)=>prisma.newsArticle.findMany({
   where:{AND:[headlineWhere,{topic,publishedAt:{gte:headlineSince,lte:now},publishedAccuracy:'published'}]},select,
   orderBy:[{publishedAt:'desc'},{id:'desc'}],take:200,...(cursor?{cursor:{id:cursor},skip:1}:{})
  }),row=>row.publishedAt>=headlineSince&&row.publishedAt<=now&&row.publishedAccuracy==='published'&&headlineEligible(row));
  const freshIds=new Set(freshHeadlines.map(row=>row.id));
  const remaining=freshHeadlines.length===limit?[]:await balancedNewsQueue<QueueRow>(limit-freshHeadlines.length,now,async(topic,cursor)=>prisma.newsArticle.findMany({
   where:{AND:[where,{topic},{OR:[{titleUk:null},{titleUk:''},{titleEn:null},{titleEn:''}]}]},select,
   orderBy:[{discoveredAt:'desc'},{id:'desc'}],take:200,...(cursor?{cursor:{id:cursor},skip:1}:{})
  }),row=>!freshIds.has(row.id)&&headlineEligible(row));
  const headlines=[...freshHeadlines,...remaining];
  if(headlines.length){rows=headlines;scope='headlines';}
 }
 if(!rows.length)return {processed:0,
  reason:scope==='headlines'?'queue_empty_headlines':'queue_empty_no_grounded_work',
  noEvidenceSkipped:scope==='full'?candidates.filter(x=>!x.summaryUk?.trim()&&!hasEditorialEvidence(x)).length:0};
 // Reserve the *entire* scheduled Azure batch up front, before any paid
 // network call. This avoids partial batches after a quota stop and keeps
 // the cap consistent across concurrent API workers / process restarts.
 if(selectedNewsTranslationProvider()==='azure'){
  const estimate=(batch:typeof rows)=>batch.reduce((sum,row)=>{
   const title=cleanDescription(row.title).slice(0,240);
   if(scope==='headlines')
    return sum+(!isLocalizedNewsTitle(row.titleUk,'uk')?headlineNmtBudgetCharacters(title,'uk'):0)
     +(!isLocalizedNewsTitle(row.titleEn,'en')&&!canReuseEnglishSource(title,row.language)?
       headlineNmtBudgetCharacters(title,'en'):0);
   const source=excerptSource(row);
   return sum+(!isLocalizedNewsTitle(row.titleUk,'uk')&&
    !(isUkrainian(row.language)&&isLocalizedNewsTitle(title,'uk'))?
    headlineNmtBudgetCharacters(title,'uk'):0)
    +(!isLocalizedNewsTitle(row.titleEn,'en')&&!canReuseEnglishSource(title,row.language)?
      headlineNmtBudgetCharacters(title,'en'):0)
    +(source&&!teaserLocaleReady(row,'uk')?teaserNmtCharacterCost(source,'uk'):0)
    +(source&&!teaserLocaleReady(row,'en')?teaserNmtCharacterCost(source,'en'):0);
  },0);
  try{
   for(;;){
    try{await reserveAzureNewsCharacters(prisma,estimate(rows),now);break;}
    catch(error){
     // Atomic failed reservations spend nothing. Try a smaller balanced prefix
     // so the last available capacity is not wasted on an oversized batch.
     if(!balanced||rows.length<=1||!(error instanceof NewsTranslationBudgetExceeded))throw error;
     rows=rows.slice(0,Math.max(1,Math.floor(rows.length/2)));
    }
   }
  }
  catch(error){
   if(error instanceof NewsTranslationPaceExceeded)
    return {processed:0,reason:'azure_budget_paced_until_later_utc',
     month:error.period,monthlyLimit:error.limit,availableCeiling:error.availableCeiling};
   if(error instanceof NewsTranslationBudgetExceeded)
    return {processed:0,reason:'azure_monthly_budget_exhausted',
     month:error.period,monthlyLimit:error.limit};
   throw error;
  }
 }
 const headlineFailures:Record<string,number>={};
 const translated=await generateNewsMicrocopy(rows,fetcher,scope,(locale,kind)=>{const key=locale+':'+kind;headlineFailures[key]=(headlineFailures[key]??0)+1;});
 let processed=0,failed=0;
 for(const original of rows){
  const output=translated.find(x=>x.id===original.id);
  const existingTitle=isLocalizedNewsTitle(original.titleUk,'uk');
  const existingEnglish=isLocalizedNewsTitle(original.titleEn,'en')||canReuseEnglishSource(original.title,original.language);
  const facts=Boolean(excerptSource(original));
  const existingTeaserUk=validNewsTeaser(original.summaryUk,'uk');
  const existingTeaserEn=validNewsTeaser(original.summaryEn,'en');
  const titleReady=existingTitle||(localLegacy?Boolean(output?.titleUk?.trim()):isLocalizedNewsTitle(output?.titleUk,'uk'));
  const englishReady=localLegacy||existingEnglish||isLocalizedNewsTitle(output?.titleEn,'en');
  const teaserReady=localLegacy?(!facts||Boolean(original.summaryUk?.trim())||Boolean(output?.summaryUk)):
   scope==='headlines'||!facts||
   ((existingTeaserUk||validNewsTeaser(output?.summaryUk,'uk')||
      Boolean(sourceTeaserForLocale(excerptSource(original),original.language,'uk'))) &&
    (existingTeaserEn||validNewsTeaser(output?.summaryEn,'en')||
      Boolean(sourceTeaserForLocale(excerptSource(original),original.language,'en'))));
  const success=titleReady&&englishReady&&teaserReady;
  const nextAttempts=original.editorialAttempts+1;
  const update={
   ...(output?.headlineNmt&&((!existingTitle&&titleReady)||(!existingEnglish&&isLocalizedNewsTitle(output.titleEn,'en')))?{tags:{push:'scd:headline-nmt-v1:'+now.toISOString()}}:{}),
   editorialAttempts:success&&configuredScope==='full'&&scope==='headlines'?0:nextAttempts,editorialAttemptedAt:now,
   editorialNextAttemptAt:success?null:new Date(now.getTime()+
    (nextAttempts>=3?24:3)*3600000),
   ...(!existingTitle&&(localLegacy?Boolean(output?.titleUk?.trim()):isLocalizedNewsTitle(output?.titleUk,'uk'))?{titleUk:output!.titleUk}:{}),
   ...(!existingEnglish&&isLocalizedNewsTitle(output?.titleEn,'en')?
    {titleEn:output!.titleEn}:{}),
   ...(localLegacy&&facts&&!original.summaryUk?.trim()&&output?.summaryUk?
    {summaryUk:output.summaryUk,summaryKind:'machine_translated_excerpt'}:{}),
   ...(localLegacy&&!facts&&success?{summaryKind:'no_context'}:{}),
   ...(scope==='full'&&!localLegacy&&facts&&!existingTeaserUk&&validNewsTeaser(output?.summaryUk,'uk')?
    {summaryUk:output!.summaryUk}:{}),
   ...(scope==='full'&&!localLegacy&&facts&&!existingTeaserEn&&validNewsTeaser(output?.summaryEn,'en')?
    {summaryEn:output!.summaryEn}:{}),
   // Retain 'source_excerpt' kind if the only legal source evidence is summary.
   ...(scope==='full'&&!localLegacy&&facts&&original.feedDescription&&
      (validNewsTeaser(output?.summaryUk,'uk')||validNewsTeaser(output?.summaryEn,'en'))?
    {summaryKind:'machine_translated_excerpt'}:{})
  };
  await prisma.newsArticle.updateMany({where:{id:original.id,status:'PUBLISHED'},data:update});
  if(success)processed++;else failed++;
 }
 return {processed,attempted:rows.length,failed,scope,...(Object.keys(headlineFailures).length?{headlineFailures}:{}),
  engine:selectedNewsTranslationProvider()==='azure'?'azure_nmt_only':NEWS_TRANSLATION_MODE};
}
