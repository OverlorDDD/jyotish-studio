import {Inject,Injectable,OnModuleDestroy,OnModuleInit} from '@nestjs/common';
import {newsIngestionEnabled} from './news-operational.ts';
import {createHash,randomUUID} from 'node:crypto';
import {PrismaService} from './prisma.ts';
import {classifyWithReason,parseXml,publisherDomain,publisherThumbUrl,SCD_EVERGREEN_TAG,SCD_TOPIC_EVIDENCE_TAG,TOPICS,type Candidate,type Topic} from './news-domain.ts';
import {selectedNewsSources,isBalancedFeed,headlineOnlyNewsSource,smartDiscoveryEnabled,isScd21Feed} from './news-sources.ts';
import {enrichPendingNews} from './news-editorial.ts';
import {buildDiscoveryPlan,discoverySnapshot} from './news-smart-discovery.ts';
import {buildAdaptiveDiscoveryPlan,scd21AdaptiveEnabled,balancedArchiveDailyLimit,SCD22_ARCHIVE_PER_TOPIC_PER_CYCLE} from './news-adaptive-discovery.ts';
import {publicCoverageSnapshot} from './news-public-coverage.ts';
import {archivesAllowed} from './news/supply-policy.ts';
import {createConditionalFeedReader} from './news-safe-feed.mjs';
import {parseNewsSitemap} from './news-sitemap-discovery.ts';
import {classifyMetadataOnly} from './news-source-qualification.ts';
import {cachedNewsCategoryDemand} from './admin-growth-performance.ts';
import {fetchArticleMetadata,metadataHosts} from './news-metadata.ts';
import {sourceRetryDeadline,gdeltCircuitFailure,sourceRetryStateFromHistory} from './news-source-health.ts';
import {publishAstronomicalNews} from './news-astronomy.ts';
import {continuousNewsEnabled,recordSourceCandidates,recordCandidateDecision,recordSourceState,observeDailyNews} from './news-continuous.ts';
import {refreshReferences,runtimeReferenceSources} from './news-reference.ts';
import {publishRubrics} from './news-rubrics.ts';
import {enrichOpenNewsPhotos} from './news-open-media.ts';
import {news5rShadowEnabled,acceptedSourceKeys} from './news/selection.ts';
import {captureShadowBatch} from './news/shadow-store.ts';
import {activatedSources,promoteEditorialPool} from './news/publication.ts';
/** Local development with an existing .env and no NEWS_* flag must not
 * silently stop news. CI/test and production remain explicitly opted in.
 */
export {newsIngestionEnabled} from './news-operational.ts';
const PERIOD_MS=15*60*1000,LEASE_MS=12*60*1000;
type FeedItems=Candidate[]&{parseReasons?:Record<string,number>};
function parseRssEvidence(xml:string,source:string):FeedItems{
 const parseReasons:Record<string,number>={};
 const items=parseXml(xml,source,parseReasons);
 if(parseReasons.feed_unsafe_xml||parseReasons.feed_invalid_envelope||parseReasons.feed_body_too_large)throw Error('Invalid or unsafe feed XML');
 return Object.assign(items,{parseReasons});
}
type Job={metadataOnly?:boolean;feedUrl?:string;key:string;run:()=>Promise<FeedItems>;hint:Topic;allowSnippet:boolean;isGdelt:boolean;archiveOnly?:boolean;baseKey?:string};
const sleep=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
const bareHost=(h:string)=>h.toLowerCase().replace(/^www\./,'');
/** Feeds move (/feed/ → /rss.xml, www ↔ apex). Follow at most 3 HTTPS
 * redirects that stay on the same site; anything else is still refused. */
