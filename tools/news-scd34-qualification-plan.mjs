/** Offline plan for a single bounded qualification campaign. Does not execute probes. */
import {SCD21_QUALIFIED,SCD21_PROBED_AT} from '../apps/api/src/news-scd21-qualified.ts';
import {isScd21RightsHeld} from '../apps/api/src/news-sources.ts';
import {VIDEO_CHANNELS,SCD34_VIDEO_CHANNELS,SCD34_RESEARCH_SOURCES} from '../apps/api/src/news-reference.ts';
import {SCD34_TEXT_LEADS} from '../apps/api/src/news-scd34-leads.ts';
const topics=['jyotish','tarot','vedic','yoga','meditation','self-development','astrology','astronomy'];
const interleave=rows=>{
 const queues=topics.map(t=>rows.filter(r=>r.topic===t));
 const result=[];while(queues.some(q=>q.length))for(const q of queues)if(q.length)result.push(q.shift());
 return result;
};
const candidates=SCD21_QUALIFIED.filter(s=>s.potential7d>0&&!isScd21RightsHeld(s.key)).sort((a,b)=>b.potential7d-a.potential7d||a.key.localeCompare(b.key));
const text=interleave([...candidates.map(s=>({key:s.key,topic:s.priorityTopic,priorPotential7d:s.potential7d})),...SCD34_TEXT_LEADS.map(s=>({key:s.key,topic:s.hint,priorPotential7d:null}))]);
const video=interleave([...VIDEO_CHANNELS,...SCD34_VIDEO_CHANNELS]);
const research=SCD34_RESEARCH_SOURCES;
const batches=(rows)=>Array.from({length:Math.ceil(rows.length/20)},(_,i)=>rows.slice(i*20,i*20+20).map(s=>s.key));
console.log(JSON.stringify({scope:'Plan only. Rights and API policy gates still apply. Do not execute before final qualification window.',priorTextProbe:SCD21_PROBED_AT,counts:{text:text.length,video:video.length,research:research.length},text:batches(text),video:batches(video),research:batches(research),historicalTextPriority:text},null,2));
