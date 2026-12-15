/** Supplement a frozen capture once, no DB, provider credentials, publication or paid calls.
 * Report only hashes/counts; probe-only evidence is never activation authority. */
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {supplyCatalog,supplementPlan} from './news5r-supply-catalog.mjs';
import {probeFeed} from '../apps/api/src/news-safe-feed.mjs';
import {parseXml,canonicalUrl,publisherDomain,TOPICS,classifyWithReason,kyivNewsDay} from '../apps/api/src/news-domain.ts';
import {parseNewsSitemap} from '../apps/api/src/news-sitemap-discovery.ts';
import {classifyMetadataOnly} from '../apps/api/src/news-source-qualification.ts';
import {isBalancedFeed,isScd21Feed,headlineOnlyNewsSource} from '../apps/api/src/news-sources.ts';
import {shadowEvidence} from '../apps/api/src/news/shadow-store.ts';
import {NEWS5R_RULESET} from '../apps/api/src/news/selection.ts';
import {collapseNewsEvents} from '../apps/api/src/news-quality.ts';
import {headlineNmtBudgetCharacters} from '../apps/api/src/news-headline-nmt-plan.ts';
import {canReuseEnglishSource} from '../apps/api/src/news-localization.ts';
const [file,out]=process.argv.slice(2);assert.ok(file&&out);
const raw=readFileSync(file),capture=JSON.parse(raw),now=new Date(capture.meta.capturedAt),DAY=86400000;
assert.ok(Number.isFinite(+now)&&+now<=Date.now());
const catalog=supplyCatalog(),registry=new Map(catalog.map(s=>[s.key,s])),observations=capture.observations||[],outcomes=[],candidates=[];
const host=url=>new URL(url).hostname.replace(/^www\./i,'').toLowerCase();
const hash=s=>createHash('sha256').update(s).digest('hex');
const empty=s=>({key:s.key,cohort:s.cohort,sourceTopic:s.hint,status:'unknown',raw24h:0,raw7d:0,legacyEligible24h:0,newEligible24h:0,newEligible7d:0,crossPublisher:0,unverifiedDate:0,futureDate:0,reasons:{},freshByRoutedTopic:{}});
function assess(source,items,result){
 const seen=new Set();
 for(const entry of items){
  const url=canonicalUrl(entry.url);if(!url||seen.has(url))continue;seen.add(url);
  if(publisherDomain(url)!==publisherDomain(source.url)){result.crossPublisher++;continue;}
  if(entry.publishedAccuracy!=='published'||!Number.isFinite(+entry.publishedAt)){result.unverifiedDate++;continue;}
  const age=+now-+entry.publishedAt;if(age<0){result.futureDate++;continue;}if(age>7*DAY)continue;
  const fresh=age<=DAY;result.raw7d++;if(fresh)result.raw24h++;
  const archiveOnly=Boolean(entry.archiveOnly),metadataOnly=isScd21Feed(source.key)||source.cohort==='probe-only';
  const allowSnippet=source.allowSnippet&&!archiveOnly&&!metadataOnly&&!headlineOnlyNewsSource(url,source.name);
  const item={...entry,url,source:source.name,description:allowSnippet?entry.description:undefined};
  const ctx={sourceKey:archiveOnly?'scd-archive:'+source.key+':'+(entry.feedPage||4):source.key,feedUrl:source.url,hint:source.hint,archiveOnly,metadataOnly,allowSnippet,isGdelt:false};
  const v=shadowEvidence(item,ctx,now);if(!v)continue;
  const legacy={...item,hint:source.hint,smartDiscovery:true,curatedSource:true,archiveOnly,allowSnippet,allowEvergreenArchive:isBalancedFeed(source.key)};
  const old=metadataOnly?classifyMetadataOnly(legacy,source.url,+now):classifyWithReason(legacy,+now);
  if(v.verdict.decision==='accept')result.newEligible7d++;
  if(!fresh)continue;
  if(old.article)result.legacyEligible24h++;
  const reason=v.verdict.decision+':'+v.verdict.evidence.temporal+':'+v.verdict.evidence.topic;
  result.reasons[reason]=(result.reasons[reason]||0)+1;
  if(v.verdict.decision==='accept'&&v.verdict.topic){
   result.newEligible24h++;
   result.freshByRoutedTopic[v.verdict.topic]=(result.freshByRoutedTopic[v.verdict.topic]||0)+1;
   let translationChars=null;
   try{translationChars=headlineNmtBudgetCharacters(item.title,'uk')+(canReuseEnglishSource(item.title,item.language)?0:headlineNmtBudgetCharacters(item.title,'en'));}catch{}
   candidates.push({id:hash(url),url,title:item.title,source:source.name,sourceKey:source.key,cohort:source.cohort,topic:v.verdict.topic,publishedAt:item.publishedAt,translationChars});
  }
 }
 result.unique=seen.size;
}
const capturedKeys=new Set(observations.map(o=>o.key));
for(const key of capturedKeys){
 const s=registry.get(key);if(!s)continue;
 const result=empty(s),obs=observations.filter(o=>o.key===key);
 result.status=obs.some(o=>o.status==='ok')?'reused-capture':'capture-unavailable';
 result.captureEndpoints=obs.length;result.captureErrors=obs.filter(o=>o.status!=='ok').length;
 if(result.status==='reused-capture')assess(s,capture.samples.filter(x=>x.publisher_key===key).map(x=>({...x,publishedAt:new Date(x.publishedAt),archiveOnly:x.feed_page>1,feedPage:x.feed_page})),result);
 outcomes.push(result);
}
const plan=supplementPlan(catalog,observations),groups=new Map(),blocked=new Set();
for(const s of plan.deferred)outcomes.push({...empty(s),status:'prior-provider-cooldown'});
for(const s of plan.pending){const h=host(s.url);if(!groups.has(h))groups.set(h,[]);groups.get(h).push(s);}
const queue=[...groups.values()];
async function worker(){
 for(;;){
  const group=queue.shift();if(!group)return;
  for(const s of group){
   const result=empty(s);outcomes.push(result);
   if(blocked.has(host(s.url))){result.status='provider-cooldown';continue;}
   try{
    const feed=await probeFeed(s.url,undefined,undefined,s.format||'rss');
    const reasons={};
    const items=s.format==='news-sitemap'?parseNewsSitemap(feed.xml,s,+now):parseXml(feed.xml,s.name,reasons);
    result.status='ok';result.parsed=items.length;result.parseReasons=reasons;result.capped=items.length>=100;
    assess(s,items,result);
   }catch(error){
    result.status='unavailable';result.error=String(error).slice(0,200);
    if(/robots|HTTP (?:403|429|503)|retry.after/i.test(result.error))blocked.add(host(s.url));
   }
   await new Promise(r=>setTimeout(r,1000));
  }
 }
}
await Promise.all(Array.from({length:3},worker));
const summarize=rows=>{
 const unique=[...new Map(rows.map(x=>[x.id,x])).values()];
 const grouped=collapseNewsEvents(unique.sort((a,b)=>+b.publishedAt-+a.publishedAt||a.id.localeCompare(b.id)));
 const costs=grouped.map(x=>x.translationChars).filter(Number.isFinite);
 return {urls:unique.length,events:grouped.length,byTopic:Object.fromEntries(TOPICS.map(t=>[t,grouped.filter(x=>x.topic===t).length])),headlineReservation:{known:costs.length,totalChars:costs.reduce((a,b)=>a+b,0),unknown:grouped.length-costs.length}};
};
const registered=candidates.filter(x=>x.cohort!=='probe-only');
const all=summarize(candidates),known=summarize(registered);
const report={ruleset:NEWS5R_RULESET,capturedAt:now.toISOString(),completedAt:new Date().toISOString(),captureSha256:hash(raw),scope:'bounded publisher-dated candidate supply; reused frozen RSS sample plus distinct fixed endpoints; configured means historical baseline only, not live Oracle approvals; no publication or daily rate claim; probe-only cannot activate; headline reservation estimate excludes retry, backlog and actual provider state',catalog:catalog.length,statusCounts:Object.fromEntries([...new Set(outcomes.map(x=>x.status))].map(k=>[k,outcomes.filter(x=>x.status===k).length])),all,registeredCandidates:known,historicalConfigured:summarize(candidates.filter(x=>x.cohort==='historical-configured')),probeOnly:summarize(candidates.filter(x=>x.cohort==='probe-only')),sources:outcomes.sort((a,b)=>b.newEligible24h-a.newEligible24h||a.key.localeCompare(b.key))};
writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log('NEWS5R_FRESH_SUPPLY '+JSON.stringify({catalog:report.catalog,statusCounts:report.statusCounts,all,registeredCandidates:known,historicalConfigured:report.historicalConfigured,probeOnly:report.probeOnly,productive:report.sources.filter(s=>s.newEligible24h>0).map(s=>({key:s.key,cohort:s.cohort,raw:s.raw24h,eligible:s.newEligible24h,topics:s.freshByRoutedTopic}))}));
