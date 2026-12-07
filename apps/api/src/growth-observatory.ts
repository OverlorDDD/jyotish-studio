import {LAG_METRICS,HOUR_BUCKETS,type LagMetric} from './visitor-aggregate.ts';
const metrics=['browser_view','browser_interaction','browser_day_first','browser_day_next','browser_day_return','tool_start','tool_success','tool_failure','tool_auth_required','tool_export_intent','browser_internal_click','browser_entry','browser_navigation','browser_other_view','browser_news_navigation','browser_news_tool','academy_enroll','academy_lesson_01','academy_lesson_02','academy_lesson_03','academy_lesson_04','academy_lesson_05','academy_exam_pass','academy_exam_fail','academy_certificate_issued','academy_next_level_interest'] as const;
export type BrowserMetric=typeof metrics[number];
const sections=['home','about','astrology','jyotish','tarot','tarot_cards','panchanga','eclipses','horoscope','yoga','learn','news','community','methodology','aura','partners','nakshatra','academy'];
const tools=['jyotish','tarot','panchanga','aura','yoga'];
export function validBrowserEvent(input:unknown):{section:string;metric:BrowserMetric|LagMetric}|null{
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const e=input as Record<string,unknown>;
 if(Object.keys(e).length!==2||typeof e.section!=='string'||!sections.includes(e.section)||typeof e.metric!=='string'||!((metrics as readonly string[]).includes(e.metric)||LAG_METRICS.includes(e.metric)))return null;
 if(e.metric.startsWith('academy_')&&e.section!=='academy')return null;
 if(e.metric.startsWith('browser_news_')&&e.section!=='news')return null;
 if(e.metric.startsWith('tool_')&&!tools.includes(e.section))return null;
 if(e.metric==='tool_export_intent'&&e.section!=='aura')return null;
 if(e.metric.startsWith('browser_day_')&&e.section!=='home')return null;
 return {section:e.section,metric:e.metric as BrowserMetric|LagMetric};
}
type Row={day:Date;section:string;metric:string;count:number};
const iso=(d:Date)=>d.toISOString().slice(0,10);
const shift=(d:Date,n:number)=>new Date(d.getTime()+n*86400000);
const base=()=>({views:0,interactions:0,browserDays:0,nextDay:0,returning:0,starts:0,successes:0,failures:0,authRequired:0,exports:0,internalClicks:0,entries:0,navigations:0,flowViews:0,newsNavigations:0,newsToolNavigations:0});
type Totals=ReturnType<typeof base>;
export function growthSummary(rows:Row[],days:number,today:Date,firstObserved:Date|null){
 const dayMap=new Map<string,Totals>(),observed=new Set<string>();
 const toolsMap:Record<string,{starts:number;successes:number;failures:number;authRequired:number;exports:number}>={};
 const viewMap:Record<string,number>={},liveBySection:Record<string,number>={};
 const liveTools:typeof toolsMap={};
 const academy:Record<string,number>={},academyToday:Record<string,number>={};
 const start=shift(today,-days),prevStart=shift(today,-days*2),todayKey=iso(today);
 const first=firstObserved?iso(firstObserved):null;
 for(let i=0;i<=days*2;i++)dayMap.set(iso(shift(prevStart,i)),base());
 for(const r of rows){
  const d=iso(r.day),v=dayMap.get(d);if(!v||!Number.isSafeInteger(r.count)||r.count<0)continue;
  const n=r.count;if(r.section==='academy'&&r.metric.startsWith('academy_')&&(d===todayKey||d>=iso(start)&&d<todayKey)){const counts=d===todayKey?academyToday:academy;counts[r.metric]=(counts[r.metric]||0)+n;}if(r.metric==='browser_view'&&n>0)observed.add(d);const inPeriod=d>=iso(start)&&d<todayKey;
  switch(r.metric){
   case 'browser_view':v.views+=n;if(inPeriod)viewMap[r.section]=(viewMap[r.section]||0)+n;if(d===todayKey)liveBySection[r.section]=(liveBySection[r.section]||0)+n;break;
   case 'browser_interaction':v.interactions+=n;break;
   case 'browser_day_first':v.browserDays+=n;break;
   case 'browser_day_next':v.browserDays+=n;v.nextDay+=n;v.returning+=n;break;
   case 'browser_day_return':v.browserDays+=n;v.returning+=n;break;
   case 'browser_internal_click':v.internalClicks+=n;break;
   case 'browser_entry':v.entries+=n;v.flowViews+=n;break;
   case 'browser_navigation':v.navigations+=n;v.flowViews+=n;break;
   case 'browser_other_view':v.flowViews+=n;break;
   case 'browser_news_navigation':v.newsNavigations+=n;break;
   case 'browser_news_tool':v.newsToolNavigations+=n;break;
   case 'tool_start':v.starts+=n;break;
   case 'tool_success':v.successes+=n;break;
   case 'tool_failure':v.failures+=n;break;
   case 'tool_auth_required':v.authRequired+=n;break;
   case 'tool_export_intent':v.exports+=n;break;
  }
  if((inPeriod||d===todayKey)&&tools.includes(r.section)&&r.metric.startsWith('tool_')){
   const map=d===todayKey?liveTools:toolsMap;
   const t=map[r.section]??={starts:0,successes:0,failures:0,authRequired:0,exports:0};
   if(r.metric==='tool_start')t.starts+=n;
   if(r.metric==='tool_success')t.successes+=n;
   if(r.metric==='tool_failure')t.failures+=n;
   if(r.metric==='tool_auth_required')t.authRequired+=n;
   if(r.metric==='tool_export_intent')t.exports+=n;
  }
 }
 const sum=(keys:string[])=>{const t=base();for(const k of keys){const v=dayMap.get(k)!;for(const m of Object.keys(t) as (keyof Totals)[])t[m]+=v[m];}return t;};
 const keys=Array.from(dayMap.keys()),currentKeys=keys.slice(days,days*2),previousKeys=keys.slice(0,days);
 const totals=sum(currentKeys),previous=sum(previousKeys),live=dayMap.get(todayKey)!;
 // Earliest observed row is not proof of uninterrupted collection. Exclude the partial first day.
 const complete=Boolean(first&&first<currentKeys[0]!&&currentKeys.every(d=>observed.has(d))),comparable=Boolean(complete&&first&&first<previousKeys[0]!&&previousKeys.every(d=>observed.has(d)));
 const change=(a:number,b:number)=>comparable&&b>0?(a-b)/b:null;
 const insights:{code:string;section?:string;observed?:number;denominator?:number}[]=[];
 if(!complete||totals.views<50)insights.push({code:'collect_baseline',observed:totals.views,denominator:50});
 if(comparable&&previous.views>=50&&totals.views<previous.views*.7)insights.push({code:'views_down',observed:totals.views,denominator:previous.views});
 if(complete&&totals.views>=50&&totals.interactions<=totals.views&&totals.interactions/totals.views<.2)insights.push({code:'low_interaction',observed:totals.interactions,denominator:totals.views});
 for(const [section,t] of Object.entries(toolsMap)){
  if(t.starts>=20&&t.failures>=5&&t.failures/t.starts>=.2)insights.push({code:'tool_errors',section,observed:t.failures,denominator:t.starts});
  if(t.starts>=20&&t.successes<=t.starts&&t.successes/t.starts<.5)insights.push({code:'tool_completion',section,observed:t.successes,denominator:t.starts});
 }
 // Browser-days are opt-in observations, not unique visitors or a linked cohort.
 const returnRate=totals.browserDays>=20?totals.returning/totals.browserDays:null;
 if(complete&&returnRate!==null&&returnRate<.2)insights.push({code:'low_return_share',observed:totals.returning,denominator:totals.browserDays});
 if(totals.browserDays<20)insights.push({code:'return_sample_small',observed:totals.browserDays,denominator:20});
 return {version:2,firstObserved:first,liveDate:todayKey,liveObserved:observed.has(todayKey),observedDays:currentKeys.filter(d=>observed.has(d)).length,liveBySection,liveTools,start:iso(start),end:iso(shift(today,-1)),complete,comparable,totals,previous,live,viewChange:change(totals.views,previous.views),returnRate,
  daily:currentKeys.map(date=>({date,values:first&&date>=first&&observed.has(date)?dayMap.get(date):null})),bySection:viewMap,tools:toolsMap,academy,academyToday,insights};
}

