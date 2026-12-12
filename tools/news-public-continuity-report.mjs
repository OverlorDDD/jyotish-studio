/** SCD37 independent acceptance evidence for Galaxiora's own public text feed.
 * No credentials, API calls, YouTube analytics or personal data. Lower bounds only.
 * Each file is a public continuity probe v2 JSON artifact from an hourly run. */
import {readFileSync,statSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const TOPICS=['jyotish','astrology','tarot','yoga','meditation','vedic','self-development','astronomy'];
const H=3600000,D=24*H;
const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Kyiv',year:'numeric',month:'2-digit',day:'2-digit'});
const civil=ms=>fmt.format(new Date(ms));
const shift=(day,n)=>new Date(Date.parse(day+'T12:00:00Z')+n*D).toISOString().slice(0,10);
function dayStart(day){
 const noon=Date.parse(day+'T12:00:00Z');let lo=noon-36*H,hi=noon;
 while(hi-lo>1){const mid=Math.floor((lo+hi)/2);if(civil(mid)===day)hi=mid;else lo=mid;}
 return hi;
}
const instant=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const states=new Set(['unavailable','scan_unknown','scan_stale','metadata_conflict','target_met','below_target','unknown_truncated']);
export function summarizePublicContinuity(reports,{now=new Date()}={}){
 if(!Array.isArray(reports)||reports.length>600||!Number.isFinite(+now))throw Error('invalid report set');
 const latest=new Map();
 for(const r of reports){
  if(!r||r.version!==2||!instant(r.generatedAt)||Date.parse(r.generatedAt)>+now||!Array.isArray(r.topics)||r.topics.length!==8||new Set(r.topics.map(t=>t.topic)).size!==8)throw Error('invalid report schema or future timestamp');
  const at=Date.parse(r.generatedAt);
  for(const t of r.topics){
   if(!TOPICS.includes(t.topic)||!states.has(t.state)||!(t.evidence===null||Array.isArray(t.evidence)&&t.evidence.length<=48)||t.bilingualLowerBound!==(t.evidence===null?null:t.evidence.length))throw Error('invalid topic evidence');
   if((t.state==='unavailable')!==(t.evidence===null))throw Error('invalid unavailable evidence');
   if(t.evidence){
    const ids=new Set();
    for(const item of t.evidence){
     if(!item||typeof item.id!=='string'||!/^[a-f0-9]{64}$/.test(item.id)||ids.has(item.id)||!instant(item.publishedAt)||Date.parse(item.publishedAt)>at||Date.parse(item.publishedAt)<at-D)throw Error('invalid story evidence');
     ids.add(item.id);
    }
   }
  }
  // Multiple manually re-run samples may fall in one UTC hour. Use newest
  // for coverage, all distinct observations for lower-bound story count.
  const prior=latest.get(at);
  if(prior&&JSON.stringify(prior)!==JSON.stringify(r))throw Error('conflicting same-timestamp samples');
  latest.set(at,r);
 }
 const endDay=civil(+now),days=Array.from({length:14},(_,i)=>shift(endDay,i-14));
 const samples=[...latest.entries()].sort(([a],[b])=>a-b),storyClaims=new Map(),conflicts=new Set();
 for(const [at,r] of samples)for(const t of r.topics)for(const row of t.evidence||[]){
  const claim=t.topic+':'+row.publishedAt,prior=storyClaims.get(row.id);
  if(prior&&prior!==claim)conflicts.add(row.id);
  else storyClaims.set(row.id,claim);
 }
 const daily=days.map(day=>{
  const start=dayStart(day),end=dayStart(shift(day,1)),expectedHours=(end-start)/H;
  const observations=samples.filter(([at])=>at>=start&&at<end);
  const topics=TOPICS.map(topic=>{
   const matching=observations.map(([at,r])=>[at,r.topics.find(t=>t.topic===topic)]);
   const healthy=matching.filter(([,t])=>['target_met','below_target','unknown_truncated'].includes(t.state));
   const slots=new Set(healthy.map(([at])=>Math.floor(at/H)));
   const first=healthy[0]?.[0]??null,last=healthy.at(-1)?.[0]??null;
   const sufficient=slots.size>=Math.ceil(expectedHours*.8)&&first!==null&&first<start+H&&last!==null&&last>=end-H;
   const ids=new Set(healthy.flatMap(([,t])=>t.evidence.filter(row=>!conflicts.has(row.id)&&civil(Date.parse(row.publishedAt))===day).map(row=>row.id)));
   const lowerBound=healthy.length?ids.size:null;
   const failures=matching.filter(([,t])=>!['target_met','below_target','unknown_truncated'].includes(t.state)).length;
   return {topic,healthyHours:slots.size,expectedHours,coverageSufficient:sufficient,observedDistinctPublisherDatedBilingual:lowerBound,failedSamples:failures,state:!sufficient?'insufficient_coverage':lowerBound>=5?'observed_target_met':'target_not_proven'};
  });
  const complete=topics.every(t=>t.coverageSufficient);
  const total=topics.every(t=>t.observedDistinctPublisherDatedBilingual!==null)?topics.reduce((n,t)=>n+t.observedDistinctPublisherDatedBilingual,0):null;
  return {day,expectedHours,samples:observations.length,coverageSufficient:complete,observedDistinctPublisherDatedBilingual:total,allTopicsObservedTarget:complete&&topics.every(t=>t.state==='observed_target_met'),topics};
 });
 return {version:1,generatedAt:now.toISOString(),scope:'Completed Kyiv dates; own public text-feed bilingual observations, same publisher day, deduplicated lower bound; not exact publication count, video/research acceptance, or gap-free coverage.',days:daily,conflictingArticleIdentities:conflicts.size,daysMeetingObservedTextTarget:daily.filter(d=>d.allTopicsObservedTarget).length,textGate:daily.every(d=>d.allTopicsObservedTarget)&&conflicts.size===0?'OBSERVED_TEXT_TARGET_14_DAYS':'NOT_PROVEN'};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const paths=process.argv.slice(2);if(!paths.length||paths.length>600)throw Error('Usage: node tools/news-public-continuity-report.mjs <v2-probe.json> ...');
 const data=paths.map(p=>{if(statSync(p).size>1000000)throw Error('oversized probe artifact');return JSON.parse(readFileSync(p,'utf8'));});
 const result=summarizePublicContinuity(data);console.log(JSON.stringify(result,null,2));
 if(result.textGate!=='OBSERVED_TEXT_TARGET_14_DAYS')process.exitCode=1;
}
