/** Articles written by tools/news-writer. They live in the news-data branch of our own
 * repository; the site reads them, checks every field and keeps a copy in memory, so an
 * outage there only means that yesterday's list stays longer. Server side only. */
import {isNewsTopic,storySlug,type NewsLocale,type NewsTopic} from './news-public.ts';
type L={uk:string;en:string};
type Head={title:string;lead:string};
export type AutoRow={id:string;kind:'news'|'rubric';topic:NewsTopic;rubric:L|null;publishedAt:string;status:string;indexable:boolean;uk:Head;en:Head;key?:string};
export type AutoText=Head&{sections:{heading:string;paragraphs:string[]}[]};
export type AutoArticle=Omit<AutoRow,'uk'|'en'>&{uk:AutoText;en:AutoText;sources:{title:string;url:string;publisher:string}[];links:{path:string;label:L}[]};
const TTL=600_000,MAX=900_000;
const base=()=>process.env.AUTO_NEWS_BASE||'https://raw.githubusercontent.com/OverlorDDD/jyotish-studio/news-data';
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const pair=(v:unknown,max:number):v is L=>!!v&&text((v as L).uk,max)&&text((v as L).en,max);
export function validRow(r:AutoRow|null|undefined,now=Date.now()):r is AutoRow{
 return !!r&&/^[0-9a-f]{8}$/.test(r.id)&&(r.kind==='news'||r.kind==='rubric')&&isNewsTopic(r.topic)&&r.status==='live'&&typeof r.indexable==='boolean'&&
  Number.isFinite(Date.parse(r.publishedAt))&&Date.parse(r.publishedAt)<=now+3600_000&&(r.rubric===null||pair(r.rubric,80))&&
  [r.uk,r.en].every(x=>!!x&&text(x.title,130)&&text(x.lead,400));
}
/** News or an evergreen column? News is a report, a topic the owner approved or the robot chose by a reader's question, a column about a dated event (its key ends with the day)
 * or a text that names its date itself. The rest stays on the topic pages, not among the news. Rules: tools/news-writer/TOPICS.md */
export const EVENT_KEY=/^[a-z-]+:[a-z0-9-]+:(\d{4}-\d\d-\d\d)$/;
const DATED=/\b(\d{1,2} (january|february|march|april|may|june|july|august|september|october|november|december)|20[2-9]\d|new year|last evening of december)\b/i;
export const timely=(r:Pick<AutoRow,'kind'|'en'|'key'>)=>r.kind==='news'||/^(approved|own):/.test(r.key||'')||EVENT_KEY.test(r.key||'')||DATED.test(r.en.title+' '+r.en.lead);
const https=(v:string)=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}};
export function validArticle(a:AutoArticle|null|undefined,now=Date.now()):a is AutoArticle{
 return validRow(a,now)&&[a.uk,a.en].every(x=>Array.isArray(x.sections)&&x.sections.length>0&&x.sections.length<=8&&x.sections.every(s=>!!s&&text(s.heading,140)&&Array.isArray(s.paragraphs)&&s.paragraphs.length<=8&&s.paragraphs.every(p=>text(p,1600))))&&
  Array.isArray(a.sources)&&a.sources.length<=8&&a.sources.every(s=>!!s&&text(s.title,260)&&text(s.publisher,120)&&text(s.url,900)&&https(s.url))&&
  Array.isArray(a.links)&&a.links.length<=4&&a.links.every(l=>!!l&&/^[a-z0-9/-]{1,120}$/.test(l.path)&&pair(l.label,120))&&(a.kind==='rubric'||a.sources.length>=2);
}
type Hit={at:number;value:unknown};
const cache=new Map<string,Hit>();
async function read(path:string):Promise<unknown>{
 const old=cache.get(path),now=Date.now();
 if(old&&now-old.at<TTL)return old.value;
 let value:unknown=old?.value??null;
 try{
  const r=await fetch(base()+'/'+path,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(3500)});
  if(r.status===404)value=null;
  else if(r.ok){const body=await r.text();if(body.length<=MAX)value=JSON.parse(body);}
 }catch{/* keep the last good copy */}
 cache.delete(path);cache.set(path,{at:now,value});
 if(cache.size>400)cache.delete(cache.keys().next().value!);
 return value;
}
export async function fetchAutoIndex():Promise<AutoRow[]>{
 const data=await read('index.json') as {items?:AutoRow[]}|null;
 return Array.isArray(data?.items)?data.items.slice(0,400).filter(r=>validRow(r)):[];
}
export async function fetchAutoArticle(id:string):Promise<AutoArticle|null>{
 if(!/^[0-9a-f]{8}$/.test(id))return null;
 // Unknown codes are answered from the index, so made-up addresses cause no requests.
 if(!(await fetchAutoIndex()).some(r=>r.id===id))return null;
 const a=await read('articles/'+id+'.json') as AutoArticle|null;
 return validArticle(a)&&a.id===id?a:null;
}
export const approvedAutoRows=async()=>(await fetchAutoIndex()).filter(r=>r.indexable);
export const autoPath=(r:Pick<AutoRow,'id'|'uk'|'en'>,locale:NewsLocale)=>'/'+locale+'/news/'+storySlug({id:r.id,title:r.en.title,titleUk:r.uk.title,titleEn:r.en.title},locale);
