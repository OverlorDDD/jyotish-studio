/** Evidence-driven bounded planner. Existing source leases and retry state
 * remain authoritative. Source history comes from the last 24h of persisted
 * attempts; hints from the audit expire after seven days. No network here. */
import type {Topic} from './news-domain.ts';
import {archiveFeedUrl,type RssSource,selectedNewsSources} from './news-sources.ts';
import {SCD21_QUALIFIED,SCD21_PROBED_AT} from './news-scd21-qualified.ts';
import type {DiscoveryJob} from './news-smart-discovery.ts';
import {archivesAllowed,firstObservationDue,type SupplyFirstOptions} from './news/supply-policy.ts';
const HOUR=3600000,DAY=24*HOUR;
export type AdaptiveCoverage={topic:Topic;deficit:number;archiveDeficit:number;total:number};
type Scan={sourceKey:string;createdAt:Date;status:string;accepted:number;candidates:number;duplicates:number};
export function scd21AdaptiveEnabled(env=process.env){return env.NEWS_SMART_DISCOVERY_ENABLED==='1'&&env.NEWS_SCD21_ADAPTIVE_ENABLED==='1';}
export function evergreenDailyLimit(fresh:number){return fresh<=2?5:fresh<=4?4:fresh<=7?2:1;}
/** Budget-derived topic target, not a promise of source supply. Fresh reporting
 * is never throttled by the archive limit. Count untranslated new records too. */
