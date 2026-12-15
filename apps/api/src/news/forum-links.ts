/** Official Stack Exchange public Q&A discovery. Link-only, own editorial labels.
 * No user content, profiles, scores, answers or bodies are persisted. */
import {cleanDescription,type Topic} from '../news-domain.ts';
const H=3600000;
type Site='buddhism'|'hinduism'|'fitness'|'astronomy';
type Rule={key:string;site:Site;tag:string;topic:Topic;publisher:string;label:string;matches:RegExp};
export const FORUM_RULES:readonly Rule[]=[
 {key:'concentration',site:'buddhism',tag:'meditation-concentration',topic:'meditation',publisher:'Buddhism Stack Exchange',label:'Concentration in meditation',matches:/\b(?:concentrat\w*|focus\w*|attention|samadhi)\b/i},
 {key:'gita',site:'hinduism',tag:'bhagavad-gita',topic:'vedic',publisher:'Hinduism Stack Exchange',label:'Reading and interpreting the Bhagavad Gita',matches:/\b(?:gita|krishna|verse|chapter|commentar\w*)\b/i},
 {key:'jyotish',site:'hinduism',tag:'astrology',topic:'jyotish',publisher:'Hinduism Stack Exchange',label:'Principles of Vedic chart interpretation',matches:/\b(?:jyotish|kundali|nakshatra|lagna|vedic astrology|chart interpretation|graha|dasha)\b/i},
 {key:'yoga',site:'fitness',tag:'yoga',topic:'yoga',publisher:'Physical Fitness Stack Exchange',label:'Yoga posture and movement practice',matches:/\b(?:yoga|asana|pose|posture)\b/i},
 {key:'flexibility',site:'fitness',tag:'gymnastics',topic:'self-development',publisher:'Physical Fitness Stack Exchange',label:'Building flexibility and mobility',matches:/\b(?:flexib\w*|mobility|stretch\w*)\b/i},
 {key:'observing',site:'astronomy',tag:'amateur-observing',topic:'astronomy',publisher:'Astronomy Stack Exchange',label:'Amateur observation of the night sky',matches:/\b(?:telescope|binoculars|observ\w*|night sky|stargazing)\b/i}
];
type ForumSource={key:string;format:'forum';topic:Topic;publisher:string;id:string;interval:number};
export function forumSource(rule:Rule):ForumSource{return {key:'news4-forum:'+rule.key,format:'forum',topic:rule.topic,publisher:rule.publisher,id:rule.key,interval:6*H};}
function ruleFor(source:{key:string;id:string;topic:Topic}){
 const r=FORUM_RULES.find(r=>r.key===source.id&&source.key==='news4-forum:'+r.key&&source.topic===r.topic);
 if(!r)throw Error('Invalid forum source');return r;
}
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
const backoffError=(reason:string,seconds:number)=>Object.assign(Error(reason),{retryAfter:String(seconds)});
export function forumReviewCandidates(raw:unknown,source:{key:string;id:string;topic:Topic},now:Date){
 const rule=ruleFor(source),data=obj(raw);
 if(typeof data.backoff==='number'&&Number.isFinite(data.backoff)&&data.backoff>0)throw backoffError('Stack Exchange retry after',Math.max(1,Math.ceil(data.backoff)));
 if(data.quota_remaining===0)throw backoffError('Stack Exchange rate limit',86400);
 if(!Array.isArray(data.items)||data.error_id)throw Error('Stack Exchange invalid response');
 const rows=[];
 const seen=new Set<number>();
 for(const item of data.items.slice(0,20)){
  const q=obj(item),id=q.question_id;
  if(typeof id!=='number'||!Number.isSafeInteger(id)||id<=0||id>999999999999||seen.has(id)||q.is_answered!==true||q.closed_date!==undefined||!Array.isArray(q.tags)||!q.tags.includes(rule.tag))continue;
  if(typeof q.creation_date!=='number'||!Number.isSafeInteger(q.creation_date))continue;
  const at=new Date(q.creation_date*1000);
  if(!Number.isFinite(+at)||+at<=0||+at>+now)continue;
  const title=cleanDescription(typeof q.title==='string'?q.title:'');
  if(!rule.matches.test(title)||/\b(?:my chart|my birth|personal reading|my horoscope|injury|pain|cancer|cure|suicide|depression|medication|pregnan\w*|contortion|sex\w*)\b/i.test(title))continue;
  let u:URL;try{u=new URL(typeof q.link==='string'?q.link:'');}catch{continue;}
  if(u.origin!=='https://'+rule.site+'.stackexchange.com'||u.username||u.password||u.search||u.hash||!new RegExp('^/questions/'+id+'(?:/[^/]+)?/?$').test(u.pathname))continue;
  seen.add(id);
  rows.push({id:'forum:'+rule.site+':'+id,sourceKey:source.key,format:'forum' as const,url:u.origin+'/questions/'+id,title:rule.label,publisher:rule.publisher,topic:rule.topic,dateLabel:at.toISOString(),datePrecision:'instant' as const,publishedAt:at,checkedAt:now,expiresAt:new Date(+now+24*H)});
 }
 return rows;
}
export function parseForumLinks(raw:unknown,source:{key:string;id:string;topic:Topic},now:Date){
 const rows=forumReviewCandidates(raw,source,now);
 // At most one independently labelled question per rule; rotate, do not fake freshness.
 const offset=Math.floor(+now/(24*H));return rows.length?[rows[offset%rows.length]]:[];
}
export async function readForumJson(source:{key:string;id:string;topic:Topic},fetcher:typeof fetch=fetch):Promise<unknown>{
 const rule=ruleFor(source),url=new URL('https://api.stackexchange.com/2.3/questions');
 url.search=new URLSearchParams({site:rule.site,tagged:rule.tag,sort:'activity',order:'desc',pagesize:'20'}).toString();
 // Fixed official HTTPS host, no redirects or user-provided URL; native fetch
 // handles the API's compressed responses. Bound decompressed bytes as well.
 let response:Response;try{response=await fetcher(url,{redirect:'error',signal:AbortSignal.timeout(12000),headers:{Accept:'application/json','User-Agent':'GalaxioraNews/2.1 (+https://galaxiora.com/en/methodology)'}});}catch{throw Error('Stack Exchange transport failure');}
 if(!response.ok){const error=Object.assign(Error('Stack Exchange API HTTP '+response.status),{retryAfter:response.headers.get('retry-after')||undefined});throw error;}
 if(!response.body)throw Error('Stack Exchange missing response body');
 const reader=response.body.getReader(),chunks:Uint8Array[]=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>500000)throw Error('Stack Exchange response exceeds limit');chunks.push(value);}}
 finally{await reader.cancel().catch(()=>{});}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw Error('Stack Exchange invalid JSON');}
}
