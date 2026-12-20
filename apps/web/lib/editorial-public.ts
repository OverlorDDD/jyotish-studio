/** Read-only public CMS boundary, server-side. No Prisma dependency in Next.js. */
export type Locale='uk'|'en';
export type Both={uk:string;en:string};
export type Cover={id:string;alt:Both;credit?:string};
export type EditorialDocument={title:Both;summary:Both;body:Both;cover?:Cover;safety?:Both;
 quiz?:{question:Both;choices:[Both,Both,Both];correct:0|1|2;explanation:Both}};
export type PublishedSummary={kind:'ACADEMY'|'YOGA';slug:string;topic:string;publishedAt:string;updatedAt?:string;
 document:Pick<EditorialDocument,'title'|'summary'|'cover'>};
export type PublishedContent=PublishedSummary&{document:EditorialDocument};
export const coverPath=(id:string,staff=false)=>'/api/v1/'+(staff?'editorial':'content')+'/media/'+id;
export const PARTNER_PREVIOUS='zodiac-signs-vs-constellations';
export const PARTNER_CMS='zodiac-signs-and-constellations';
export const partnerCmsExists=(items:readonly PublishedSummary[])=>items.some(item=>item.slug===PARTNER_CMS);
const origin=()=>process.env.INTERNAL_API_ORIGIN||'http://127.0.0.1:4000';
const timeout=5000;
const bilingual=(v:unknown):v is Both=>!!v&&typeof v==='object'&&typeof (v as Both).uk==='string'&&typeof (v as Both).en==='string';
function isSummary(value:unknown):value is PublishedSummary{
 if(!value||typeof value!=='object')return false;
 const item=value as Partial<PublishedSummary>;
 return (item.kind==='ACADEMY'||item.kind==='YOGA')&&
 typeof item.slug==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug)&&typeof item.topic==='string'&&
 bilingual(item.document?.title)&&bilingual(item.document?.summary)&&typeof item.publishedAt==='string';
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
   for(const entry of data.filter(isSummary)){if(entry.kind!==kind||seen.has(entry.slug))continue;seen.add(entry.slug);items.push(entry);added++;}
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
  if(!isSummary(data)||data.kind!==kind||data.slug!==slug||!bilingual((data.document as Partial<EditorialDocument>).body))return null;
  return data as PublishedContent;
 }catch{return null;}
}
