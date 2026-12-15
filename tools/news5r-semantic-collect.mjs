/** Read-only independent input capture. No labels, no production DB or paid API.
 * Uses bounded, robots-checked pinned HTTPS from the existing source registry. */
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {RSS_SOURCES,archiveFeedUrl,headlineOnlyNewsSource,isScd21RightsHeld} from '../apps/api/src/news-sources.ts';
import {probeFeed} from '../apps/api/src/news-safe-feed.mjs';
import {parseXml,canonicalUrl,publisherDomain} from '../apps/api/src/news-domain.ts';
const keys=['tiny-buddha','mindful','lions-roar','integral-yoga','yoga-basics','good-stars-jyotish','astrosage','astrotwins','tarot-lady','biddy-tarot','earthsky','hindu-press','hinduism-today','farnam-street'];
// The second cohort is disjoint by registered publisher key AND hostname
// from the historical fixture. Selection is fixed before any labels exist.
const historicalHosts=new Set(RSS_SOURCES.filter(s=>keys.includes(s.key)).map(s=>publisherDomain(s.url)));
const holdoutKeys=['saptarishis','anahita-rao','astrology-podcast','astrology-hub','benebell-wen','mary-greer','renaissance-yoga','yoga-calm','tricycle','mindworks','yes-vedanta','vedicfeed','psyche','positivity-blog','nasa-science','universe-today'].filter(key=>{const s=RSS_SOURCES.find(x=>x.key===key);return s&&!historicalHosts.has(publisherDomain(s.url));});
const now=new Date().toISOString(),observations=[],samples=new Map();
const stopAt=Date.now()+20*60_000;
for(const key of [...keys,...holdoutKeys]){
 if(Date.now()>=stopAt)break;
 const source=RSS_SOURCES.find(s=>s.key===key);
 if(!source||isScd21RightsHeld(key)){observations.push({key,status:'not_registered_or_held'});continue;}
 for(const page of [2,3,6,9,12]){
  const endpoint=page===1?source.url:archiveFeedUrl(source,page);
  if(!endpoint||Date.now()>=stopAt)continue;
  // Do not hammer one publisher or work around a refusal.
  await new Promise(r=>setTimeout(r,3000));
  try{
   const result=await probeFeed(endpoint);const reasons={};const rows=parseXml(result.xml,source.name,reasons);
   observations.push({key,page,endpoint,finalUrl:result.finalUrl,status:'ok',parsed:rows.length,reasons});
   for(const item of rows.slice(0,page===1?25:15)){
    const url=canonicalUrl(item.url);if(!url||publisherDomain(url)!==publisherDomain(source.url))continue;
    const id=createHash('sha256').update(url).digest('hex');
    if(samples.has(id))continue;
    samples.set(id,{id,url,publisher_key:key,topic_hint:source.hint,split:holdoutKeys.includes(key)?'holdout':'dev',language:item.language,title:item.title,publishedAt:item.publishedAt.toISOString(),publishedAccuracy:item.publishedAccuracy,feed_page:page,feed_url:source.url,categories:item.categories??[],description:source.allowSnippet&&!headlineOnlyNewsSource(url,source.name)&&page===1?item.description?.slice(0,600)??null:null,human_label:null,topic_label:null,temporal_label:null});
   }
  }catch(e){observations.push({key,page,endpoint,status:'unavailable',reason:String(e).slice(0,160)});break;}
 }
}
const result={meta:{capturedAt:now,scope:'separate bounded archive-page input, no labels; development overlap must be excluded before review; not a production source inventory',count:samples.size,rights:'no bodies/images; descriptions only with existing snippet permission'},observations,samples:[...samples.values()]};
writeFileSync(process.argv[2]||'news5r-unlabelled.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({count:samples.size,successfulEndpoints:observations.filter(x=>x.status==='ok').length,attempts:observations.length}));
