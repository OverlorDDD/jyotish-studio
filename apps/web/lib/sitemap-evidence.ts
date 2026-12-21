import {SIGNS,addDays,hubPath,kyivToday,signPath,type HoroSystem} from './horoscope-signs.ts';
import {fetchAll} from './horoscope-v3.ts';
import {isOwn,newsTitle,storySlug,type NewsItem,type NewsLocale} from './news-public.ts';
import {composeSkyArticle} from './news-sky.ts';

// Kyiv's publication boundary, never the sitemap request time or forecast target.
// Derive the offset at the *start* of the day (it can change later that day).
export function editionStart(date:string){
 const zero=Date.parse(date+'T00:00:00Z');
 if(!Number.isFinite(zero))return;
 const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Kyiv',hour:'2-digit',hourCycle:'h23'}).format(zero));
 const start=zero-hour*3600000;
 if(kyivToday(new Date(start))!==date || kyivToday(new Date(start-1))===date)return;
 return new Date(start).toISOString();
}
export function validInstant(value:string|undefined,now:number){
 const ts=Date.parse(value||'');
 return Number.isFinite(ts)&&ts<=now?new Date(ts).toISOString():undefined;
}

type Load=(system:HoroSystem,date:string,timeout:number)=>ReturnType<typeof fetchAll>;
export async function dailySignals(day:string,load:Load=fetchAll){
 const dates=new Map<string,string>(),stamp=editionStart(day);
 if(!stamp)return dates;
 const systems=['western','vedic'] as const;
 await Promise.all(systems.flatMap(system=>(['today','tomorrow'] as const).map(async period=>{
  const target=period==='today'?day:addDays(day,1);
  const data=await load(system,target,2200).catch(()=>null);
  if(!data||data.system!==system||data.date!==target||!Array.isArray(data.signs)||data.signs.length!==12)return;
  for(const locale of ['uk','en'] as const){
   const complete=SIGNS.every((s,i)=>{
    const r=data.signs[i];
    return r?.system===system&&r.sign===s.n&&r.date===target&&
     typeof r.headline?.[locale]==='string'&&r.headline[locale].trim()&&
     typeof r.intro?.[locale]==='string'&&r.intro[locale].trim();
   });
   if(!complete)continue;
   if(period==='today')dates.set(hubPath(locale,system),stamp);
   for(const s of SIGNS)dates.set(signPath(locale,system,s.slug,period),stamp);
  }
 })));
 return dates;
}

// Coalesce concurrent reads. Cache only the compact evidence, not forecasts.
// A new Kyiv day always bypasses the previous entry, even within its TTL.
export function signalCache(load:Load=fetchAll){
 let saved:{day:string;until:number;pending:ReturnType<typeof dailySignals>}|undefined;
 return (at:Date)=>{
  const day=kyivToday(at),now=at.getTime();
  if(saved&&saved.day===day&&now<saved.until)return saved.pending;
  const pending=dailySignals(day,load);
  saved={day,until:now+300000,pending};
  return pending;
 };
}

// Only cross-link localized editions that independently made it into the feed.
// News slugs differ across languages. A title match is not an identity check.
export function storyEntries(base:string,uk:NewsItem[],en:NewsItem[],now:number){
 type Edition={url:string;lastModified:string};
 const pairs=new Map<string,Partial<Record<NewsLocale,Edition>>>();
 for(const [l,items] of [['uk',uk],['en',en]] as const){
  for(const i of items){
   const published=validInstant(i.publishedAt,now);
   const modified=validInstant(i.portalPublishedAt||i.publishedAt,now);
   if(!published||!modified||!isOwn(i)||!(/^[a-f0-9]{8}/i.test(i.id)))continue;
   const title=(i.event?composeSkyArticle(i.event)?.headline[l]:null)||newsTitle(i,l);
   if(!title?.trim())continue;
   const pair=pairs.get(i.id)||{};
   pair[l]={url:base+'/'+l+'/news/'+storySlug(i,l),lastModified:modified};
   pairs.set(i.id,pair);
  }
 }
 return Array.from(pairs.values()).flatMap(pair=>{
  const languages:Record<string,string>={};
  if(pair.uk)languages.uk=pair.uk.url;
  if(pair.en){languages.en=pair.en.url;languages['x-default']=pair.en.url;}
  return Object.values(pair).map(entry=>({...entry,alternates:{languages}}));
 });
}
