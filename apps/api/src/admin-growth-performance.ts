import {readGoogleReportingToken} from './admin-ga4-realtime.ts';
import {alpha2} from './country-codes.ts';
type Days=7|30;
type MetricRow={keys?:string[];clicks?:number;impressions?:number;ctr?:number;position?:number};
type GaRow={dimensionValues?:{value?:string}[];metricValues?:{value?:string}[]};
const dateShift=(day:string,n:number)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const dateIn=(zone:string)=>{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const value=(kind:string)=>parts.find(p=>p.type===kind)?.value;return value('year')+'-'+value('month')+'-'+value('day');};
const dateValid=(d:unknown):d is string=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'));
const number=(v:unknown)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw Error('Invalid report metric');return v;};
const count=(v:unknown)=>{const n=number(v);if(!Number.isSafeInteger(n))throw Error('Invalid count');return n;};
const status=(provider:string,state:'unavailable'|'not_configured'|'no_data',reason:string)=>({provider,status:state,reason,generatedAt:new Date().toISOString()});
async function report(url:string,bearer:string,body:object){
 const r=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+bearer,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('HTTP_'+r.status);
 return await r.json();
}
export function parseSearchRows(rows:MetricRow[],start:string,end:string){
 const seen=new Set<string>();
 return rows.map(r=>{const date=r.keys?.[0];if(!dateValid(date)||date<start||date>end||seen.has(date))throw Error('Invalid search date');seen.add(date);const clicks=count(r.clicks),impressions=count(r.impressions),position=number(r.position);if(clicks>impressions)throw Error('Invalid search counts');return {date,clicks,impressions,position:impressions?position:null,ctr:impressions?clicks/impressions:null};}).sort((a,b)=>a.date.localeCompare(b.date));
}
export const NEWS_PAGE_FILTER={groupType:'and',filters:[{dimension:'page',operator:'includingRegex',expression:'^https://galaxiora[.]com/(uk|en)/news(/|$)'}]};
const newsCategories=['jyotish','astrology','tarot','yoga','meditation','vedic','self-development','astronomy'];
export function newsPageSample(rows:MetricRow[]){
 const pages=rows.flatMap(r=>{try{
  const u=new URL(r.keys?.[0]||'');if(u.origin!=='https://galaxiora.com'||u.search||u.hash||!/^\/(uk|en)\/news(?:\/|$)/.test(u.pathname))return [];
  const clicks=count(r.clicks),impressions=count(r.impressions);if(clicks>impressions)return [];
  const parts=u.pathname.split('/');const category=newsCategories.includes(parts[3]||'')?parts[3]:'other';
  return [{path:u.pathname,language:parts[1],category,clicks,impressions,position:impressions?number(r.position):null}];
 }catch{return [];}});
 const buckets=(key:'language'|'category')=>Object.entries(pages.reduce((m,p)=>{const k=p[key]||'other',v=m[k]??={clicks:0,impressions:0};v.clicks+=p.clicks;v.impressions+=p.impressions;return m;},{} as Record<string,{clicks:number;impressions:number}>)).map(([key,v])=>({key,...v}));
 return {sampled:pages.length,pages:pages.sort((a,b)=>b.clicks-a.clicks||b.impressions-a.impressions).slice(0,5),byLanguage:buckets('language'),byCategory:buckets('category')};
}
/** Search Console may omit rows on a successful empty response. Preserve
 * unavailable requests as null and report only observed, disclosed queries. */