async function read(url:string,accept:string,timeoutMs=9000){
 let target=url,r:Response|null=null;
 for(let hop=0;hop<4;hop++){
  r=await fetch(target,{redirect:'manual',signal:AbortSignal.timeout(timeoutMs),
   headers:{Accept:accept,'User-Agent':'Mozilla/5.0 (compatible; GalaxioraNews/1.2; +https://galaxiora.com/en/methodology)'}});
  if(r.status<300||r.status>=400)break;
  const next=r.headers.get('location');
  if(!next||hop===3)throw Error('HTTP '+r.status+' redirect');
  const to=new URL(next,target),from=new URL(target);
  if(to.protocol!=='https:'||bareHost(to.hostname)!==bareHost(from.hostname))throw Error('Cross-site redirect refused');
  target=to.toString();
 }
 if(!r||!r.ok){const e=Error('HTTP '+(r?.status??0));Object.assign(e,{retryAfter:r?.headers.get('retry-after')??undefined});throw e;}
 if(Number(r.headers.get('content-length')||0)>1500000)throw Error('Feed too large');
 const type=r.headers.get('content-type')||'';
 if(!/xml|rss|atom|json|text|octet-stream/i.test(type))throw Error('Unexpected content type');
 const reader=r.body?.getReader();if(!reader)throw Error('Missing feed body');
 const chunks:Uint8Array[]=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1500000)throw Error('Feed too large');chunks.push(value);}}
 finally{await reader.cancel().catch(()=>{});}
 return new TextDecoder().decode(Buffer.concat(chunks));
}
function gdelt(raw:unknown):Candidate[]{
 const list=(raw as {articles?:unknown})?.articles;
 if(!Array.isArray(list))return [];
 return list.slice(0,150).flatMap(v=>{
  if(!v||typeof v!=='object')return [];
  const x=v as Record<string,unknown>;
  if(typeof x.url!=='string'||typeof x.title!=='string'||typeof x.seendate!=='string')return [];
  const when=new Date(x.seendate.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/,'$1-$2-$3T$4:$5:$6Z'));
  // GDELT seendate is detection time rather than confirmed original publication time.
  return Number.isFinite(when.getTime())?[{url:x.url,title:x.title,publishedAt:when,
   publishedAccuracy:'observed' as const,source:typeof x.domain==='string'?x.domain:'GDELT indexed',
   language:typeof x.language==='string'?x.language:'unknown',
   imageUrl:typeof x.socialimage==='string'?x.socialimage:undefined,imageCredit:typeof x.domain==='string'?x.domain:'Publisher'}]:[];
 });
}
@Injectable()
export class NewsIngestionService implements OnModuleInit,OnModuleDestroy{
 private timer?:ReturnType<typeof setInterval>;
 private editorialTimer?:ReturnType<typeof setInterval>;
 private maintenanceTimer?:ReturnType<typeof setInterval>;
 private referenceTimer?:ReturnType<typeof setInterval>;
 private watchdogTimer?:ReturnType<typeof setInterval>;
 private referenceInitial?:ReturnType<typeof setTimeout>;
 private watchdogInitial?:ReturnType<typeof setTimeout>;
 private maintenanceRunning=false;
 private initialTimer?:ReturnType<typeof setTimeout>;
 private editorialInitialTimer?:ReturnType<typeof setTimeout>;
 private running=false;
 private nextAstronomyAt=0;
 private sourceRetryUntil=new Map<string,number>();
 private sourceFailures=new Map<string,number>();
 private gdeltRetryUntil=0;
 private readonly readQualifiedFeed=createConditionalFeedReader();
 private schedulerStartedAt:string|null=null;
 private nextScanAt:string|null=null;
 private lastAttemptAt:string|null=null;
 private lastFinishedAt:string|null=null;
 private lastAttemptError:string|null=null;
 private lastSkipReason:string|null=null;
 private lastEditorialOutcome:string|null=null;
 runtimeStatus(){
  return {enabled:newsIngestionEnabled(),schedulerStartedAt:this.schedulerStartedAt,
   nextScanAt:this.nextScanAt,scanInProgress:this.running,lastAttemptAt:this.lastAttemptAt,
   lastFinishedAt:this.lastFinishedAt,lastAttemptError:this.lastAttemptError,
   lastSkipReason:this.lastSkipReason,editorial:this.lastEditorialOutcome};
 }
 requestManualRefresh(backfill:boolean){
  if(this.running)return {requested:false,completed:false,reason:'local_cycle_running'};
  void this.refresh({backfill}).catch(e=>console.warn('[news] manual scan',String(e)));
  return {requested:true,completed:false,reason:'scan_started'};
 }
 constructor(@Inject(PrismaService)private readonly prisma:PrismaService){}
 private async restoreSourceRetryHistory(){
  const history=await this.prisma.newsSourceScan.findMany({
   orderBy:{createdAt:'desc'},take:250,
   select:{sourceKey:true,status:true,failure:true,createdAt:true}
  });
  const state=sourceRetryStateFromHistory(history);
  this.sourceRetryUntil=state.retryUntil;
  this.gdeltRetryUntil=state.gdeltRetryUntil;
  if(state.retryUntil.size)console.log('[news] restored',state.retryUntil.size,'source backoffs');
 }
 async onModuleInit(){
  if(!newsIngestionEnabled()){
   console.warn('[news] automatic ingestion OFF by NEWS_INGESTION_ENABLED=0, CI or test mode');
   return;
  }
  await this.restoreSourceRetryHistory().catch(error=>
   console.warn('[news] source-backoff restore unavailable',String(error).slice(0,150)));
  this.schedulerStartedAt=new Date().toISOString();
  this.nextScanAt=new Date(Date.now()+15000).toISOString();
  console.log('[news] automatic ingestion active; interval 15 minutes');
  this.timer=setInterval(()=>{
   this.nextScanAt=new Date(Date.now()+PERIOD_MS).toISOString();
   void this.refresh().catch(e=>console.warn('[news] scheduled scan',String(e)));
  },PERIOD_MS);
  this.timer.unref?.();
  this.editorialTimer=setInterval(()=>{void this.runEditorial();},5*60*1000);
  this.editorialTimer.unref?.();
  this.initialTimer=setTimeout(()=>{void this.refresh().catch(e=>console.warn('[news] initial scan',String(e)));},15000);
  this.initialTimer.unref?.();
  this.editorialInitialTimer=setTimeout(()=>void this.runEditorial(),25000);
  this.editorialInitialTimer.unref?.();
  if(continuousNewsEnabled()){
   this.maintenanceTimer=setInterval(()=>void this.runMaintenance(),30*60*1000);this.maintenanceTimer.unref?.();
   const references=()=>void refreshReferences(this.prisma).catch(e=>console.warn('[news] references',String(e).slice(0,160)));
   const watchdog=()=>void observeDailyNews(this.prisma,new Date(),runtimeReferenceSources()).catch(e=>console.warn('[news] watchdog',String(e).slice(0,160)));
   this.referenceTimer=setInterval(references,PERIOD_MS);this.referenceTimer.unref?.();
   this.watchdogTimer=setInterval(watchdog,30*60*1000);this.watchdogTimer.unref?.();
   this.referenceInitial=setTimeout(references,35000);this.referenceInitial.unref?.();
   this.watchdogInitial=setTimeout(watchdog,60000);this.watchdogInitial.unref?.();
  }
 }
 onModuleDestroy(){if(this.timer)clearInterval(this.timer);if(this.editorialTimer)clearInterval(this.editorialTimer);if(this.maintenanceTimer)clearInterval(this.maintenanceTimer);if(this.referenceTimer)clearInterval(this.referenceTimer);if(this.watchdogTimer)clearInterval(this.watchdogTimer);if(this.referenceInitial)clearTimeout(this.referenceInitial);if(this.watchdogInitial)clearTimeout(this.watchdogInitial);if(this.initialTimer)clearTimeout(this.initialTimer);if(this.editorialInitialTimer)clearTimeout(this.editorialInitialTimer);}
 private async jobs(backfill:boolean,visible?:Awaited<ReturnType<typeof publicCoverageSnapshot>>,supply?:Awaited<ReturnType<typeof discoverySnapshot>>):Promise<Job[]>{
  const selected=selectedNewsSources();
  const scd=smartDiscoveryEnabled();
  if(scd){
   const now=new Date();
   const [snapshot,history,archiveRows]=await Promise.all([
    supply??discoverySnapshot(this.prisma,now),
    this.prisma.newsSourceScan.findMany({where:{createdAt:{gte:new Date(now.getTime()-24*3600000)}},orderBy:{createdAt:'desc'},take:1800,select:{sourceKey:true,createdAt:true,status:true,accepted:true,candidates:true,duplicates:true,failure:true}}),
    this.prisma.newsSourceScan.groupBy({by:['sourceKey'],where:{sourceKey:{startsWith:'scd-archive:'},createdAt:{gte:new Date(now.getTime()-7*86400000)}},_max:{createdAt:true}})
   ]);
   const archived=new Map(archiveRows.map(x=>[x.sourceKey,x._max.createdAt?.getTime()??0]));
   const restored=sourceRetryStateFromHistory(history,now.getTime());
   for(const [key,until] of restored.retryUntil)this.sourceRetryUntil.set(key,Math.max(until,this.sourceRetryUntil.get(key)||0));
   this.gdeltRetryUntil=Math.max(this.gdeltRetryUntil,restored.gdeltRetryUntil);
   const fresh7d=new Map(snapshot.sourcePerformance.map(s=>[s.key,s.fresh7d]));
   const observedKeys=new Set<string>();
   if(continuousNewsEnabled()){
    // Raw dated entries include catalog pages and rejected items. They are
    // diagnostic supply evidence, not a reason to poll a noisy source faster.
    const persisted=await this.prisma.newsSourceState.findMany({where:{key:{in:[...selected.rss.map(s=>s.key),...selected.gdelt.map(([key])=>'gdelt-'+key)]}}});
    for(const state of persisted){
     observedKeys.add(state.key);
     if(state.lastStatus==='error')this.sourceFailures.set(state.key,Math.max(this.sourceFailures.get(state.key)||0,state.failureStreak));
     else this.sourceFailures.delete(state.key);
     if(state.retryUntil&&+state.retryUntil>+now){this.sourceRetryUntil.set(state.key,Math.max(+state.retryUntil,this.sourceRetryUntil.get(state.key)||0));if(state.key.startsWith('gdelt-'))this.gdeltRetryUntil=Math.max(this.gdeltRetryUntil,+state.retryUntil);}
     history.push({sourceKey:state.key,createdAt:state.lastAttemptAt,status:state.lastStatus,accepted:state.acceptedCount,candidates:state.rawCount,duplicates:0,failure:state.lastError});
    }
   }
   const accepted7d=new Map(snapshot.sourcePerformance.map(s=>[s.key,s.acceptedIn7d]));
   const shadowArchiveCounts=new Map<string,number>();
   if(visible&&continuousNewsEnabled()&&activatedSources().length>0){
    try{for(const topic of TOPICS){
     const rows=await this.prisma.newsCandidateEvidence.findMany({where:{topicHint:topic,archiveOnly:true,metadataHash:{not:null},lastSeenAt:{gte:new Date(+now-7*86400000)}},select:{urlHash:true},distinct:['urlHash'],take:60});
     shadowArchiveCounts.set(topic,rows.length);
    }}catch(error){shadowArchiveCounts.clear();console.warn('[news5r] archive pool unavailable; legacy discovery retained',String(error).slice(0,180));}
   }
   const adaptiveCoverage=snapshot.coverage.map(c=>({...c,deficit:visible?.categories[c.topic]?.freshDeficit??c.deficit,
    archiveDeficit:visible?(shadowArchiveCounts.has(c.topic)?Math.max(0,60-(shadowArchiveCounts.get(c.topic)??0)):Math.max(0,balancedArchiveDailyLimit(c.target,visible.categories[c.topic]?.freshBoth??c.fresh24h,c.new24h,c.evergreen24h)-c.evergreen24h)):0}));
   const plan=scd21AdaptiveEnabled()?buildAdaptiveDiscoveryPlan(selected,adaptiveCoverage,history,archived,this.sourceRetryUntil,this.gdeltRetryUntil,now,fresh7d,accepted7d,cachedNewsCategoryDemand(now.getTime()),continuousNewsEnabled()?{observedKeys,coverageVerified:Boolean(visible)}:undefined):
    buildDiscoveryPlan(selected,snapshot.coverage,history,archived,this.sourceRetryUntil,this.gdeltRetryUntil,now,snapshot.quota.available,fresh7d);
   console.log('[news-scd] '+JSON.stringify({new24h:snapshot.new24h,nonempty:snapshot.nonemptyCategories,available:snapshot.quota.available,target:snapshot.coverage[0]?.target,fresh24h:snapshot.fresh24h,freshTodayKyiv:snapshot.freshTodayKyiv,evergreen24h:snapshot.evergreen24h,plan:plan.map(p=>p.key)}));
   return plan.map(p=>p.source?{metadataOnly:isScd21Feed(p.source.key),feedUrl:p.source.url,key:p.key,hint:p.topic,allowSnippet:p.page?false:p.source.allowSnippet,isGdelt:false,archiveOnly:Boolean(p.page),baseKey:p.source.key,
    run:()=>isScd21Feed(p.source!.key)?this.readQualifiedFeed(p.url!,p.source!.format??'rss').then(x=>p.source!.format==='news-sitemap'?parseNewsSitemap(x.xml,p.source!):parseRssEvidence(x.xml,p.source!.name)):read(p.url!,'application/rss+xml,application/atom+xml,application/xml,text/xml').then(x=>parseRssEvidence(x,p.source!.name))}
    :{key:p.key,hint:p.topic,allowSnippet:false,isGdelt:true,run:async()=>{
     const u=new URL('https://api.gdeltproject.org/api/v2/doc/doc');u.searchParams.set('query','('+p.query+')');u.searchParams.set('mode','artlist');u.searchParams.set('format','json');u.searchParams.set('maxrecords','40');u.searchParams.set('timespan',backfill?'2weeks':'3d');u.searchParams.set('sort','datedesc');
     const raw=await read(u.toString(),'application/json',14000);try{return gdelt(JSON.parse(raw));}catch{throw Error('GDELT returned non-JSON text or an incomplete response');}
    }});
  }
  const rss:Job[]=selected.rss.map(s=>({key:s.key,hint:s.hint,feedUrl:s.url,allowSnippet:s.allowSnippet,isGdelt:false,
   run:()=>read(s.url,'application/rss+xml,application/atom+xml,application/xml,text/xml').then(x=>parseRssEvidence(x,s.name))}));
  const gdeltJobs:Job[]=selected.gdelt.map(([key,query,topic])=>({
   key:'gdelt-'+key,hint:topic,isGdelt:true,allowSnippet:false,
   run:async()=>{
    const u=new URL('https://api.gdeltproject.org/api/v2/doc/doc');
    u.searchParams.set('query','('+query+')');u.searchParams.set('mode','artlist');
    u.searchParams.set('format','json');u.searchParams.set('maxrecords',backfill?'75':'40');
    u.searchParams.set('timespan',backfill?'2weeks':'3d');u.searchParams.set('sort','datedesc');
    const raw=await read(u.toString(),'application/json',14000);
    try{return gdelt(JSON.parse(raw));}
    catch{throw new Error('GDELT returned non-JSON text or an incomplete response');}
   }
  }));
  return [...rss,...gdeltJobs];
 }
 async refresh(options:{backfill?:boolean}={}){
  if(this.running){this.lastSkipReason='local_cycle_running';return {skipped:true,reason:'local_cycle_running'};}
  this.running=true;this.lastAttemptAt=new Date().toISOString();
  this.lastAttemptError=null;this.lastSkipReason=null;
  const token=randomUUID(),start=new Date();
  try{
   await this.prisma.newsIngestionLease.upsert({where:{id:'world'},
    create:{id:'world',token:'unclaimed',expiresAt:new Date(0)},update:{}});
   const lease=await this.prisma.newsIngestionLease.updateMany({
    where:{id:'world',expiresAt:{lte:start}},
    data:{token,expiresAt:new Date(start.getTime()+LEASE_MS)}});
   if(!lease.count){this.lastSkipReason='database_lease_held';return {skipped:true,reason:'database_lease_held'};}
   let sources=0,added=0,duplicatesAll=0,rejectedAll=0,errorsAll=0;
   const domainPolicies=new Map<string,string>();
   try{
    const previous=await this.prisma.newsSourceScan.count();
    const backfill=options.backfill===true||previous===0;
    // A verified, original Galaxiora astronomy digest, at most daily. This
    // operates independently of failing external RSS/GDELT publishers.
    if(Date.now()>=this.nextAstronomyAt){
     // Every 6 h: sky stories and the weekly/monthly rubrics appear on time.
     this.nextAstronomyAt=Date.now()+6*60*60*1000;
     try{
      const original=await publishAstronomicalNews(this.prisma);
      if(original.created)console.log('[news] first-party Swiss astronomy:',original.created,'new stories');
      added+=original.created;
     }catch(e){console.warn('[news] astronomy digest:',String(e).slice(0,180));}
     // «Тиждень у небі» / «Небо місяця»: created automatically when due.
     try{
      const rubrics=await publishRubrics(this.prisma);
      if(rubrics.created)console.log('[news] rubrics:',rubrics.created,'new');
      added+=rubrics.created;
     }catch(e){console.warn('[news] rubrics:',String(e).slice(0,180));}
    }

    // Restore actual licensed photos for older cards before unreliable RSS
    // sources run. Commons metadata provides explicit artist and CC terms.
    // Publisher photos still require their own independent reuse grant.
    if(!continuousNewsEnabled())try{
     const photos=await enrichOpenNewsPhotos(this.prisma);
     if(photos.checked)console.log('[news] open photos: checked',photos.checked,'restored',photos.filled);
    }catch(e){console.warn('[news] licensed image recovery:',String(e).slice(0,180));}
    // The ingestion lease serializes this rolling 24h cap across workers.
    // Count only older evergreen material, not current publisher articles.
    const olderEvergreenRemaining=new Map<string,number>();
    // A broken visibility diagnostic must not stop fresh-source collection.
    // If coverage is unknown, the adaptive plan uses source evidence and no archive jobs.
    const visible=scd21AdaptiveEnabled()?await publicCoverageSnapshot(this.prisma,start).catch(error=>{console.warn('[news] coverage unavailable; fresh-only planning',String(error).slice(0,120));return undefined;}):undefined;
    const supply=scd21AdaptiveEnabled()?await discoverySnapshot(this.prisma,start):undefined;
    const archiveLimit=(topic:string)=>{
     if(continuousNewsEnabled()&&!archivesAllowed(TOPICS.map(t=>({topic:t,deficit:visible?.categories[t]?.freshDeficit??Infinity})),{observedKeys:new Set(),coverageVerified:Boolean(visible)}))return 0;
     const c=supply?.coverage.find(x=>x.topic===topic);
     return c?balancedArchiveDailyLimit(c.target,visible?.categories[topic]?.freshBoth??c.fresh24h,c.new24h,c.evergreen24h):3;
    };
    const archiveInsertedThisCycle=new Map<string,number>();
    const activeNews5rSources=new Set(activatedSources().map(s=>s.key));
    // V3 pilot is additive recovery. Keep the actual legacy pipeline intact;
    // only V2's pre-existing replacement mode defers its approved sources.
    const deferredV2Sources=acceptedSourceKeys();
    if(smartDiscoveryEnabled()){
     const since=new Date(start.getTime()-24*3600000);
     const counts=await this.prisma.newsArticle.groupBy({by:['topic'],where:{discoveredAt:{gte:since},publishedAt:{lt:since},tags:{has:SCD_EVERGREEN_TAG}},_count:{_all:true}});
     for(const row of counts)olderEvergreenRemaining.set(row.topic,Math.max(0,archiveLimit(row.topic)-row._count._all));
    }
    for(const job of await this.jobs(backfill,visible,supply)){
     // Do not start another network job near expiry of the shared ingestion lease.
     if(smartDiscoveryEnabled()&&Date.now()-start.getTime()>LEASE_MS-120000)break;
     const began=Date.now(),reasonCounts:Record<string,number>={};
     let candidates=0,accepted=0,duplicates=0,rejected=0,errors=0,status='ok',failure:string|null=null;
     let rawCount=0,freshCount=0,latestDate:Date|null=null;
     const monitor=continuousNewsEnabled();
     const evidence=async(url:string,decision:string,topic?:string)=>{if(monitor)await recordCandidateDecision(this.prisma,job.key,url,decision,topic);};
     sources++;
     const retryAt=Math.max(this.sourceRetryUntil.get(job.key)||0,this.sourceRetryUntil.get(job.baseKey||job.key)||0,job.isGdelt?this.gdeltRetryUntil:0);
     if(retryAt>Date.now()){
      status='cooldown';failure='Retry after '+new Date(retryAt).toISOString();
     }else try{
      const items=await job.run();
      if(monitor){const at=new Date();const observed=await recordSourceCandidates(this.prisma,job.key,job.hint,items,at);rawCount=observed.length;const dated=observed.filter(r=>r.publishedAccuracy==='published'&&+r.publishedAt<=+at);freshCount=dated.filter(r=>+r.publishedAt>=+at-86400000).length;latestDate=dated.reduce<Date|null>((best,r)=>!best||r.publishedAt>best?r.publishedAt:best,null);}
      let poolReady=false;
      if(monitor&&news5rShadowEnabled()){
       // Shadow errors must not interrupt legacy publication for unapproved sources.
       const captured=await captureShadowBatch(this.prisma,items,{sourceKey:job.key,feedUrl:job.feedUrl,hint:job.hint,allowSnippet:job.allowSnippet,archiveOnly:job.archiveOnly,metadataOnly:job.metadataOnly,isGdelt:job.isGdelt},new Date()).catch(()=>{console.warn('[news5r] shadow batch unavailable');return -1;});
       poolReady=captured>=0;
      }
      for(const [reason,n] of Object.entries(items.parseReasons||{})){reasonCounts[reason]=n;rejected+=n;}
      candidates=items.length+rejected;
      if(smartDiscoveryEnabled())items.sort((a,b)=>b.publishedAt.getTime()-a.publishedAt.getTime());
      if(!items.length)status='empty';
      for(const item of items){
       // For owner-approved sources, selection happens from the persisted pool
       // after collection. Unapproved sources still run the legacy path.
       if(deferredV2Sources.has(job.baseKey||job.key)&&activeNews5rSources.has(job.baseKey||job.key)){
        // An explicitly activated source must never fall back to the legacy
        // classifier on a persistence failure; leave the batch for retry.
        if(!poolReady){await evidence(item.url,'news5r_capture_unavailable');throw Error('NEWS5R active candidate capture unavailable');}
        await evidence(item.url,'news5r_deferred');continue;
       }
       const candidate={...item,hint:job.hint,allowSnippet:job.allowSnippet,allowEvergreenArchive:isBalancedFeed(job.baseKey||job.key),smartDiscovery:smartDiscoveryEnabled(),archiveOnly:job.archiveOnly,curatedSource:!job.isGdelt};
       const {article:c,reason}=job.metadataOnly&&job.feedUrl?classifyMetadataOnly(candidate,job.feedUrl):classifyWithReason(candidate);
       if(!c){rejected++;reasonCounts[reason]=(reasonCounts[reason]||0)+1;await evidence(item.url,reason);continue;}
       const domain=publisherDomain(c.url);
       if(!domain){rejected++;reasonCounts.invalid_publisher=(reasonCounts.invalid_publisher||0)+1;await evidence(item.url,'invalid_publisher');continue;}
       let state=domainPolicies.get(domain);
       if(!state){
        const found=await this.prisma.newsDiscoveredSource.findUnique({where:{domain},select:{status:true}});
        state=found?.status||'DISCOVERED';domainPolicies.set(domain,state);
       }
       if(state==='BLOCKED'){rejected++;reasonCounts.blocked_source=(reasonCounts.blocked_source||0)+1;await evidence(item.url,'blocked_source');continue;}
       const urlHash=createHash('sha256').update(c.url).digest('hex');
       const olderEvergreen=smartDiscoveryEnabled()&&c.tags.includes(SCD_EVERGREEN_TAG)&&c.publishedAt.getTime()<start.getTime()-24*3600000;
       if(olderEvergreen){
        const dailyFull=(olderEvergreenRemaining.get(c.topic)??archiveLimit(c.topic))<=0;
        const cycleFull=visible&&(archiveInsertedThisCycle.get(c.topic)??0)>=SCD22_ARCHIVE_PER_TOPIC_PER_CYCLE;
        if(dailyFull||cycleFull){
         // A known URL must not be reported as a new item blocked by quota.
         const known=await this.prisma.newsArticle.findUnique({where:{urlHash},select:{id:true}});
         if(known){duplicates++;duplicatesAll++;await evidence(item.url,'duplicate',c.topic);}
         else{const reason=dailyFull?'evergreen_daily_cap':'evergreen_cycle_cap';rejected++;reasonCounts[reason]=(reasonCounts[reason]||0)+1;await evidence(item.url,reason,c.topic);}
         continue;
        }
       }
       try{
        const inserted=await this.prisma.newsArticle.createMany({data:[{
         urlHash,url:c.url,title:c.title,source:c.source,language:c.language,topic:c.topic,
         tags:[...c.tags,...(job.archiveOnly?['scd:archive-link-only']:[]),...(job.metadataOnly?['scd21:metadata-only']:[])],score:c.score,summary:job.archiveOnly||job.metadataOnly?null:c.summary||null,
         feedDescription:job.metadataOnly||job.archiveOnly||headlineOnlyNewsSource(c.url,c.source)?null:item.description?.slice(0,1200)||null,
         imageUrl:job.metadataOnly||job.archiveOnly?null:c.imageUrl||null,imageCredit:job.metadataOnly||job.archiveOnly?null:c.imageCredit||null,
         imageLicense:!job.metadataOnly&&!job.archiveOnly&&c.imageUrl&&c.imageLicense?c.imageLicense.slice(0,80):null,
         summaryUk:null,summaryEn:null,
         summaryKind:job.archiveOnly||job.metadataOnly?'no_context':c.summaryKind,publishedAccuracy:c.publishedAccuracy||'published',publishedAt:c.publishedAt
        }],skipDuplicates:true});
        if(inserted.count){
         accepted++;added++;await evidence(item.url,'accepted',c.topic);
         if(olderEvergreen){olderEvergreenRemaining.set(c.topic,(olderEvergreenRemaining.get(c.topic)??archiveLimit(c.topic))-1);archiveInsertedThisCycle.set(c.topic,(archiveInsertedThisCycle.get(c.topic)??0)+1);}
         await this.prisma.newsDiscoveredSource.upsert({where:{domain},
          create:{domain,lastTitle:c.title.slice(0,240),articleCount:1},
          update:{lastSeenAt:new Date(),lastTitle:c.title.slice(0,240),articleCount:{increment:1}}});
        }
        else{
         duplicates++;duplicatesAll++;await evidence(item.url,'duplicate',c.topic);
         // Can enrich old rows, but do not change their visibility/moderation.
         // New publisher metadata can enhance existing legacy rows and trigger translation.
         const prior=await this.prisma.newsArticle.findUnique({where:{urlHash},
          select:{feedDescription:true,summaryKind:true,imageUrl:true,imageLicense:true,tags:true,topic:true}});
         const received=job.metadataOnly||job.archiveOnly||headlineOnlyNewsSource(c.url,c.source)?'':item.description?.slice(0,1200)||'';
         const isNewContext=received.length>45&&received!==prior?.feedDescription;
         await this.prisma.newsArticle.updateMany({where:{urlHash},data:{
          lastSeenAt:new Date(),
          ...(prior&&prior.topic===c.topic&&c.tags.includes(SCD_TOPIC_EVIDENCE_TAG)&&!prior.tags.includes(SCD_TOPIC_EVIDENCE_TAG)?{tags:{push:SCD_TOPIC_EVIDENCE_TAG}}:{}),
          ...(isNewContext?{feedDescription:received,summaryKind:'needs_editorial',
           editorialNextAttemptAt:null,editorialAttempts:0}:{}),
          // Never replace an openly licensed photo with a publisher preview.
          ...(!job.metadataOnly&&!job.archiveOnly&&c.imageUrl&&(!prior?.imageUrl||!prior.imageLicense)?{imageUrl:c.imageUrl,imageCredit:c.imageCredit,
           imageLicense:c.imageLicense?.slice(0,80)||null}:{}),
          ...(!job.archiveOnly&&!job.metadataOnly&&c.summaryKind==='source_excerpt'&&prior?.summaryKind!=='ai_editorial'?
           {summary:c.summary,summaryKind:'source_excerpt'}:{})
         }});
        }
       }catch(e){errors++;await evidence(item.url,'item_write_error',c.topic).catch(()=>{});console.warn('[news] item rejected',String(e));}
      }
      this.sourceFailures.delete(job.key);
      this.sourceRetryUntil.delete(job.key);
      if(job.isGdelt)this.gdeltRetryUntil=0;
     }catch(e){status='error';failure=String(e).slice(0,300);errors++;
      const failures=(this.sourceFailures.get(job.key)||0)+1;
      this.sourceFailures.set(job.key,failures);
      const retryAt=sourceRetryDeadline(failure,(e as {retryAfter?:string})?.retryAfter,Date.now(),failures);
      this.sourceRetryUntil.set(job.key,retryAt);
      if(job.isGdelt&&gdeltCircuitFailure(failure))this.gdeltRetryUntil=Math.max(this.gdeltRetryUntil,retryAt);
      console.warn('[news] source '+job.key+': '+failure+'; retry after '+new Date(retryAt).toISOString());
     }
     if(monitor)await recordSourceState(this.prisma,{key:job.key,now:new Date(),status,failure,retryUntil:Math.max(this.sourceRetryUntil.get(job.key)||0,job.isGdelt?this.gdeltRetryUntil:0),rawCount,freshCount,acceptedCount:accepted,latestDate});
     rejectedAll+=rejected;errorsAll+=errors;
     await this.prisma.newsSourceScan.create({data:{sourceKey:job.key,scanToken:token,
      status,candidates,accepted,duplicates,rejected,errors,rejectionReasons:reasonCounts,
      failure,durationMs:Date.now()-began}}).catch(e=>console.warn('[news] audit',String(e)));
     if(job.isGdelt&&status!=='cooldown'&&this.gdeltRetryUntil<=Date.now())await sleep(6500);
    }
    if(activeNews5rSources.size&&Date.now()-start.getTime()<LEASE_MS-120000){
     try{added+=await promoteEditorialPool(this.prisma,new Date(),topic=>Math.min(olderEvergreenRemaining.get(topic)??archiveLimit(topic),Math.max(0,SCD22_ARCHIVE_PER_TOPIC_PER_CYCLE-(archiveInsertedThisCycle.get(topic)??0))));}
     catch{errorsAll++;console.warn('[news5r] candidate promotion unavailable');}
    }
    await this.prisma.newsScan.create({data:{sources,accepted:added,errors:errorsAll}});
    if(!continuousNewsEnabled()){await this.enrichMetadata().catch(e=>console.warn('[news] metadata lookup failed',String(e)));await this.runEditorial();}
    return {sources,newArticles:added,duplicates:duplicatesAll,rejected:rejectedAll,errors:errorsAll,backfill};
   }finally{
    await this.prisma.newsIngestionLease.updateMany({where:{id:'world',token},
     data:{token:'unclaimed',expiresAt:new Date(0)}});
   }
  }catch(error){
   this.lastAttemptError=error instanceof Error?error.message.slice(0,240):String(error).slice(0,240);
   throw error;
  }finally{this.running=false;this.lastFinishedAt=new Date().toISOString();}
 }
 private async runMaintenance(){
  if(this.maintenanceRunning||this.running)return;
  this.maintenanceRunning=true;
  const token=randomUUID(),now=new Date();
  try{
   await this.prisma.newsIngestionLease.upsert({where:{id:'maintenance'},create:{id:'maintenance',token:'unclaimed',expiresAt:new Date(0)},update:{}});
   const claimed=await this.prisma.newsIngestionLease.updateMany({where:{id:'maintenance',expiresAt:{lte:now}},data:{token,expiresAt:new Date(+now+12*60*1000)}});
   if(!claimed.count)return;
   try{await enrichOpenNewsPhotos(this.prisma).catch(e=>console.warn('[news] maintenance photos',String(e)));await this.enrichMetadata().catch(e=>console.warn('[news] maintenance metadata',String(e)));
    await this.prisma.newsCandidateEvidence.deleteMany({where:{lastSeenAt:{lt:new Date(Date.now()-(news5rShadowEnabled()?90:30)*86400000)}}});
   }finally{await this.prisma.newsIngestionLease.updateMany({where:{id:'maintenance',token},data:{token:'unclaimed',expiresAt:new Date(0)}});}
  }catch(e){console.warn('[news] maintenance',String(e));}finally{this.maintenanceRunning=false;}
 }
 private editorialRunning=false;
 private async runEditorial(){
  if(this.editorialRunning)return;
  this.editorialRunning=true;
  try{
   const result=await enrichPendingNews(this.prisma);
   this.lastEditorialOutcome='processed='+result.processed+
    ('reason' in result&&result.reason?'; reason='+result.reason:'')+
    ('headlineFailures' in result&&result.headlineFailures?'; headlineFailures='+JSON.stringify(result.headlineFailures):'');
   if(result.processed||('reason' in result&&result.reason)||('headlineFailures' in result&&result.headlineFailures))console.log('[news] localization:',this.lastEditorialOutcome);
  }catch(e){this.lastEditorialOutcome='failed: '+String(e).slice(0,160);
   console.warn('[news] editorial:',String(e));}
  finally{this.editorialRunning=false;}
 }
 private async enrichMetadata(){
  const trusted=await this.prisma.newsDiscoveredSource.findMany({where:{status:'TRUSTED'},select:{domain:true}});
  const extra=trusted.map(x=>x.domain);
  const approved=metadataHosts(extra),rows=await this.prisma.newsArticle.findMany({
   where:{status:'PUBLISHED',OR:[{metadataCheckedAt:null},
    {metadataCheckedAt:{lt:new Date(Date.now()-7*24*3600000)},feedDescription:null},
    // Publisher previews are now shown as credited thumbnails: re-read og:image
    // for recent stories that still have no picture (at most every 12 hours).
    {metadataCheckedAt:{lt:new Date(Date.now()-12*3600000)},imageUrl:null,
     publishedAt:{gt:new Date(Date.now()-21*24*3600000)}}]},
   orderBy:{publishedAt:'desc'},take:600,
   select:{id:true,url:true,feedDescription:true,imageUrl:true,imageCredit:true,tags:true}
  });
  let checked=0,filled=0;
  for(const row of rows){
   if(checked>=30)break;
   if(row.tags.includes('scd21:metadata-only'))continue;
   const domain=publisherDomain(row.url);
   if(!domain)continue;
   if(!approved.has(domain)&&!approved.has('www.'+domain))continue;
   checked++;
   const meta=await fetchArticleMetadata(row.url,fetch,extra);
   // Stored as the publisher's preview; served large only if licensed (see publicNewsItem).
   const externalImage=publisherThumbUrl(meta.imageUrl);
   await this.prisma.newsArticle.updateMany({where:{id:row.id,status:'PUBLISHED'},data:{
    metadataCheckedAt:new Date(),
    ...(!row.tags.includes('scd:archive-link-only')&&!headlineOnlyNewsSource(row.url)&&!row.feedDescription&&meta.description?{feedDescription:meta.description,summaryKind:'needs_editorial',editorialNextAttemptAt:null,editorialAttempts:0}:{}),
    ...(!row.imageUrl&&externalImage?{imageUrl:externalImage,imageCredit:meta.imageCredit||domain}:{})
   }});
   if(meta.description||externalImage)filled++;
  }
  if(checked)console.log('[news] metadata:',checked,'checked',filled,'with metadata');
 }

}
