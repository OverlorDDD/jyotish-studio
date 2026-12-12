/** Offline aggregate of bounded SCD34 qualification batches. No database, network, secrets or activation. */
import {readFileSync,statSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export function summarizeQualification(reports){
 const formats=['text','video','research','social'],topics=['jyotish','astrology','tarot','yoga','meditation','vedic','self-development','astronomy'];
 const day=86400000,isoInstant=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
 const dayLabel=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v+'T00:00:00.000Z').toISOString().slice(0,10)===v;
 const kyivDay=ms=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Kyiv',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(ms));
 if(!Array.isArray(reports)||!reports.length||reports.length>100)throw Error('Expected 1–100 qualification reports');
 for(const r of reports)if(!r||r.schemaVersion!==2||!isoInstant(r.generatedAt)||!Array.isArray(r.results)||r.results.length>20)throw Error('Invalid qualification report or old schema');
 const asOf=Math.max(...reports.map(r=>Date.parse(r.generatedAt)));
 const selected=reports.filter(r=>asOf-Date.parse(r.generatedAt)<=day);
 const latest=new Map();
 for(const report of selected)for(const row of report.results){
  if(!row||typeof row.key!=='string'||!/^[-a-z0-9:]{1,128}$/.test(row.key)||!formats.includes(row.format)||!['ok','error','rights_hold','provider_cooldown','credentials_missing'].includes(row.status))throw Error('Invalid source result');
  if(row.status==='ok'&&(!Array.isArray(row.qualifiedEvidence)||row.qualifiedEvidence.length>150))throw Error('Missing or oversized qualified evidence');
  const time=Date.parse(report.generatedAt),prior=latest.get(row.key);
  if(prior?.time===time&&JSON.stringify(prior.row)!==JSON.stringify(row))throw Error('Conflicting source reports with identical timestamp');
  if(!prior||time>prior.time)latest.set(row.key,{time,row});
 }
 const byFormat=Object.fromEntries(formats.map(f=>[f,{sourcesOk:0,sourcesNotOk:0,rawEvidenceRows:0,uniqueQualified7d:0,uniquePublisherDated24h:0,uniqueDayDated7d:0,duplicateRows:0,conflictingIdentities:0,byTopic:Object.fromEntries(topics.map(t=>[t,0]))}]));
 const identities=new Map(),bySource=[];
 const lastDay=kyivDay(asOf),firstDay=new Date(Date.parse(lastDay+'T00:00:00.000Z')-6*day).toISOString().slice(0,10);
 for(const [key,{time,row}] of [...latest].sort(([a],[b])=>a.localeCompare(b))){
  const stats=byFormat[row.format];
  if(row.format==='video'){
   // A combined report must not aggregate API-derived data across owners.
   bySource.push({key,format:row.format,status:row.status,qualifiedWithinWindow:null});
   continue;
  }
  if(row.status!=='ok'){
   stats.sourcesNotOk++;
   bySource.push({key,format:row.format,status:row.status,qualifiedWithinWindow:null});
   continue;
  }
  stats.sourcesOk++;
  const distinct=new Set();
  for(const item of row.qualifiedEvidence){
   if(!item||typeof item.id!=='string'||!/^[a-f0-9]{64}$/.test(item.id)||!topics.includes(item.topic)||item.format!==row.format)throw Error('Invalid evidence identity');
   if(item.precision==='instant'){
    if(!isoInstant(item.dateLabel)||Date.parse(item.dateLabel)>time)throw Error('Invalid or future instant evidence');
    if(Date.parse(item.dateLabel)<asOf-7*day)continue;
   }else if(item.precision==='day'){
    if(item.format!=='research'||!dayLabel(item.dateLabel)||item.dateLabel>kyivDay(time))throw Error('Invalid civil-day evidence');
    if(item.dateLabel<firstDay)continue;
   }else throw Error('Unknown date precision');
   if(item.format==='research'&&item.precision!=='day')throw Error('Research must retain civil-day precision');
   stats.rawEvidenceRows++;
   distinct.add(item.id);
   const id=item.format+':'+item.id,previous=identities.get(id);
   if(previous){
    stats.duplicateRows++;
    if(previous.item.topic!==item.topic||previous.item.dateLabel!==item.dateLabel||previous.item.precision!==item.precision)previous.conflict=true;
   }else identities.set(id,{item,conflict:false});
  }
  bySource.push({key,format:row.format,status:row.status,qualifiedWithinWindow:distinct.size});
 }
 for(const {item,conflict} of identities.values()){
  const stats=byFormat[item.format];
  if(conflict){stats.conflictingIdentities++;continue;}
  stats.uniqueQualified7d++;
  stats.byTopic[item.topic]++;
  if(item.precision==='day')stats.uniqueDayDated7d++;
  else if(Date.parse(item.dateLabel)>=asOf-day)stats.uniquePublisherDated24h++;
 }
 return {schemaVersion:1,asOf:new Date(asOf).toISOString(),reportCount:selected.length,olderReportsExcluded:reports.length-selected.length,sourceCount:latest.size,researchCivilDays:{firstDay,lastDay},byFormat:{...byFormat,video:null},bySource,scope:'Latest source observations within one 24h qualification campaign; unique identities under probe policy, not publication approval or complete publisher yield; conflicts excluded; unknown source outcomes not zero-filled; video content totals not aggregated'};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const paths=process.argv.slice(2);
 if(!paths.length||paths.length>100)throw Error('Usage: node tools/news-scd34-report.mjs <probe1.json> [probe2.json ...]');
 const reports=paths.map(p=>{if(statSync(p).size>4*1024*1024)throw Error('Oversized report');return JSON.parse(readFileSync(p,'utf8'));});
 console.log(JSON.stringify(summarizeQualification(reports),null,2));
}