export function newsQueryEvidence(current:MetricRow[]|null,previous:MetricRow[]|null){
 const collect=(rows:MetricRow[]|null)=>{
  if(rows===null)return null;
  const out=new Map<string,{query:string;impressions:number;clicks:number}>();
  for(const row of rows){const query=row.keys?.[0];if(typeof query!=='string'||!query.trim())continue;
   try{const impressions=count(row.impressions),clicks=count(row.clicks);if(!impressions||clicks>impressions)continue;
    if(!out.has(query))out.set(query,{query,impressions,clicks});}catch{}
  }
  return out;
 };
 const a=collect(current),b=collect(previous);
 const added=a&&b?[...a.values()].filter(r=>!b.has(r.query)).sort((x,y)=>y.impressions-x.impressions||x.query.localeCompare(y.query)):null;
 return {newQueries:added?.slice(0,10)??null,querySample:{current:a?.size??null,previous:b?.size??null,newlyObserved:added?.length??null,limit:1000,
  mayBeTruncated:(current?.length??0)>=1000||(previous?.length??0)>=1000}};
}
export type CountryRow={country:string|null;value:number;clicks?:number};
/** Country totals as Google reports them. Null means the request failed; an empty list means no rows. */
export function searchCountries(rows:MetricRow[]):CountryRow[]{
 return rows.flatMap(r=>{try{const clicks=count(r.clicks),value=count(r.impressions);return value||clicks?[{country:alpha2(r.keys?.[0]),value,clicks}]:[];}catch{return [];}}).sort((a,b)=>(b.clicks-a.clicks)||(b.value-a.value));
}
export function gaCountries(rows:GaRow[]|undefined):CountryRow[]{
 return (rows??[]).flatMap(r=>{const id=r.dimensionValues?.[0]?.value||'',raw=r.metricValues?.[0]?.value||'';if(!/^\d+$/.test(raw)||raw==='0')return [];return [{country:/^[A-Z]{2}$/.test(id)?id:null,value:Number(raw)}];}).sort((a,b)=>b.value-a.value);
}
async function newsSearch(endpoint:string,bearer:string,from:string,end:string,prevStart:string,prevEnd:string,today:string){
 const query=(startDate:string,endDate:string,dimensions:string[]=[],dataState='final',rowLimit=1000)=>report(endpoint,bearer,{startDate,endDate,dimensions,dataState,type:'web',aggregationType:'auto',dimensionFilterGroups:[NEWS_PAGE_FILTER],rowLimit});
 const result=await Promise.allSettled([query(from,end),query(prevStart,prevEnd),query(from,end,['date']),query(from,end,['page']),query(from,end,['query']),query(prevStart,prevEnd,['query']),query(today,today,['date'],'all')]);
 const rows=(i:number):MetricRow[]|null=>{const x=result[i];return x?.status==='fulfilled'&&x.value&&typeof x.value==='object'?(Array.isArray(x.value.rows)?x.value.rows:x.value.rows==null?[]:null):null;};
 const totals=(i:number)=>{try{const r=rows(i)?.[0];if(!r)return null;const clicks=count(r.clicks),impressions=count(r.impressions);if(clicks>impressions)return null;return {clicks,impressions,ctr:impressions?clicks/impressions:null,position:impressions?number(r.position):null};}catch{return null;}};
 const queryEvidence=newsQueryEvidence(rows(4),rows(5));
 let daily:ReturnType<typeof parseSearchRows>|null=null,live:ReturnType<typeof parseSearchRows>[number]|null=null;
 try{if(rows(2))daily=parseSearchRows(rows(2)!,from,end);}catch{}
 try{if(rows(6))live=parseSearchRows(rows(6)!,today,today)[0]||null;}catch{}
 return {start:from,end,previousStart:prevStart,previousEnd:prevEnd,totals:totals(0),previous:totals(1),daily,live,sample:rows(3)?newsPageSample(rows(3)!):null,...queryEvidence};
}
async function search(days:Days){
 const provider='google_search_console',key=process.env.GSC_SERVICE_ACCOUNT_KEY_FILE||process.env.GA4_SERVICE_ACCOUNT_KEY_FILE;
 const site=process.env.GSC_SITE_URL?.trim()||'sc-domain:galaxiora.com';
 if(!key)return status(provider,'not_configured','connect_search_console');
 if(!key.startsWith('/')||site!=='sc-domain:galaxiora.com')return status(provider,'unavailable','invalid_search_configuration');
 try{
  const bearer=await readGoogleReportingToken(key,'https://www.googleapis.com/auth/webmasters.readonly');
  const endpoint='https://www.googleapis.com/webmasters/v3/sites/'+encodeURIComponent(site)+'/searchAnalytics/query';
  const today=dateIn('America/Los_Angeles'),start=dateShift(today,-(days+15));
  const raw=await report(endpoint,bearer,{startDate:start,endDate:today,dimensions:['date'],type:'web',dataState:'final',rowLimit:100});
  const rows=parseSearchRows(raw.rows??[],start,today);
  let live:null|{date:string;clicks:number;impressions:number}=null;
  try{const fresh=await report(endpoint,bearer,{startDate:today,endDate:today,dimensions:['date'],type:'web',dataState:'all',rowLimit:1});const row=parseSearchRows(fresh.rows??[],today,today)[0];if(row)live={date:row.date,clicks:row.clicks,impressions:row.impressions};}catch{}
  const end=rows.at(-1)?.date;if(!end)return {...status(provider,'no_data','no_finalized_search_rows'),live};
  const from=dateShift(end,1-days),daily=rows.filter(r=>r.date>=from);
  // Query property-level totals separately, not a sum of page/query rows.
  const totals=await report(endpoint,bearer,{startDate:from,endDate:end,type:'web',dataState:'final'});
  const row=totals.rows?.[0];if(!row)return status(provider,'no_data','no_finalized_search_totals');
  const clicks=count(row.clicks),impressions=count(row.impressions),position=number(row.position);
  const prevEnd=dateShift(from,-1),prevStart=dateShift(prevEnd,1-days);
  let comparison:null|{start:string;end:string;clicks:number;impressions:number;ctr:number|null;position:number|null}=null;
  try{const previous=await report(endpoint,bearer,{startDate:prevStart,endDate:prevEnd,type:'web',dataState:'final'});const p=previous.rows?.[0];if(p){const c=count(p.clicks),i=count(p.impressions);comparison={start:prevStart,end:prevEnd,clicks:c,impressions:i,ctr:i?c/i:null,position:i?number(p.position):null};}}catch{}
  let topPages:null|{sampled:number;rows:{path:string;clicks:number;impressions:number;ctr:number;position:number}[];opportunities:{path:string;clicks:number;impressions:number;ctr:number;position:number}[]}=null;
  try{
   const raw=await report(endpoint,bearer,{startDate:from,endDate:end,type:'web',dataState:'final',dimensions:['page'],rowLimit:1000});
   const pages=(raw.rows??[]).flatMap((p:MetricRow)=>{try{const u=new URL(p.keys?.[0]||'');if(u.origin!=='https://galaxiora.com'||u.search||u.hash||!/^\/(uk|en)\//.test(u.pathname)||/\/(account|admin|personal|editorial|privacy)(\/|$)/.test(u.pathname))return [];const c=count(p.clicks),i=count(p.impressions),position=number(p.position);if(!i||c>i)return [];return [{path:u.pathname,clicks:c,impressions:i,ctr:c/i,position}];}catch{return [];}});
   topPages={sampled:pages.length,rows:pages.sort((a:{clicks:number},b:{clicks:number})=>b.clicks-a.clicks).slice(0,8),opportunities:pages.filter((p:{impressions:number;position:number;ctr:number})=>p.impressions>=50&&p.position>=4&&p.position<=20&&p.ctr<.02).sort((a:{impressions:number},b:{impressions:number})=>b.impressions-a.impressions).slice(0,5)};
  }catch{}
  let countries:CountryRow[]|null=null;
  try{countries=searchCountries((await report(endpoint,bearer,{startDate:from,endDate:end,type:'web',dataState:'final',dimensions:['country'],rowLimit:250})).rows??[]);}catch{}
  const news=await newsSearch(endpoint,bearer,from,end,prevStart,prevEnd,today).catch(()=>null);
  return {provider,status:'ok' as const,generatedAt:new Date().toISOString(),timeZone:'America/Los_Angeles',start:from,end,comparison,topPages,countries,news,live,totals:{clicks,impressions,ctr:impressions?clicks/impressions:null,position:impressions?position:null},daily};
 }catch(e){return status(provider,'unavailable',e instanceof Error&&/^HTTP_\d+$/.test(e.message)?e.message:'verify_search_console_permissions');}
}
export function parseGaMetrics(row:GaRow|undefined){
 const values=row?.metricValues;if(!values||values.length!==3)throw Error('Invalid GA4 row');
 const val=values.map(v=>{if(typeof v.value!=='string'||!/^\d+$/.test(v.value))throw Error('Invalid GA4 count');return count(Number(v.value));});
 return {sessions:val[0]!,users:val[1]!,views:val[2]!};
}
async function analytics(days:Days){
 const provider='ga4_data_api',key=process.env.GA4_SERVICE_ACCOUNT_KEY_FILE,property=process.env.GA4_PROPERTY_ID;
 if(!key||!property)return status(provider,'not_configured','connect_ga4_data_api');
 if(!key.startsWith('/')||!/^\d{4,20}$/.test(property))return status(provider,'unavailable','invalid_ga4_configuration');
 try{
  const bearer=await readGoogleReportingToken(key);
  const request={dateRanges:[{startDate:days+'daysAgo',endDate:'yesterday'}],metrics:['sessions','totalUsers','screenPageViews'].map(name=>({name})),keepEmptyRows:true};
  // Five reports are the batch limit of the Data API.
  const byCountry=(dateRanges:object[])=>({dateRanges,dimensions:[{name:'countryId'}],metrics:[{name:'sessions'}],limit:250});
  const data=await report('https://analyticsdata.googleapis.com/v1beta/properties/'+property+':batchRunReports',bearer,{requests:[request,{...request,dimensions:[{name:'date'}],orderBys:[{dimension:{dimensionName:'date'}}],limit:31},{...request,dateRanges:[{startDate:'today',endDate:'today'}]},byCountry(request.dateRanges),byCountry([{startDate:'today',endDate:'today'}])]});
  const total=data.reports?.[0],series=data.reports?.[1];if(!total||!series)throw Error('Missing GA4 reports');
  const zone=total.metadata?.timeZone;if(typeof zone!=='string')throw Error('Missing GA4 timezone');
  const today=dateIn(zone),start=dateShift(today,-days),end=dateShift(today,-1);
  const liveReport=data.reports?.[2];let live:null|{date:string;users:number;sessions:number;views:number;limited:boolean}=null;
  if(liveReport?.rows?.length&&liveReport.metadata?.timeZone===zone){try{live={date:today,...parseGaMetrics(liveReport.rows[0]),limited:Boolean(liveReport.metadata?.subjectToThresholding||liveReport.metadata?.dataLossFromOtherRow||liveReport.metadata?.samplingMetadatas?.length)};}catch{}}
  const limited=[total,series].some(r=>r.metadata?.subjectToThresholding||r.metadata?.dataLossFromOtherRow||r.metadata?.samplingMetadatas?.length);
  const countries=data.reports?.[3]?gaCountries(data.reports[3].rows):null,todayCountries=data.reports?.[4]?gaCountries(data.reports[4].rows):null;
  if(!total.rows?.length)return {...status(provider,'no_data','no_reported_ga4_rows'),live,todayCountries};
  const seen=new Set<string>();const daily=(series.rows??[]).map((r:GaRow)=>{const raw=r.dimensionValues?.[0]?.value||'',date=raw.replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3');if(!dateValid(date)||date<start||date>end||seen.has(date))throw Error('Invalid GA4 date');seen.add(date);return {date,...parseGaMetrics(r)};});
  return {provider,status:'ok' as const,generatedAt:new Date().toISOString(),timeZone:zone,start,end,limited,live,countries,todayCountries,totals:parseGaMetrics(total.rows[0]),daily};
 }catch(e){return status(provider,'unavailable',e instanceof Error&&/^HTTP_\d+$/.test(e.message)?e.message:'verify_ga4_api_permissions');}
}
async function collect(days:Days){const [gsc,ga4]=await Promise.all([search(days),analytics(days)]);return {days,gsc,ga4};}
const cache=new Map<Days,{until:number,value:Awaited<ReturnType<typeof collect>>}>();
const pending=new Map<Days,Promise<Awaited<ReturnType<typeof collect>>>>();
export async function readGrowthPerformance(days:Days){
 const old=cache.get(days);if(old&&old.until>Date.now())return old.value;
 const running=pending.get(days);if(running)return running;
 const job=collect(days).then(value=>{cache.set(days,{until:Date.now()+300000,value});return value;}).finally(()=>pending.delete(days));pending.set(days,job);return job;
}

/** Reuse already collected final GSC category page sample. No API request,
 * no query strings, no credentials and no visitor information. A stale or
 * unavailable sample is neutral; category URLs only, not guessed story topics. */
export function cachedNewsCategoryDemand(now=Date.now()):ReadonlyMap<string,number>{
 for(const days of [7,30] as const){
  const gsc=cache.get(days)?.value.gsc;
  if(!gsc||gsc.status!=='ok'||!('news' in gsc)||!('generatedAt' in gsc)||typeof gsc.generatedAt!=='string')continue;
  const age=now-Date.parse(gsc.generatedAt);
  if(!Number.isFinite(age)||age<0||age>86400000)continue;
  const rows=gsc.news?.sample?.byCategory;
  if(!rows)continue;
  return new Map(rows.filter(r=>newsCategories.includes(r.key)&&Number.isFinite(r.impressions)&&r.impressions>0).map(r=>[r.key,r.impressions]));
 }
 return new Map();
}
