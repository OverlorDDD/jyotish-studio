/** Read-only source qualification: known registry keys, bounded sequential requests,
 * no database, translations, source activation or article body downloads.
 * Run on Oracle in the integrated candidate before enabling new channels. */
import {createHash} from 'node:crypto';
import {parseXml,canonicalUrl} from '../apps/api/src/news-domain.ts';
import {selectedNewsSources,SCD2_CANDIDATE_FEEDS,SCD23_CANDIDATE_FEEDS,SCD30_SITE_FEEDS,isScd21RightsHeld} from '../apps/api/src/news-sources.ts';
import {SCD21_QUALIFIED} from '../apps/api/src/news-scd21-qualified.ts';
import {classifyMetadataOnly} from '../apps/api/src/news-source-qualification.ts';
import {parseNewsSitemap} from '../apps/api/src/news-sitemap-discovery.ts';
import {probeFeed} from '../apps/api/src/news-safe-feed.mjs';
import {referenceSources,fetchReferences,VIDEO_CHANNELS,SCD34_VIDEO_CHANNELS,SCD34_RESEARCH_SOURCES,youtubeKeyConfigured,fetchYouTubeEvidence} from '../apps/api/src/news-reference.ts';
import {SCD34_TEXT_LEADS} from '../apps/api/src/news-scd34-leads.ts';
const args=process.argv.slice(2),keys=(args[0]||'').split(',').filter(Boolean);
if(args.length!==1||!keys.length||keys.length>20)throw Error('Usage: node --experimental-strip-types tools/news-scd30-probe.mjs <up to 20 comma-separated registry keys>');
const rss=new Map([...selectedNewsSources().rss,...SCD2_CANDIDATE_FEEDS,...SCD21_QUALIFIED,...SCD23_CANDIDATE_FEEDS,...SCD30_SITE_FEEDS,...SCD34_TEXT_LEADS].map(s=>[s.key,s]));
const refs=new Map([...VIDEO_CHANNELS,...SCD34_VIDEO_CHANNELS,...SCD34_RESEARCH_SOURCES,...referenceSources({...process.env,NEWS_SCD30_ENABLED:'1',NEWS_SCD30_VIDEO_KEYS:'krs,astrology-podcast,biddy,benebell,adriene,yoga-institute,plum-village,vedanta-ny,habits,nasa',NEWS_SCD30_RESEARCH_ENABLED:'1',NEWS_SCD30_BLUESKY_PARTNERS:''})].map(s=>[s.key,s]));
for(const key of keys)if(!rss.has(key)&&!refs.has(key))throw Error('Unknown key '+key);
const now=new Date(),day=86400000,results=[],blockedProviders=new Set();
const identity=value=>createHash('sha256').update(value).digest('hex');
for(const key of [...new Set(keys)]){
 const format=refs.get(key)?.format||'text';
 if(isScd21RightsHeld(key)){results.push({key,format,status:'rights_hold'});continue;}
 const provider=refs.has(key)?format:new URL(rss.get(key).url).hostname.replace(/^www\./,'');
 if(blockedProviders.has(provider)){results.push({key,format,status:'provider_cooldown'});continue;}
 try{
  if(refs.has(key)){
   const source=refs.get(key);
   if(source.format==='video'&&!youtubeKeyConfigured()){results.push({key,format,status:'credentials_missing',activation:'not_performed'});continue;}
   const video=source.format==='video'?await fetchYouTubeEvidence(source,now):null;
   const rows=video?video.rows:await fetchReferences(source,now);
   results.push({key,status:'ok',format:refs.get(key).format,qualified:rows.length,qualifiedEvidence:rows.map(r=>({id:identity(r.id),format:r.format,topic:r.topic,dateLabel:r.dateLabel,precision:r.datePrecision})),qualified7d:video?rows.length:undefined,publisherDated24h:rows.filter(r=>r.publishedAt&&+r.publishedAt>=+now-day).length,dayPrecision:rows.filter(r=>r.datePrecision==='day').length,...(video?{parsed:video.parsed,raw7d:video.raw7d,raw24h:video.raw24h,latestPublisherDate:video.latestPublisherDate,rejections:video.counts}:{}),latest:rows.slice(0,3).map(r=>({title:r.title,date:r.dateLabel,url:r.url})),activation:'not_performed'});
  }else{
   const s=rss.get(key),feed=await probeFeed(s.url,undefined,undefined,s.format||'rss');
   const parsed=s.format==='news-sitemap'?parseNewsSitemap(feed.xml,s,+now):parseXml(feed.xml,s.name);
   const unique=new Map(parsed.filter(c=>canonicalUrl(c.url)).map(c=>[canonicalUrl(c.url),c]));
   const fresh=[...unique.values()].filter(c=>c.publishedAccuracy==='published'&&+c.publishedAt<=+now&&+c.publishedAt>=+now-day);
   const week=[...unique.values()].filter(c=>c.publishedAccuracy==='published'&&+c.publishedAt<=+now&&+c.publishedAt>=+now-7*day);
   const assessed=fresh.map(c=>({c,result:classifyMetadataOnly({...c,hint:s.hint,smartDiscovery:true,curatedSource:true,allowSnippet:false},s.url)}));
   const assessedWeek=week.map(c=>({c,result:classifyMetadataOnly({...c,hint:s.hint,smartDiscovery:true,curatedSource:true,allowSnippet:false},s.url)}));
   results.push({key,format,status:'ok',qualifiedEvidence:assessedWeek.filter(a=>a.result.article).map(a=>({id:identity(canonicalUrl(a.c.url)),format:'text',topic:a.result.article.topic,dateLabel:a.c.publishedAt.toISOString(),precision:'instant'})),qualified7dWithinCurrentPolicy:assessedWeek.filter(a=>a.result.article).length,parsed:parsed.length,unique:unique.size,raw24h:fresh.length,raw7d:week.length,qualified24h:assessed.filter(a=>a.result.article).length,rejections:assessed.filter(a=>!a.result.article).slice(0,10).map(a=>({title:a.c.title,url:a.c.url,reason:a.result.reason})),latest:fresh.slice(0,3).map(c=>({title:c.title,date:c.publishedAt,url:c.url})),activation:'not_performed',rights:'technical probe only; review permission separately'});
  }
 }catch(e){const error=String(e).slice(0,300);if(/429|503|YouTube API HTTP (?:401|403)|retry.after|robots/i.test(error))blockedProviders.add(provider);results.push({key,format,status:'error',error});}
 await new Promise(r=>setTimeout(r,1000));
}
console.log(JSON.stringify({schemaVersion:2,generatedAt:now.toISOString(),scope:'bounded live technical qualification, not full publisher yield',results},null,2));