export function balancedArchiveDailyLimit(target:number,fresh:number,newCount:number,archiveCount:number){
 const safe=(v:number)=>Number.isFinite(v)?Math.max(0,Math.floor(v)):0;
 return Math.max(0,Math.min(80,safe(target))-Math.max(safe(fresh),Math.max(0,safe(newCount)-safe(archiveCount))));
}
export const SCD22_ARCHIVE_PER_TOPIC_PER_CYCLE=4;
export function sourceIntervalMs(fresh7d:number,accepted7d:number,deficit:number,archiveDeficit:number,neverScanned=false){
 if(neverScanned)return 0;
 if(fresh7d>=14)return deficit>0?30*60000:HOUR;
 if(fresh7d>=5)return deficit>0?HOUR:2*HOUR;
 if(fresh7d>=1)return deficit>0?2*HOUR:4*HOUR;
 // A low accepted yield may be a classifier failure, not a quiet publisher.
 // Give every deficit-topic source a bounded discovery floor; existing
 // provider cooldown and per-host/per-cycle limits remain authoritative.
 if(deficit>0)return 4*HOUR;
 if(archiveDeficit>0&&accepted7d>0)return 4*HOUR;
 return 12*HOUR;
}
/** Small tie-breaker only, never overrides one slot per due topic. */
/** Bounded preference for actual newly inserted articles, not repeated raw RSS entries. */
/** Only the latest archive result may authorize the one-time policy replay. */
export function archiveAgeReplayKeys(rows:readonly {sourceKey:string;createdAt:Date;status:string;rejectionReasons:unknown}[],latest:ReadonlyMap<string,number>){
 const keys=new Set<string>();
 for(const row of rows){
  if(!row.sourceKey.startsWith('scd-archive:')||row.createdAt.getTime()!==latest.get(row.sourceKey)||row.status!=='ok'||!row.rejectionReasons||typeof row.rejectionReasons!=='object'||Array.isArray(row.rejectionReasons))continue;
  const n=(row.rejectionReasons as Record<string,unknown>).archive_age_limit;
  if(typeof n==='number'&&Number.isFinite(n)&&n>0)keys.add(row.sourceKey);
 }
 return keys;
}
export function acceptedYieldBonus(accepted:number){return Number.isFinite(accepted)&&accepted>0?Math.min(12,3*Math.log2(1+accepted)):0;}
export function searchDemandBonus(impressions:number|undefined){return typeof impressions==='number'&&Number.isFinite(impressions)&&impressions>0?Math.min(3,Math.log10(1+impressions)):0;}
const host=(source:RssSource)=>new URL(source.url).hostname.toLowerCase().replace(/^www\./,'');
export function buildAdaptiveDiscoveryPlan(sources:ReturnType<typeof selectedNewsSources>,coverage:readonly AdaptiveCoverage[],
 history:readonly Scan[],archiveHistory:ReadonlyMap<string,number>,retry:ReadonlyMap<string,number>,gdeltRetry:number,now:Date,
 fresh7d:ReadonlyMap<string,number>,accepted7d:ReadonlyMap<string,number>,searchDemand:ReadonlyMap<string,number>=new Map(),supplyFirst?:SupplyFirstOptions){
 const ms=now.getTime(),latest=new Map<string,Scan>();
 for(const s of history){if(s.status==='cooldown')continue;const old=latest.get(s.sourceKey);if(!old||s.createdAt>old.createdAt)latest.set(s.sourceKey,s);}
 const info=new Map(coverage.map(c=>[c.topic,c]));
 const auditRecent=ms>=Date.parse(SCD21_PROBED_AT)&&ms-Date.parse(SCD21_PROBED_AT)<7*DAY;
 const profiles=new Map(SCD21_QUALIFIED.map(s=>[s.key,s]));
 const age=(key:string)=>ms-(latest.get(key)?.createdAt.getTime()??0);
 const due=(key:string,interval:number)=>(retry.get(key)||0)<=ms&&age(key)>=interval;
 const candidates=sources.rss.flatMap(source=>{
  const p=profiles.get(source.key),priorityTopic=p?.priorityTopic??source.hint;
  const c=info.get(priorityTopic),deficit=c?.deficit??0,archiveDeficit=c?.archiveDeficit??0;
  const yield7d=Math.max(fresh7d.get(source.key)||0,auditRecent?p?.potential7d??0:0);
  const actualAccepted=accepted7d.get(source.key)||0;
  const accepted=Math.max(actualAccepted,auditRecent?p?.archive??0:0);
  const normalInterval=sourceIntervalMs(yield7d,accepted,deficit,archiveDeficit,!latest.has(source.key));
  const firstObservation=firstObservationDue(source.key,deficit,age(source.key),supplyFirst);
  const standardInterval=source.reserve?Math.min(normalInterval,6*HOUR):normalInterval;
  const interval=firstObservation?Math.min(standardInterval,HOUR):standardInterval;
  if(!due(source.key,interval))return [];
  // Overdue ratio dominates after two intervals; every due topic gets a
  // first-pass slot before additional popular-topic slots.
  const overdue=interval===0?100:age(source.key)/interval;
  const score=(overdue>=2?100+Math.min(100,overdue):0)+Math.min(5,deficit)*8+Math.min(14,yield7d)*2+Math.min(10,overdue)+searchDemandBonus(searchDemand.get(priorityTopic))+acceptedYieldBonus(actualAccepted);
  // A saturated high-yield queue must not starve the warm reserve. Use its
  // own hard deadline, not the primary 12-hour maximum or a capped score.
  const deadline=(latest.get(source.key)?.createdAt.getTime()??0)+(source.reserve?6:12)*HOUR;
  const hardOverdue=ms>=deadline;
  return [{source,priorityTopic,score,overdue,hardOverdue,deadline,firstObservation}];
 }).sort((a,b)=>Number(b.hardOverdue)-Number(a.hardOverdue)||(a.hardOverdue&&b.hardOverdue?a.deadline-b.deadline:0)||Number(b.firstObservation)-Number(a.firstObservation)||b.score-a.score||b.overdue-a.overdue||a.source.key.localeCompare(b.source.key));
 const out:DiscoveryJob[]=[],usedHosts=new Set<string>(),usedTopics=new Set<Topic>(),usedKeys=new Set<string>();
 const add=(s:typeof candidates[number])=>{
  const h=host(s.source);if(out.length>=12||usedKeys.has(s.source.key)||usedHosts.has(h))return false;
  usedHosts.add(h);usedTopics.add(s.priorityTopic);usedKeys.add(s.source.key);
  out.push({key:s.source.key,topic:s.source.hint,isGdelt:false,source:s.source,url:s.source.url});return true;
 };
 for(const s of candidates)if(!usedTopics.has(s.priorityTopic))add(s);
 for(const s of candidates)add(s);
 // GDELT failure evidence is provider-wide, not six independent chances.
 const lastIndex=[...latest.values()].filter(s=>s.sourceKey.startsWith('gdelt-')).sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime())[0];
 const indexInterval=lastIndex?.status==='error'?6*HOUR:HOUR;
 if(gdeltRetry<=ms&&(!lastIndex||ms-lastIndex.createdAt.getTime()>=indexInterval)){
  const indexes=sources.gdelt.map(([key,query,topic])=>({key:'gdelt-'+key,topic,query,isGdelt:true})).filter(s=>due(s.key,indexInterval))
   .sort((a,b)=>(info.get(b.topic)?.deficit??0)-(info.get(a.topic)?.deficit??0)||age(b.key)-age(a.key)||a.key.localeCompare(b.key));
  if(indexes[0])out.push(indexes[0]);
 }
 // Archive discovery is independent of translation balance. Still bounded,
 // and only scheduled for a deficit; no same-domain double request this cycle.
 if(!archivesAllowed(coverage,supplyFirst))return out;
 let archives=0;
 for(const source of [...sources.rss].sort((a,b)=>(info.get(b.hint)?.archiveDeficit??0)-(info.get(a.hint)?.archiveDeficit??0)||acceptedYieldBonus(accepted7d.get(b.key)||0)-acceptedYieldBonus(accepted7d.get(a.key)||0)||a.key.localeCompare(b.key))){
  if(archives>=2)break;
  if(usedHosts.has(host(source))||(info.get(source.hint)?.archiveDeficit??0)<=0||latest.get(source.key)?.status!=='ok'||(retry.get(source.key)||0)>ms)continue;
  const pages=Array.from({length:12},(_,i)=>i+2).flatMap(page=>{
   const url=archiveFeedUrl(source,page),key='scd-archive:'+source.key+':'+page;
   return url?[{key,page,url,last:archiveHistory.get(key)||0}]:[];
  });
  if(!pages.length||pages.some(p=>ms-p.last<2*HOUR))continue;
  // NEWS5: re-check pages rejected by the old age-only gate once, after the
  // existing two-hour host interval. A new scan replaces that old evidence.
  const replay=(key:string)=>Boolean(supplyFirst?.archivePolicyReplayKeys?.has(key));
  const p=pages.filter(p=>(ms-p.last>=7*DAY||replay(p.key))&&(retry.get(p.key)||0)<=ms)
   .sort((a,b)=>Number(replay(b.key))-Number(replay(a.key))||a.last-b.last||a.page-b.page)[0];
  if(p){out.push({key:p.key,topic:source.hint,isGdelt:false,source,page:p.page,url:p.url});usedHosts.add(host(source));archives++;}
 }
 return out;
}
