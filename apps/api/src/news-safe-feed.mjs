/** Read-only public RSS adapter shared by qualification and explicitly approved runtime feeds. Strict first-pass policy: HTTPS/public IPv4 only,
 * DNS address pinned to TLS connection, no credentials, redirects only same
 * normalized hostname, fail closed on unreadable robots. Not a generic crawler. */
import {Resolver} from 'node:dns/promises';
import {request} from 'node:https';
import {isIP} from 'node:net';
const UA='GalaxioraNews/2.1 (+https://galaxiora.com/en/methodology)';
const MAX=1500000;
export function publicV4(ip){
 if(isIP(ip)!==4)return false;
 const [a,b,c]=ip.split('.').map(Number);
 return !(a===0||a===10||a===127||a>=224||a===100&&b>=64&&b<=127||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&(b===168||b===0&&(c===0||c===2)||b===88&&c===99)||a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113||ip==='168.63.129.16');
}
function endpoint(raw){
 const u=new URL(raw);
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||!/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(u.hostname))throw Error('unsafe endpoint');
 return u;
}
export async function pinnedGet(raw,{maxBytes=MAX,accept='application/rss+xml, application/atom+xml, application/xml, text/xml',deadlineMs=Date.now()+15000}={}){
 const u=endpoint(raw);
 const remaining=()=>{const ms=deadlineMs-Date.now();if(ms<=0)throw Error('source deadline exceeded');return ms;};
 const dns=new Resolver({timeout:Math.max(1,Math.min(3000,remaining())),tries:1});
 const addresses=await dns.resolve4(u.hostname);
 if(!addresses.length||addresses.some(ip=>!publicV4(ip)))throw Error('non-public DNS address');
 return await new Promise((resolve,reject)=>{
  const req=request({protocol:'https:',hostname:u.hostname,port:443,path:u.pathname+u.search,method:'GET',family:4,autoSelectFamily:false,agent:false,
   lookup:(_host,_opts,cb)=>cb(null,addresses[0],4),signal:AbortSignal.timeout(Math.max(1,Math.min(10000,remaining()))),
   headers:{'User-Agent':UA,Accept:accept,'Accept-Encoding':'identity'}},res=>{
   const status=res.statusCode??0,headers=res.headers;
   if(status!==200){res.destroy();resolve({status,headers,body:''});return;}
   if(Number(headers['content-length']||0)>maxBytes||headers['content-encoding']&&headers['content-encoding']!=='identity'){
    res.destroy();reject(Error('body too large or compressed'));return;
   }
   let n=0;const chunks=[];
   res.on('data',buf=>{n+=buf.length;if(n>maxBytes){res.destroy(Error('body exceeds limit'));return;}chunks.push(buf);});
   res.on('error',reject);res.on('aborted',()=>reject(Error('response aborted')));
   res.on('end',()=>resolve({status,headers,body:Buffer.concat(chunks).toString('utf8')}));
  });
  req.on('error',reject);req.end();
 });
}
export function robotsPolicy(body,path){
 // Conservative robots parser for the explicitly listed probe. Select the
 // exact GalaxioraNews group(s), otherwise wildcard. Refuse unhandled rules.
 if(typeof body!=='string'||body.length>512000||/<html|<!doctype html/i.test(body))return {allowed:false,delayMs:0};
 const groups=[];let group={agents:[],rules:[],delay:0},hasRules=false;
 const push=()=>{if(group.agents.length)groups.push(group);group={agents:[],rules:[],delay:0};hasRules=false;};
 for(const line of body.split(/\r?\n/)){
  const s=line.replace(/#.*$/,'').trim(),m=s.match(/^([a-z-]+)\s*:\s*(.*)$/i);if(!m)continue;
  const key=m[1].toLowerCase(),value=m[2].trim();
  if(key==='user-agent'){if(hasRules)push();group.agents.push(value.toLowerCase());continue;}
  if(!group.agents.length)continue;
  if(key==='allow'||key==='disallow'){hasRules=true;if(value)group.rules.push({allow:key==='allow',value});}
  if(key==='crawl-delay'){hasRules=true;const n=Number(value);group.delay=Number.isFinite(n)&&n>=0?Math.max(group.delay,n*1000):Infinity;}
 }
 push();
 const named=groups.filter(g=>g.agents.some(a=>a!=='*'&&a&&'galaxioranews'.startsWith(a)));
 const specificity=named.length?Math.max(...named.flatMap(g=>g.agents.filter(a=>a!=='*'&&'galaxioranews'.startsWith(a)).map(a=>a.length))):0;
 const selected=named.length?named.filter(g=>g.agents.some(a=>a.length===specificity&&'galaxioranews'.startsWith(a))):groups.filter(g=>g.agents.includes('*'));
 let best=null,delayMs=0;
 for(const g of selected){delayMs=Math.max(delayMs,g.delay);for(const rule of g.rules){
  // Encoded/non-ASCII matching is deliberately not implemented: do not probe an ambiguous rule.
  if(/%|[^\x20-\x7e]/.test(rule.value+path)||!rule.value.startsWith('/'))return {allowed:false,delayMs};
  const end=rule.value.endsWith('$'),raw=end?rule.value.slice(0,-1):rule.value;
  const rx='^'+raw.split('*').map(s=>s.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g,'\\$&')).join('.*')+(end?'$':'');
  if(!new RegExp(rx).test(path))continue;
  const length=raw.replace(/\*/g,'').length;
  if(!best||length>best.length||length===best.length&&rule.allow)best={length,allow:rule.allow};
 }}
 return {allowed:best?.allow??true,delayMs};
}
export async function probeFeed(raw,get=pinnedGet,sleep=ms=>new Promise(r=>setTimeout(r,ms))){
 const original=endpoint(raw),host=u=>u.hostname.replace(/^www\./i,'').toLowerCase(),robots=new Map();
 let u=original;const deadlineMs=Date.now()+25000;
 for(let hop=0;hop<=2;hop++){
  if(Date.now()>=deadlineMs)throw Error('source deadline exceeded');
  if(!robots.has(u.origin)){
   const r=await get(u.origin+'/robots.txt',{maxBytes:512000,accept:'text/plain',deadlineMs});
   if(r.status===404||r.status===410)robots.set(u.origin,'');
   else if(r.status===200)robots.set(u.origin,r.body);
   else throw Error('robots HTTP '+r.status);
  }
  const rule=robotsPolicy(robots.get(u.origin),u.pathname+u.search);
  if(!rule.allowed)throw Error('robots disallowed or ambiguous');
  if(rule.delayMs>5000||Date.now()+rule.delayMs>=deadlineMs)throw Error('robots crawl-delay requires deferred probe');
  if(rule.delayMs>0)await sleep(rule.delayMs);
  const r=await get(u.href,{deadlineMs});
  if(r.status>=300&&r.status<400&&r.status!==304){
   if(hop===2||typeof r.headers.location!=='string')throw Error('redirect limit');
   const next=endpoint(new URL(r.headers.location,u).href);
   if(host(next)!==host(original))throw Error('cross-site redirect refused');
   u=next;continue;
  }
  if(r.status!==200)throw Error('feed HTTP '+r.status);
  if(!/<(?:rss|feed|rdf:RDF)(?:\s|>)/i.test(r.body)||!/<\/(?:rss|feed|rdf:RDF)\s*>/i.test(r.body)||/<!DOCTYPE|<!ENTITY/i.test(r.body))throw Error('invalid or unsafe feed XML');
  return {xml:r.body,finalUrl:u.href};
 }
 throw Error('redirect limit');
}