/** Distinct opt-in browser observations, using only the previous successful UTC day lag.
 * 00 = no known previous day; 31 = >=31 days. Within <=30 days a browser
 * contributes only on its first observed day in the window. No server-side ID. */
export function browserAudience(rows:Row[],today:Date,days:7|30){
 const todayKey=iso(today),start=iso(shift(today,-days));
 const legacy=new Map<string,number>(),lagRows=new Map<string,{lag:number;count:number}[]>();
 for(const r of rows){
  if(r.section!=='home'||!Number.isSafeInteger(r.count)||r.count<=0)continue;
  const date=iso(r.day);
  if(['browser_day_first','browser_day_next','browser_day_return'].includes(r.metric))legacy.set(date,(legacy.get(date)||0)+r.count);
  if(LAG_METRICS.includes(r.metric)){const items=lagRows.get(date)||[];items.push({lag:Number(r.metric.slice(-2)),count:r.count});lagRows.set(date,items);}
 }
 const daily=Array.from({length:days},(_,i)=>{
  const date=iso(shift(today,i-days)),items=lagRows.get(date)||[],count=items.reduce((n,x)=>n+x.count,0);
  return {date,unique:count>0&&count===legacy.get(date)?count:null};
 });
 // A partial initial day and missing days cannot establish a completed-period distinct count.
 const prior=Array.from(lagRows.keys()).some(d=>d<start);
 const complete=prior&&daily.every(d=>d.unique!==null);
 const unique=complete?daily.reduce((sum,d,i)=>sum+(lagRows.get(d.date)||[]).filter(x=>x.lag===0||x.lag>i).reduce((n,x)=>n+x.count,0),0):null;
 const todayCount=(lagRows.get(todayKey)||[]).reduce((n,x)=>n+x.count,0);
 return {unique,today:todayCount>0&&todayCount===legacy.get(todayKey)?todayCount:null,daily,observedDays:daily.filter(d=>d.unique!==null).length,complete};
}
export function hourlyAudience(rows:Row[],now:Date){
 const date=iso(now);
 const hours=Array.from({length:24},(_,hour)=>({hour,views:null as number|null,entries:null as number|null,navigations:null as number|null}));
 const keys={browser_view:'views',browser_entry:'entries',browser_navigation:'navigations'} as const;
 for(const r of rows){
  if(iso(r.day)!==date||r.section!=='home'||!HOUR_BUCKETS.includes(r.metric)||!Number.isSafeInteger(r.count)||r.count<0)continue;
  const hour=Number(r.metric.slice(5,7)),metric=r.metric.slice(8) as keyof typeof keys;
  if(hour>now.getUTCHours())continue;
  hours[hour]![keys[metric]]=r.count;
 }
 return {date,hours};
}
