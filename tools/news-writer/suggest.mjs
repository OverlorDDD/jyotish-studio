/** Material for the next ten topics of one category: fresh reports and near events. It writes and publishes nothing.
 * node --experimental-strip-types tools/news-writer/suggest.mjs <topic> [news-data dir] */
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {TOPICS,FEEDS,feedRows,siteRows,normalize,cluster,pick} from './leads.mjs';
import {getText} from './facts.mjs';
import {worldIndex,SUBJECT} from './world.mjs';
import {occasions,covered} from './topics.mjs';
/** Reports of the last three days on one subject, grouped by event. */
export async function findLeads(topic,now,{index=worldIndex,get=getText,log=console.log}={}){
 const rows=(await index(now).catch(e=>(log('world index unavailable ('+e.message.slice(0,60)+')'),[]))).filter(r=>SUBJECT[topic].test(r.title));
 try{rows.push(...siteRows(JSON.parse(await get('https://galaxiora.com/api/v1/news/feed?'+new URLSearchParams({scope:'all',sort:'latest',lang:'en',limit:'48',topic}),{accept:'application/json'}))));}catch(e){log(topic+': own source list unavailable ('+e.message.slice(0,60)+')');}
 for(const feed of FEEDS[topic]||[]){try{rows.push(...feedRows(await get(feed,{accept:'application/rss+xml, application/atom+xml, application/xml'})));}catch(e){log(topic+': '+new URL(feed).hostname+' unavailable ('+e.message.slice(0,60)+')');}}
 return cluster(normalize(rows,topic,now));
}
export async function suggest(topic,now,{items=[],...opt}={}){
 const recent=items.map(i=>({title:i.en.title,lead:i.en.lead,urls:i.urls,at:i.publishedAt})),date=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Kyiv'}).format(now);
 return {reports:pick(await findLeads(topic,now,opt),recent,now).slice(0,10).map(g=>({title:g.title,sources:g.items.slice(0,5).map(i=>({title:i.title,url:i.url,publisher:i.publisher,publishedAt:new Date(i.at).toISOString()}))})),
  events:occasions(topic,date).filter(o=>!covered(o,items,now)).map(o=>({date:o.date,why:o.why}))};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [topic,dir]=process.argv.slice(2);if(!TOPICS.includes(topic)){console.error('Topic: '+TOPICS.join(', '));process.exit(2);}
 const p=dir&&join(dir,'index.json');
 console.log(JSON.stringify(await suggest(topic,Date.now(),{items:p&&existsSync(p)?JSON.parse(readFileSync(p,'utf8')).items:[],log:console.error}),null,1));
}
