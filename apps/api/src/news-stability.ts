/** Read-only stability assessment: completed Kyiv days, real source state and
 * rolling public-feed counts. Missing measurements never become zero.
 * No provider calls or changes to rights, translation budgets or article dates. */
import {TOPICS,kyivNewsDay,kyivNewsDayStart,type Topic} from './news-domain.ts';
const HOUR=3600000,DAY=24*HOUR,STEP=30*60000;
export type ReferenceSchedule={key:string;topic:Topic;format:'video'|'research'|'social'|'forum';interval:number};
type Schedule={key:string;topic:Topic;format:'text'|'index'|ReferenceSchedule['format'];interval:number;reserve?:boolean};
type State={key:string;lastAttemptAt:Date;lastSuccessAt:Date|null;lastPublisherDate:Date|null;retryUntil:Date|null;lastStatus:string;failureStreak:number};
type Daily={day:string;topic:string;firstRunAt:Date;lastRunAt:Date;runs:number;visibleBoth:number;candidateCount:number;videoCurrent:number;researchCurrent:number;socialCurrent:number};
const shiftDay=(day:string,n:number)=>new Date(Date.parse(day+'T12:00:00Z')+n*DAY).toISOString().slice(0,10);
const bounds=(day:string)=>[+kyivNewsDayStart(new Date(day+'T12:00:00Z')),+kyivNewsDayStart(new Date(shiftDay(day,1)+'T12:00:00Z'))] as const;
const finiteCount=(n:unknown):n is number=>typeof n==='number'&&Number.isInteger(n)&&n>=0;
const median=(v:number[])=>{const a=[...v].sort((x,y)=>x-y);return (a[Math.floor((a.length-1)/2)]+a[Math.ceil((a.length-1)/2)])/2;};
export function sufficientlyObservedDay(row:Daily,day:string,dayBounds=bounds(day)){
 const [start,end]=dayBounds;
 return row.day===day&&Number.isFinite(+row.firstRunAt)&&Number.isFinite(+row.lastRunAt)&&+row.firstRunAt>=start&&+row.firstRunAt<=start+HOUR&&+row.lastRunAt>=end-HOUR&&+row.lastRunAt<end&&+row.lastRunAt>=+row.firstRunAt&&row.runs>=Math.ceil((end-start)/STEP*.8);
}
export function stabilityTrend(recent:readonly (number|null)[],baseline:readonly (number|null)[],target:number,minDrop:number){
 if(recent.length!==3||baseline.length!==7||!recent.every(finiteCount)||!baseline.every(finiteCount))return {state:'insufficient_history' as const,recentMedian:null,baselineMedian:null,changePercent:null};
 const current=median(recent as number[]),prior=median(baseline as number[]);
 const declining=prior>0&&current<=prior*.7&&prior-current>=minDrop;
 return {state:declining?'declining' as const:current<target?'below_target' as const:'stable' as const,recentMedian:current,baselineMedian:prior,changePercent:prior>0?Math.round((current/prior-1)*100):null};
}
export function sourceContinuity(source:Schedule,state:State|undefined,now:Date){
 const attempt=state?+state.lastAttemptAt:NaN;
 const last=source.format==='video'?null:state?.lastPublisherDate?+state.lastPublisherDate:null;
 const status=!state||!Number.isFinite(attempt)||attempt>+now?'unobserved':
  state.retryUntil&&+state.retryUntil>+now?'cooldown':
  +now-attempt>source.interval+HOUR?'overdue':
  state.lastStatus==='error'?'error':
  !state.lastSuccessAt||!Number.isFinite(+state.lastSuccessAt)||+state.lastSuccessAt>+now||+now-+state.lastSuccessAt>source.interval+HOUR?'no_recent_success':
  source.format!=='index'&&source.format!=='research'&&source.format!=='video'&&source.format!=='forum'&&last!==null&&Number.isFinite(last)&&last<=+now-7*DAY?'quiet':
  source.format!=='video'&&state.lastStatus==='empty'?'empty':
  source.format!=='index'&&source.format!=='research'&&source.format!=='video'&&source.format!=='forum'&&(last===null||!Number.isFinite(last)||last>+now)?'undated':'ok';
 return {key:source.key,topic:source.topic,format:source.format,reserve:source.reserve===true,status,lastAttemptAt:state?.lastAttemptAt??null,lastSuccessAt:state?.lastSuccessAt??null,lastPublisherDate:source.format==='video'?null:state?.lastPublisherDate??null,retryUntil:state?.retryUntil??null,failureStreak:state?.failureStreak??null};
}
export function newsStability(daily:readonly Daily[],rolling:Readonly<Partial<Record<Topic,number>>>,sources:readonly Schedule[],states:readonly State[],now:Date){
 const today=kyivNewsDay(+now),days=Array.from({length:10},(_,i)=>shiftDay(today,i-10));
 const map=new Map(daily.map(r=>[r.day+':'+r.topic,r]));
 const windows=new Map(days.map(day=>[day,bounds(day)]));
 const observed=new Set(daily.filter(r=>windows.has(r.day)&&sufficientlyObservedDay(r,r.day,windows.get(r.day)!)).map(r=>r.day+':'+r.topic));
 const completed=(topic:Topic,day:string)=>{const key=day+':'+topic,r=map.get(key);return r&&observed.has(key)&&finiteCount(r.visibleBoth)?r.visibleBoth:null;};
 const stateMap=new Map(states.map(s=>[s.key,s]));
 const sourceRows=sources.map(s=>sourceContinuity(s,stateMap.get(s.key),now));
 const topics=TOPICS.map(topic=>{
  const values=days.map(day=>completed(topic,day));
  const current=finiteCount(rolling[topic])?rolling[topic]!:null;
  const relevant=sourceRows.filter(s=>s.topic===topic&&s.format==='text');
  return {topic,rolling24h:current,target24h:5,immediateGap:current===null?null:Math.max(0,5-current),trend:stabilityTrend(values.slice(-3),values.slice(0,7),5,2),configuredText:relevant.length,warmReserve:relevant.filter(s=>s.reserve).length,textAtRisk:relevant.filter(s=>s.status!=='ok').length};
 });
 const global=days.map(day=>{const vals=TOPICS.map(t=>completed(t,day));return vals.every(finiteCount)?vals.reduce((n,v)=>n+v,0):null;});
 const rollingValues=topics.map(t=>t.rolling24h);
 const current=rollingValues.every(finiteCount)?rollingValues.reduce((n,v)=>n+v,0):null;
 const latestByTopic=TOPICS.map(topic=>daily.filter(r=>r.topic===topic&&Number.isFinite(+r.lastRunAt)&&+r.lastRunAt<=+now).reduce((last,r)=>Math.max(last,+r.lastRunAt),0));
 const heartbeat=latestByTopic.every(v=>v>0)?Math.min(...latestByTopic):null;
 const watchdog=heartbeat===null?'unobserved':+now-heartbeat>75*60000?'stale':'ok';
 const sourceCounts=Object.fromEntries(['text','index','video','research','social','forum'].map(format=>{const rows=sourceRows.filter(r=>r.format===format);return [format,{configured:rows.length,ok:rows.filter(r=>r.status==='ok').length,quiet:rows.filter(r=>r.status==='quiet').length,empty:rows.filter(r=>r.status==='empty').length,undated:rows.filter(r=>r.status==='undated').length,unobserved:rows.filter(r=>r.status==='unobserved').length,overdue:rows.filter(r=>r.status==='overdue').length,cooldown:rows.filter(r=>r.status==='cooldown').length,error:rows.filter(r=>r.status==='error'||r.status==='no_recent_success').length}];}));
 // Existing daily reference fields are snapshots, not daily unique production.
 // Track their near-day-end stock independently, never sum successive polls.
 const stockTrend=(format:'video'|'research'|'social',field:'videoCurrent'|'researchCurrent'|'socialCurrent')=>{
  if(!sourceRows.some(s=>s.format===format))return null;
  const values=days.map(day=>{const rows=TOPICS.map(t=>map.get(day+':'+t));return rows.every(r=>r&&observed.has(day+':'+r.topic)&&finiteCount(r[field]))?rows.reduce((sum,r)=>sum+r![field],0):null;});
  return stabilityTrend(values.slice(-3),values.slice(0,7),1,2);
 };
 return {version:1,generatedAt:now.toISOString(),watchdog,lastWatchdogAt:heartbeat===null?null:new Date(heartbeat).toISOString(),global:{rolling24h:current,target24h:40,immediateGap:current===null?null:Math.max(0,40-current),trend:stabilityTrend(global.slice(-3),global.slice(0,7),40,5)},topics,sourceCounts,referenceStockTrends:{video:null,research:stockTrend('research','researchCurrent'),social:stockTrend('social','socialCurrent')},atRisk:sourceRows.filter(s=>s.status!=='ok').sort((a,b)=>a.status.localeCompare(b.status)||a.key.localeCompare(b.key)).slice(0,80),atRiskTotal:sourceRows.filter(s=>s.status!=='ok').length,scope:'Rolling public category window; completed-day trend requires 10 days with sufficiently observed edges and run counts; reference trends measure available stock, not unique daily uploads. No forecast of source supply.'};
}
