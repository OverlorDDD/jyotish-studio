/** Titles of our own published articles (branch news-data), so their reads can be counted and named.
 * Same address and rules as apps/web/lib/auto-news.ts; an outage keeps the last good list. */
export type OwnStory={uk:string;en:string};
const TTL=600_000,MAX=900_000;
let at=0,stories=new Map<string,OwnStory>(),loading:Promise<void>|null=null;
const title=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=130;
export function parseOwnStories(data:unknown):Map<string,OwnStory>{
 const items=(data as {items?:unknown}|null)?.items,out=new Map<string,OwnStory>();
 if(!Array.isArray(items))return out;
 for(const r of items.slice(0,400)){
  if(r&&typeof r==='object'&&/^[0-9a-f]{8}$/.test(r.id)&&r.status==='live'&&title(r.uk?.title)&&title(r.en?.title))out.set(r.id,{uk:r.uk.title,en:r.en.title});
 }
 return out;
}
export async function ownStories(load:typeof fetch=fetch,now=Date.now()):Promise<Map<string,OwnStory>>{
 if(at&&now-at<TTL)return stories;
 loading??=(async()=>{
  try{
   const r=await load((process.env.AUTO_NEWS_BASE||'https://raw.githubusercontent.com/OverlorDDD/jyotish-studio/news-data')+'/index.json',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(3500)});
   if(r.ok){const body=await r.text();if(body.length<=MAX){const next=parseOwnStories(JSON.parse(body));if(next.size)stories=next;}}
  }catch{/* keep the last good list */}
  at=now;
 })().finally(()=>{loading=null;});
 await loading;
 return stories;
}
