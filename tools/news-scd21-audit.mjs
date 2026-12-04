/** SCD21 candidate audit. Explicitly no DB, Azure or source activation. */
import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import {validateCandidateRegistry,assessSourceFeed} from '../apps/api/src/news-source-qualification.ts';
import {probeFeed} from './news-scd21-probe.mjs';
const args=process.argv.slice(2),value=k=>{const i=args.indexOf(k);return i<0?null:args[i+1]};
const output=value('--out');
if(!output)throw Error('Usage: node --experimental-strip-types tools/news-scd21-audit.mjs --out /tmp/report.json [--topic yoga]');
const registry=JSON.parse(readFileSync(new URL('./news-scd21-candidates.json',import.meta.url),'utf8'));
const sources=validateCandidateRegistry(registry.candidates).filter(s=>!value('--topic')||s.topic===value('--topic'));
if(!sources.length)throw Error('No selected candidates');
const rows=new Array(sources.length);let next=0,done=0;
function checkpoint(){
 writeFileSync(output+'.partial',JSON.stringify({version:1,generatedAt:new Date().toISOString(),complete:false,completed:done,expected:sources.length,rows:rows.filter(Boolean)},null,2)+'\n',{mode:0o600});
 renameSync(output+'.partial',output);
}
async function worker(){
 for(;;){const i=next++;if(i>=sources.length)return;
  const s=sources[i];
  try{const result=await probeFeed(s.url);rows[i]={...assessSourceFeed(s,result.xml),status:'parsed',finalUrl:result.finalUrl};}
  catch(e){rows[i]={key:s.key,topic:s.topic,publisher:s.publisher,url:s.url,status:'unavailable',reason:String(e?.message??e).slice(0,160)};}
  done++;if(done%10===0||done===sources.length){checkpoint();console.log('PROGRESS: SCD21_PROBE '+done+'/'+sources.length);}
 }
}
checkpoint();
await Promise.all(Array.from({length:3},worker));
const topics={};
for(const row of rows){const t=topics[row.topic]??={candidates:0,parsed:0,unavailable:0,withFresh24h:0,withEvergreen:0,fresh24h:0,eligibleNow:0};t.candidates++;if(row.status==='parsed'){t.parsed++;t.fresh24h+=row.fresh24h;t.eligibleNow+=row.eligibleNow;if(row.fresh24h)t.withFresh24h++;if(row.evergreenNow)t.withEvergreen++;}else t.unavailable++;}
writeFileSync(output,JSON.stringify({version:1,generatedAt:new Date().toISOString(),complete:true,completed:done,expected:sources.length,topics,rows,scope:'Read-only exact endpoint qualification. Counts are within returned feeds, before cross-publisher deduplication and localization. No publisher rights approval or production activation.'},null,2)+'\n',{mode:0o600});
console.log('SCD21_PROBE_SUMMARY '+JSON.stringify(topics));
console.log('PASS: SCD21_SOURCE_AUDIT_COMPLETE_NO_ACTIVATION');
