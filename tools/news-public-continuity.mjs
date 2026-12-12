/** Independent public-only check. No secrets, cookies, DB, provider APIs or writes.
 * A bounded first-page sample cannot turn an unknown total into a zero.
 * Use after deploy to monitor the public contract, not as a substitute for browser QA. */
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const TOPICS=['jyotish','astrology','tarot','yoga','meditation','vedic','self-development','astronomy'];
const DAY=86400000,MAX_BYTES=2000000,ORIGIN='https://galaxiora.com';
const count=v=>Number.isSafeInteger(v)&&v>=0;
function inspectPage(body,topic,now){
 if(!body||!Array.isArray(body.items)||body.items.length>48||!count(body.total)||body.items.length>body.total||
  !count(body.freshness?.publisherDated24h)||body.freshness.publisherDated24h>body.total)throw Error('invalid_feed_contract');
 const rows=new Map(),seen=new Set();
 for(const item of body.items){
  if(!item||typeof item.id!=='string'||!item.id||item.id.length>160||seen.has(item.id)||item.topic!==topic||
   !['own','news','magazine','brand'].includes(item.sourceKind)||!['published','observed'].includes(item.publishedAccuracy)||
   !Number.isFinite(Date.parse(item.publishedAt)))throw Error('invalid_feed_item');
  seen.add(item.id);
  const at=Date.parse(item.publishedAt);
  if(item.sourceKind!=='own'&&item.publishedAccuracy==='published'&&!item.portalPublishedAt&&item.contentKind!=='evergreen'&&at>=now-DAY&&at<=now)rows.set(item.id,at);
 }
 const complete=body.items.length===body.total||rows.size===body.freshness.publisherDated24h;
 const scan=Date.parse(body.lastScan?.createdAt||'');
 return {rows,complete,scan:Number.isFinite(scan)&&scan<=now?scan:null};
}
async function readBounded(url,fetcher){
 const res=await fetcher(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),headers:{Accept:'application/json'}});
 if(!res.ok)throw Error('http_'+res.status);
 if(!/application\/json/i.test(res.headers.get('content-type')||'')||Number(res.headers.get('content-length')||0)>MAX_BYTES||!res.body)throw Error('invalid_response');
 const reader=res.body.getReader(),chunks=[];let total=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_BYTES)throw Error('response_too_large');chunks.push(Buffer.from(value));}}
 finally{await reader.cancel().catch(()=>{});}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw Error('invalid_json');}
}
export async function probePublicContinuity(fetcher=fetch,{now=new Date(),pause=()=>new Promise(r=>setTimeout(r,250))}={}){
 const at=+now,topics=[];
 for(const topic of TOPICS){
  const locales={};
  for(const lang of ['uk','en']){
   const query=new URLSearchParams({topic,lang,scope:'portal',sort:'latest',limit:'48'});
   try{locales[lang]={status:'ok',...inspectPage(await readBounded(ORIGIN+'/api/v1/news/feed?'+query,fetcher),topic,at)};}
   catch(e){const reason=String(e?.message||'');locales[lang]={status:'error',reason:/^(?:http_\d{3}|invalid_[a-z_]+|response_too_large)$/.test(reason)?reason:'transport_error'};}
   await pause();
  }
  const u=locales.uk,e=locales.en,available=u.status==='ok'&&e.status==='ok';
  const evidence=available?[...u.rows].filter(([id,date])=>e.rows.get(id)===date).map(([id,date])=>({id:createHash('sha256').update(id).digest('hex'),publishedAt:new Date(date).toISOString()})):null;
  const matches=evidence===null?null:evidence.length;
  const conflicts=available?[...u.rows].filter(([id,date])=>e.rows.has(id)&&e.rows.get(id)!==date).length:null;
  const complete=available&&u.complete&&e.complete&&conflicts===0;
  const scan=available&&u.scan!==null&&e.scan!==null?Math.min(u.scan,e.scan):null;
  const state=!available?'unavailable':scan===null?'scan_unknown':at-scan>45*60000?'scan_stale':conflicts?'metadata_conflict':matches>=5?'target_met':complete?'below_target':'unknown_truncated';
  topics.push({topic,state,bilingualLowerBound:matches,bilingualExact:complete?matches:null,evidence,scanAgeMinutes:scan===null?null:Math.floor((at-scan)/60000),locales:Object.fromEntries(Object.entries(locales).map(([lang,v])=>[lang,v.status==='ok'?{status:v.status,freshSample:v.rows.size,complete:v.complete}:{status:v.status,reason:v.reason}]))});
 }
 const valid=topics.every(t=>t.bilingualLowerBound!==null);
 return {version:2,generatedAt:now.toISOString(),scope:'Anonymous category latest, first 48 per locale, original publisher dates only; exact only when complete; no third-party references counted.',topics,bilingualLowerBound:valid?topics.reduce((n,t)=>n+t.bilingualLowerBound,0):null,bilingualExact:topics.every(t=>t.bilingualExact!==null)?topics.reduce((n,t)=>n+t.bilingualExact,0):null,needsAttention:topics.some(t=>t.state!=='target_met')};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const result=await probePublicContinuity();console.log(JSON.stringify(result,null,2));
 if(process.argv.includes('--enforce')&&result.needsAttention)process.exitCode=1;
}
