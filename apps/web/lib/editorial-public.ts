/** Read-only public CMS boundary, server-side. No Prisma dependency in Next.js. */
export type Locale='uk'|'en';
export type Both={uk:string;en:string};
export type Cover={id:string;alt:Both;credit?:string};
/** A signed article belongs to the blog, an unsigned one to GalaxiPedia. */
export type ArticleAuthor={name:string;about?:string};
export type EditorialDocument={author?:ArticleAuthor;title:Both;summary:Both;body:Both;cover?:Cover;safety?:Both;
 quiz?:{question:Both;choices:[Both,Both,Both];correct:0|1|2;explanation:Both}};
export type PublishedSummary={kind:'ACADEMY'|'YOGA';slug:string;topic:string;publishedAt:string;updatedAt?:string;
 /** Languages the article is written in. Texts of the other language are empty strings. */
 languages:Locale[];
 document:Pick<EditorialDocument,'title'|'summary'|'cover'|'author'>};
export type PublishedContent=PublishedSummary&{document:EditorialDocument};
export const coverPath=(id:string,staff=false)=>'/api/v1/'+(staff?'editorial':'content')+'/media/'+id;
export const PARTNER_PREVIOUS='zodiac-signs-vs-constellations';
export const PARTNER_CMS='zodiac-signs-and-constellations';
export const partnerCmsExists=(items:readonly PublishedSummary[])=>items.some(item=>item.slug===PARTNER_CMS);
const origin=()=>process.env.INTERNAL_API_ORIGIN||'http://127.0.0.1:4000';
const timeout=5000;
const LOCALES=['uk','en'] as const;
const languagesOf=(v:unknown):Locale[]=>v&&typeof v==='object'?LOCALES.filter(l=>{const x=(v as Partial<Both>)[l];return typeof x==='string'&&!!x.trim();}):[];
/** The stored document leaves a missing language out; components get an empty string instead. */
export function fillLanguages<T>(value:T):T{
 if(Array.isArray(value))return value.map(fillLanguages) as T;
 if(!value||typeof value!=='object')return value;
 const o=value as Record<string,unknown>,keys=Object.keys(o);
 if(keys.length&&keys.every(k=>k==='uk'||k==='en'))return {uk:'',en:'',...o} as T;
 return Object.fromEntries(keys.map(k=>[k,fillLanguages(o[k])])) as T;
}
const read=<T extends PublishedSummary>(raw:T):T=>({...raw,languages:languagesOf(raw.document.title),document:fillLanguages(raw.document)});
export const entryBase=(entry:Pick<PublishedSummary,'kind'|'document'>)=>entry.kind==='YOGA'?'yoga':entry.document.author?'blog':'pedia';
export const entryPath=(entry:PublishedSummary,locale:Locale)=>'/'+locale+'/'+entryBase(entry)+'/'+entry.slug;
/** Unsigned materials that exist in this language. */
export const libraryItems=(items:readonly PublishedSummary[],locale:Locale)=>items.filter(x=>!x.document.author&&x.languages.includes(locale));
export const blogItems=(items:readonly PublishedSummary[],locale:Locale)=>items.filter(x=>!!x.document.author&&x.languages.includes(locale));
/** hreflang only for the languages that exist. */
export function entryAlternates(entry:PublishedSummary,locale:Locale){
 const languages:Record<string,string>=Object.fromEntries(entry.languages.map(l=>[l,entryPath(entry,l)]));
 if(entry.languages.length>1)languages['x-default']=entryPath(entry,'en');
 return {canonical:entryPath(entry,locale),languages};
}
function isSummary(value:unknown):value is PublishedSummary{
 if(!value||typeof value!=='object')return false;
 const item=value as Partial<PublishedSummary>;
 return (item.kind==='ACADEMY'||item.kind==='YOGA')&&
 typeof item.slug==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug)&&typeof item.topic==='string'&&
 languagesOf(item.document?.title).length>0&&languagesOf(item.document?.title).every(l=>languagesOf(item.document?.summary).includes(l))&&
 (item.document?.author===undefined||typeof item.document.author?.name==='string')&&typeof item.publishedAt==='string';
}
export async function publishedList(kind:'ACADEMY'|'YOGA'):Promise<PublishedSummary[]>{
 const items:PublishedSummary[]=[],seen=new Set<string>();
 try{
  for(let page=0;;page++){
   const res=await fetch(origin()+'/api/v1/content?kind='+kind+'&summary=1&page='+page,{cache:'no-store',signal:AbortSignal.timeout(timeout)});
   if(!res.ok)break;
   const data:unknown=await res.json();
   if(!Array.isArray(data))break;
   let added=0;
   for(const entry of data.filter(isSummary)){if(entry.kind!==kind||seen.has(entry.slug))continue;seen.add(entry.slug);items.push(read(entry));added++;}
   // Stop on an old API ignoring pagination as well as an ordinary end of list.
   if(data.length<100||added===0)break;
  }
 }catch{/* Existing public static library remains available on temporary API failure. */}
 return items;
}
export async function publishedDetail(kind:'ACADEMY'|'YOGA',slug:string):Promise<PublishedContent|null>{
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||slug.length>80)return null;
 try{
  const res=await fetch(origin()+'/api/v1/content/'+kind+'/'+slug,{cache:'no-store',signal:AbortSignal.timeout(timeout)});
  if(!res.ok)return null;
  const data:unknown=await res.json();
  if(!isSummary(data)||data.kind!==kind||data.slug!==slug||!languagesOf(data.document.title).every(l=>languagesOf((data.document as Partial<EditorialDocument>).body).includes(l)))return null;
  return read(data as PublishedContent);
 }catch{return null;}
}
