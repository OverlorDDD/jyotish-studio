/** Reads our own articles from the news-data branch: the whole index with drafts, and single texts.
 * Read only, no key. An outage keeps the last good copy. */
import type {BranchArticle,BranchRow} from './news-desk-domain.ts';
const TTL=300_000,MAX=900_000,cache=new Map<string,{at:number;value:unknown}>();
const base=()=>process.env.AUTO_NEWS_BASE||'https://raw.githubusercontent.com/OverlorDDD/jyotish-studio/news-data';
async function read(path:string):Promise<unknown>{
 const old=cache.get(path),now=Date.now();
 if(old&&now-old.at<TTL)return old.value;
 let value=old?.value??null,at=now;
 try{
  const r=await fetch(base()+'/'+path,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(3500)});
  if(r.ok){const body=await r.text();if(body.length<=MAX)value=JSON.parse(body);}
  else if(r.status!==404)at=now-TTL+30_000;
 }catch{at=now-TTL+30_000;}
 cache.delete(path);cache.set(path,{at,value});
 if(cache.size>200)cache.delete(cache.keys().next().value!);
 return value;
}
const head=(v:unknown)=>!!v&&typeof (v as {title?:unknown}).title==='string'&&typeof (v as {lead?:unknown}).lead==='string';
const row=(r:BranchRow|null|undefined):r is BranchRow=>!!r&&/^[0-9a-f]{8}$/.test(r.id)&&typeof r.topic==='string'&&typeof r.status==='string'&&typeof r.indexable==='boolean'&&Number.isFinite(Date.parse(r.publishedAt))&&head(r.uk)&&head(r.en);
export async function branchIndex():Promise<Map<string,BranchRow>>{
 const data=await read('index.json') as {items?:BranchRow[]}|null;
 return new Map((Array.isArray(data?.items)?data.items.slice(0,1000):[]).filter(row).map(r=>[r.id,r]));
}
export async function branchArticle(id:string):Promise<BranchArticle|null>{
 if(!/^[0-9a-f]{8}$/.test(id))return null;
 const a=await read('articles/'+id+'.json') as BranchArticle|null;
 return row(a)&&a.id===id&&[a.uk,a.en].every(x=>Array.isArray(x.sections))&&Array.isArray(a.sources)&&Array.isArray(a.links)?a:null;
}
