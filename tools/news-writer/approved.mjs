/** Topics the owner has said yes to: approved.json in the news-data branch. Nothing else is written.
 * {"v":1,"items":[{id,topic,title,facts,angle?,link?:[path,uk,en],sources?:[{title,url,publisher,publishedAt}],publishAt?}]}
 * `publishAt`: when the site may show the article; without it the article stays a preview, seen only in the branch. */
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {TOPICS,cleanUrl} from './leads.mjs';
export const KEY='approved:',TRIES=3;
const text=(v,min,max)=>typeof v==='string'&&v.trim().length>=min&&v.length<=max;
const link=v=>v===undefined||Array.isArray(v)&&/^[a-z0-9/-]{1,120}$/.test(v[0])&&text(v[1],2,120)&&text(v[2],2,120);
const source=s=>!!s&&text(s.title,5,260)&&text(s.publisher,2,120)&&!!cleanUrl(s.url)&&Number.isFinite(Date.parse(s.publishedAt));
export const valid=x=>!!x&&/^[a-z0-9-]{3,60}$/.test(x.id)&&TOPICS.includes(x.topic)&&text(x.title,10,160)&&(x.angle===undefined||text(x.angle,5,800))&&link(x.link)&&
 (Array.isArray(x.sources)&&x.sources.length>=2?x.sources.length<=5&&x.sources.every(source):x.sources===undefined&&text(x.facts,150,6000))&&(x.publishAt===undefined||Number.isFinite(Date.parse(x.publishAt)));
/** A missing or broken list means that nothing is approved. */
export function approved(dir,log=console.log){
 const p=join(dir,'approved.json');if(!existsSync(p))return [];
 let items;try{items=JSON.parse(readFileSync(p,'utf8')).items;}catch{log('::warning::approved.json is not readable. Nothing is approved.');return [];}
 const seen=new Set();
 return (Array.isArray(items)?items:[]).filter(x=>{const ok=valid(x)&&!seen.has(x.id);if(ok)seen.add(x.id);else log('::warning::approved.json: a wrong or repeated entry is skipped: '+String(x?.id).replace(/[^\w-]/g,'').slice(0,60));return ok;});
}
const RUBRIC={uk:'Колонка',en:'Column'};
export const columnBrief=x=>({kind:'rubric',topic:x.topic,day:null,rubric:RUBRIC,facts:x.facts,links:links(x),angle:`Тему схвалив власник сайту: «${x.title}». Пишіть саме про це. ${x.angle||''}`.trim(),sources:[],sourceTexts:[],key:KEY+x.id});
export const links=x=>x.link?[{path:x.link[0],label:{uk:x.link[1],en:x.link[2]}}]:[];
