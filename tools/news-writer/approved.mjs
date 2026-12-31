/** Topics the owner has said yes to: approved.json in the news-data branch. They go first.
 * {"v":1,"own":"live"|"news"|"draft"|"off","items":[{id,topic,title,facts,angle?,link?:[path,uk,en],sources?:[{title,url,publisher,publishedAt}],publishAt?}]}
 * `title` is the Ukrainian headline the owner saw, word for word. `publishAt`: when the site may show the article;
 * without it the article takes the next free place of its category. `own`: what the robot does with the topics
 * it chooses itself when a category has none left: publishes (by default), publishes only reports and
 * dated events and keeps its questions as drafts, keeps everything as drafts, or does not write. */
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {TOPICS,cleanUrl} from './leads.mjs';
export const KEY='approved:',TRIES=3;
const text=(v,min,max)=>typeof v==='string'&&v.trim().length>=min&&v.length<=max;
const link=v=>v===undefined||Array.isArray(v)&&/^[a-z0-9/-]{1,120}$/.test(v[0])&&text(v[1],2,120)&&text(v[2],2,120);
const source=s=>!!s&&text(s.title,5,260)&&text(s.publisher,2,120)&&!!cleanUrl(s.url)&&Number.isFinite(Date.parse(s.publishedAt));
export const valid=x=>!!x&&/^[a-z0-9-]{3,60}$/.test(x.id)&&TOPICS.includes(x.topic)&&text(x.title,15,110)&&(x.angle===undefined||text(x.angle,5,800))&&link(x.link)&&
 (Array.isArray(x.sources)&&x.sources.length>=2?x.sources.length<=5&&x.sources.every(source):x.sources===undefined&&text(x.facts,150,6000))&&(x.publishAt===undefined||Number.isFinite(Date.parse(x.publishAt)));
/** A missing list: the robot works alone. A broken one or an unknown word in `own`: it publishes nothing of its own,
 * because somebody may have just tried to stop it. */
export function approved(dir,log=console.log){
 const p=join(dir,'approved.json');if(!existsSync(p))return {own:'live',items:[]};
 let list;try{list=JSON.parse(readFileSync(p,'utf8'));if(!list||typeof list!=='object')throw Error();}catch{log('::warning::approved.json is not readable. The robot writes nothing.');return {own:'off',items:[]};}
 const own=list.own===undefined?'live':['live','news','draft'].includes(list.own)?list.own:'off',seen=new Set(),items=list.items;
 return {own,items:(Array.isArray(items)?items:[]).filter(x=>{const ok=valid(x)&&!seen.has(x.id);if(ok)seen.add(x.id);else log('::warning::approved.json: a wrong or repeated entry is skipped: '+String(x?.id).replace(/[^\w-]/g,'').slice(0,60));return ok;})};
}
const RUBRIC={uk:'Колонка',en:'Column'};
export const columnBrief=x=>({kind:'rubric',topic:x.topic,day:null,rubric:RUBRIC,facts:x.facts,links:links(x),angle:`Тему схвалив власник сайту: «${x.title}». Пишіть саме про це, назву не міняйте. ${x.angle||''}`.trim(),sources:[],sourceTexts:[],key:KEY+x.id});
export const links=x=>x.link?[{path:x.link[0],label:{uk:x.link[1],en:x.link[2]}}]:[];
