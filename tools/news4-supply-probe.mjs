/** Bounded live supply qualification, no DB, API keys, article body download,
 * activation, paid service or production access. Output only hashes/counts and
 * bounded reasons. Distinguish URL evidence from event grouping and rights. */
import {createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {RSS_SOURCES} from '../apps/api/src/news-sources.ts';
import {NEWS4_BASELINE_KEYS,NEWS4_OPEN_PROBE_LEADS} from '../apps/api/src/news/supply-catalog.ts';
import {NEWS4_EXPANSION_LEADS} from '../apps/api/src/news/supply-expansion.ts';
import {SCD21_QUALIFIED} from '../apps/api/src/news-scd21-qualified.ts';
import {explicitPublicationInstant} from '../apps/api/src/news/feed-evidence.ts';
import {probeFeed} from '../apps/api/src/news-safe-feed.mjs';
import {classifyWithReason,parseXml,canonicalUrl,kyivNewsDay,TOPICS,SCD_EVERGREEN_TAG} from '../apps/api/src/news-domain.ts';
import {collapseNewsEvents} from '../apps/api/src/news-quality.ts';
import {classifyMetadataOnly} from '../apps/api/src/news-source-qualification.ts';
const DAY=86400000,now=Date.now(),since=now-7*DAY;
const args=process.argv.slice(2);
if(args.length!==2)throw Error('Usage: node --experimental-strip-types tools/news4-supply-probe.mjs <baseline-worktree> <output.json>');
const old=await import(pathToFileURL(resolve(args[0],'apps/api/src/news-domain.ts')).href);
const index=new Map(RSS_SOURCES.map(s=>[s.key,s]));
const sources=NEWS4_BASELINE_KEYS.map(k=>{const s=index.get(k);if(!s)throw Error('Unknown baseline source '+k);return {...s,cohort:'baseline'};}).concat(NEWS4_OPEN_PROBE_LEADS.map(s=>({...s,cohort:'open-probe'})),NEWS4_EXPANSION_LEADS.map(s=>({...s,cohort:'expansion-probe'})),SCD21_QUALIFIED.filter(s=>s.potential7d>0).map(s=>({...s,cohort:'historical-shortlist'})));
const ids=s=>createHash('sha256').update(s).digest('hex');
if(new Set(sources.map(s=>s.key)).size!==sources.length||new Set(sources.map(s=>s.url)).size!==sources.length)throw Error('Duplicate qualification endpoint or key');
const outcomes=[],current=[],historical=[],previous=[],evergreen=[],recentReporting=[];
const host=url=>new URL(url).hostname.replace(/^www\./,'');
const groups=new Map();
for(const s of sources){const h=host(s.url);if(!groups.has(h))groups.set(h,[]);groups.get(h).push(s);}
const blocked=new Set(),queues=[...groups.values()];
async function check(s){
 const result={key:s.key,cohort:s.cohort,topic:s.hint,endpointEvidence:s.endpointEvidence||null,status:'unknown',raw24h:0,raw7d:0,current24h:0,old24h:0,historical7d:0,evergreenNow:0,recentNonFreshNow:0,olderReasons:{},reasons:{},parseReasons:{},rights:s.cohort==='baseline'?'previously configured, not re-certified':'probe only, no activation'};
 const inc=(m,k)=>{m[k]=(m[k]||0)+1;};
 try{
  // The previous run found ambiguous/disallowed robots on this publisher API.
  // Never evade that result via an alternate user agent, proxy or endpoint.
  if(s.key.startsWith('news4-exp-hindustan-')){result.status='deferred_robots';return;}
  if(blocked.has(host(s.url))){result.status='provider_cooldown';return;}
  result.networkAttempted=true;
  const feed=await probeFeed(s.url);
  const items=parseXml(feed.xml,s.name,result.parseReasons);
  const olderItems=old.parseXml(feed.xml,s.name);
  result.oldParsed=olderItems.length;
  result.rejectedDateShapes={};
  // Bounded format-only evidence, no title, body or raw publisher date stored.
  // Use the same entry limit and date precedence as parseXml.
  for(const item of [...feed.xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi)].slice(0,100)){
   const field=tag=>item[2].match(new RegExp('<(?:[\\w-]+:)?'+tag+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[\\w-]+:)?'+tag+'>','i'))?.[1]||'';
   const value=field('pubDate')||field('published')||field('updated')||field('date');
   if(!value)continue;
   const raw=value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/\s+/g,' ').trim();
   if(!explicitPublicationInstant(raw)){
    const shape=/^\d{4}-\d{2}-\d{2}$/.test(raw)?'date_only':/(?:Z|[+-]\d{2}:?\d{2}|[A-Z]{2,5})$/i.test(raw)?'timezone_or_syntax_unrecognized':'missing_or_unrecognized_timezone';
    inc(result.rejectedDateShapes,shape);
   }
  }
  const unique=new Map(items.filter(a=>canonicalUrl(a.url)).map(a=>[canonicalUrl(a.url),a]));
  result.status='ok';result.parsed=items.length;result.unique=unique.size;result.capped=items.length>=100;
  for(const [url,item] of unique){
   if(item.publishedAccuracy!=='published'||+item.publishedAt>now)continue;
   const fresh=+item.publishedAt>=now-DAY;
   const c={...item,url,hint:s.hint,smartDiscovery:true,curatedSource:true,allowSnippet:false};
   const decide=(at)=>s.cohort!=='baseline'?classifyMetadataOnly(c,s.url,at,s.documentedArticleOrigins||[]):classifyWithReason(c,at);
   const after=decide(now);
   if(!fresh){
    if(after.article){
     const row={id:ids(url),url,title:after.article.title,source:s.name,topic:after.article.topic,publishedAt:item.publishedAt,cohort:s.cohort};
     if(after.article.tags.includes(SCD_EVERGREEN_TAG)){result.evergreenNow++;evergreen.push(row);}
     else{result.recentNonFreshNow++;recentReporting.push(row);}
    }else inc(result.olderReasons,after.reason);
   }
   if(+item.publishedAt<since)continue;
   result.raw7d++;if(fresh)result.raw24h++;
   const replay=decide(Math.min(now,+item.publishedAt+60000));
   if(replay.article){result.historical7d++;historical.push({id:ids(url),url,title:replay.article.title,source:s.name,topic:replay.article.topic,publishedAt:item.publishedAt,cohort:s.cohort});}
   if(!fresh)continue;
   const before=old.classifyWithReason(c,now);
   if(before.article){result.old24h++;previous.push({id:ids(url),url,title:before.article.title,source:s.name,topic:before.article.topic,publishedAt:item.publishedAt,cohort:s.cohort});}
   if(after.article){result.current24h++;current.push({id:ids(url),url,title:after.article.title,source:s.name,topic:after.article.topic,publishedAt:item.publishedAt,cohort:s.cohort});}
   else inc(result.reasons,after.reason);
  }
 }catch(e){result.status='error';result.error=String(e).slice(0,240);if(/429|503|robots|retry.after/i.test(result.error))blocked.add(host(s.url));}
 finally{outcomes.push(result);}
}
async function worker(){for(;;){const group=queues.shift();if(!group)return;for(const s of group){await check(s);await new Promise(r=>setTimeout(r,1000));}}}
await Promise.all(Array.from({length:3},worker));
function counts(rows){
 const unique=[...new Map(rows.map(x=>[x.id,x])).values()];
 const events=collapseNewsEvents(unique.sort((a,b)=>+b.publishedAt-+a.publishedAt||a.id.localeCompare(b.id)));
 return {urls:unique.length,events:events.length,byTopic:Object.fromEntries(TOPICS.map(t=>[t,events.filter(x=>x.topic===t).length]))};
}
const days=[...new Set(historical.map(x=>kyivNewsDay(+x.publishedAt)))].sort().map(day=>({day,...counts(historical.filter(x=>kyivNewsDay(+x.publishedAt)===day))}));
const report={version:3,observedAt:new Date(now).toISOString(),scope:'Live feed snapshots; evergreen and older currently eligible content are separate from fresh24h, not daily rates; lower bound inside returned entries; historical replay at publication, not actual historical visibility or legal approval. No translation or production. Current counts are technical eligibility, not public portal acceptance. Baseline comparison is current parser input through old and new classifiers. attempted is catalog size, networkAttempted excludes deferred providers; oldParsed is a separate raw parser comparison, not fresh eligibility.',attempted:outcomes.length,networkAttempted:outcomes.filter(x=>x.networkAttempted).length,deferred:outcomes.filter(x=>x.status==='provider_cooldown'||x.status==='deferred_robots').length,ok:outcomes.filter(x=>x.status==='ok').length,errors:outcomes.filter(x=>x.status!=='ok').length,current24h:counts(current),evergreenEligibleNow:counts(evergreen),recentNonFreshEligibleNow:counts(recentReporting),oldClassifier24h:counts(previous),oldBaseline24h:counts(previous.filter(x=>x.cohort==='baseline')),expansionProbe24h:counts(current.filter(x=>x.cohort==='expansion-probe')),historicalShortlist24h:counts(current.filter(x=>x.cohort==='historical-shortlist')),baseline24h:counts(current.filter(x=>x.cohort==='baseline')),openProbe24h:counts(current.filter(x=>x.cohort==='open-probe')),historicalDays:days,sources:outcomes.sort((a,b)=>a.key.localeCompare(b.key))};
await writeFile(args[1],JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(report,null,2));
