/** Supplemental evaluation only. No runtime registry modification.
 * Probe explicit known RSS publisher endpoints; optional pagination is a
 * hypothesis, never bypass denial or retry the same response. */
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {RSS_SOURCES,headlineOnlyNewsSource,isScd21RightsHeld} from '../apps/api/src/news-sources.ts';
import {parseXml,canonicalUrl,publisherDomain} from '../apps/api/src/news-domain.ts';
import {probeFeed} from '../apps/api/src/news-safe-feed.mjs';
const plan=[
 ['astrology-podcast','holdout',true],['earthsky','dev',true],['mindworks','holdout',true],['vedicfeed','holdout',true],
 ['anthony-louis','holdout',true],['nasa-science','holdout',true],['tea-house','holdout',true],['hinduism-today','dev',false],
 ['astrology-hub','holdout',true],['universe-today','holdout',false],['param-vedanta','holdout',false],
 ['astrology-king','holdout',true],['astrotwins','dev',true]
];
const now=new Date().toISOString(),stop=Date.now()+9*60_000,samples=new Map(),observations=[],halted=new Set(),seenBySource=new Map();
for(const page of [1,2,5,8]){
 for(const [key,split,paged] of plan){
  if(Date.now()>=stop||halted.has(key)||page!==1&&!paged)continue;
  const source=RSS_SOURCES.find(s=>s.key===key);
  if(!source||isScd21RightsHeld(key)){halted.add(key);continue;}
  const u=new URL(source.url);if(page!==1)u.searchParams.set('paged',String(page));
  try{
   const result=await probeFeed(u.href),rows=parseXml(result.xml,source.name,{}),seen=seenBySource.get(key)??new Set();let distinct=0;
   for(const item of rows.slice(0,40)){
    const url=canonicalUrl(item.url);if(!url||publisherDomain(url)!==publisherDomain(source.url))continue;
    if(!seen.has(url)){distinct++;seen.add(url);}
    const id=createHash('sha256').update(url).digest('hex');if(samples.has(id))continue;
    samples.set(id,{id,url,publisher_key:key,topic_hint:source.hint,split,language:item.language,title:item.title,publishedAt:item.publishedAt.toISOString(),publishedAccuracy:item.publishedAccuracy,feed_page:page,feed_url:source.url,categories:item.categories??[],description:source.allowSnippet&&!headlineOnlyNewsSource(url,source.name)&&page===1?item.description?.slice(0,600)??null:null,human_label:null,topic_label:null,temporal_label:null});
   }
   seenBySource.set(key,seen);
   observations.push({key,page,status:distinct?'ok':'no_new_urls',parsed:rows.length,distinct});
   if(!distinct)halted.add(key);
  }catch(e){observations.push({key,page,status:'unavailable',reason:String(e).slice(0,160)});halted.add(key);}
  await new Promise(r=>setTimeout(r,3000));
 }
}
const capture={meta:{capturedAt:now,count:samples.size,scope:'supplemental registered RSS metadata only; no labels, no production change'},observations,samples:[...samples.values()]};
writeFileSync(process.argv[2]||'semantic-supplement.json',JSON.stringify(capture,null,2)+'\n');
console.log(JSON.stringify({count:samples.size,coverage:Object.fromEntries([...new Set(capture.samples.map(r=>r.topic_hint))].map(t=>[t,capture.samples.filter(r=>r.topic_hint===t).length])),observations},null,2));
