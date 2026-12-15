/** Owner-side temporary review input. No DB, no publication, no API key output.
 * Forum mode is credential-free; video mode requires explicit provider approval
 * and configured credentials. Keep video input local, delete/refresh within 30 days. */
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {TOPICS} from '../apps/api/src/news-domain.ts';
import {VIDEO_CHANNELS,SCD34_VIDEO_CHANNELS,fetchYouTubeEvidence,youtubeKeyConfigured} from '../apps/api/src/news-reference.ts';
import {FORUM_RULES,forumSource,readForumJson,forumReviewCandidates} from '../apps/api/src/news/forum-links.ts';
const [mode,out]=process.argv.slice(2);
assert.ok(['forum','video'].includes(mode)&&out,'Usage: node --experimental-strip-types tools/news5r-reference-review.mjs forum|video output.json');
const now=new Date(),samples=[],observations=[],seen=new Set();
const pause=()=>new Promise(resolve=>setTimeout(resolve,1000));
function add(row){if(seen.has(row.id))return;seen.add(row.id);samples.push({...row,reviewed_by:null,human_label:null,topic_label:null,temporal_label:null,label_reason:null});}
if(mode==='forum'){
 for(const rule of FORUM_RULES){
  const source=forumSource(rule);
  try{
   const rows=forumReviewCandidates(await readForumJson(source),source,now).slice(0,6);
   for(const row of rows)add({id:row.id,url:row.url,sourceKey:row.sourceKey,topic_hint:row.topic,publishedAt:row.publishedAt.toISOString(),editorialLabel:row.title});
   observations.push({key:source.key,status:'ok',count:rows.length});
  }catch(error){
   const reason=String(error).slice(0,160);observations.push({key:source.key,status:'unavailable',reason});
   if(/retry after|rate limit|HTTP (?:403|429|503)/i.test(reason))break;
  }
  await pause();
 }
}else{
 assert.ok(process.env.NEWS_YOUTUBE_PUBLIC_APPROVED==='1'&&youtubeKeyConfigured(),'BLOCKED: provider approval and YouTube credentials required');
 // Fixed registry order; select ten verified original-date videos per topic,
 // including items that current policy would reject. No classifier labels.
 const registry=[...VIDEO_CHANNELS,...SCD34_VIDEO_CHANNELS];
 let providerBlocked=false;
 for(const topic of TOPICS){
  if(providerBlocked)break;
  const channels=registry.filter(s=>s.topic===topic).slice(0,3),local=[];
  for(const source of channels){
   try{
    const batch=[];
    await fetchYouTubeEvidence(source,now,undefined,undefined,row=>batch.push(row));
    for(const row of batch.slice(0,10-local.length))local.push(row);
    observations.push({key:source.key,status:'ok'});
   }catch(error){
    // Do not output provider response, request URL or API key.
    observations.push({key:source.key,status:'unavailable'});
    if(/HTTP (?:401|403|429|503)|retry.after|quota/i.test(String(error))){providerBlocked=true;break;}
   }
   if(local.length>=10)break;
   await pause();
  }
  for(const row of local)add({id:row.id,channelId:row.channelId,sourceKey:row.sourceKey,topic_hint:row.topic,url:row.url,title:row.title,publishedAt:row.publishedAt});
 }
}
const covered=Object.fromEntries(TOPICS.map(t=>[t,samples.filter(r=>r.topic_hint===t).length]));
const ready=mode==='video'?TOPICS.every(t=>covered[t]>=10):samples.length>=24;
const packet={meta:{mode,generatedAt:now.toISOString(),deleteOrRefreshBy:new Date(+now+29*86400000).toISOString(),status:ready?'REVIEW_INPUT_READY':'REVIEW_INPUT_INCOMPLETE',reviewProtocol:'PENDING: external reviewer must inspect original link, topicality and temporal validity; not an acceptance certificate.'},observations,samples};
writeFileSync(out,JSON.stringify(packet,null,2)+'\n',{mode:0o600,flag:'wx'});
console.log('NEWS5R_REFERENCE_REVIEW '+JSON.stringify({mode,status:packet.meta.status,...(mode==='forum'?{count:samples.length,covered}:{}),noActivation:true}));
