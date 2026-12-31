/** Two runs a day. Topics the owner approved go first; a category without them gets a topic of the robot's own choice:
 * a report by two sources, a near event of the sky or the calendar, or a question a newcomer would ask (ideas.mjs).
 * One article per category a run, two a day, twelve a day in all; a weak day gives fewer.
 * node --experimental-strip-types tools/news-writer/run.mjs <news-data dir> */
import {createHash} from 'node:crypto';
import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {readSource} from './facts.mjs';
import {TOPICS,pick} from './leads.mjs';
import {worldIndex} from './world.mjs';
import {approved,columnBrief,links,KEY,TRIES} from './approved.mjs';
import {findLeads} from './suggest.mjs';
import {occasions,covered} from './topics.mjs';
import {rubricBrief} from './rubrics.mjs';
import {idea,headline} from './ideas.mjs';
import {ask,QuotaError,FORMS} from './gemini.mjs';
import {produce,passes,strict} from './desk.mjs';
import {samplesFor} from './samples.mjs';
import {morphology} from './lint.mjs';
import {metric} from './patch.mjs';
import {openStore} from './store.mjs';
export const MAX_CALLS=400,SPARE_MODEL='gemini-3.1-flash-lite',STRONG_MODELS=['gemini-3.8-flash','gemini-3.6-flash','gemini-3-flash-preview'],PER_DAY=2,DAY=12;
/** The strong models do what readers see first; the small one does the rest. */
const AUTHOR=new Set(['write','ideas','titles']);
class Stop extends Error{}
const kyiv=ms=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Kyiv',year:'numeric',month:'2-digit',day:'2-digit'}).format(ms);
/** The pages are read again at writing time; two of them must open. */
export async function newsBrief(topic,items,key,more={},read=readSource){
 const sources=[];
 for(const i of items.slice(0,5)){
  try{const text=await read(i.url);sources.push({title:i.title,url:i.url,publisher:i.publisher,at:i.at||Date.parse(i.publishedAt),text});}catch{/* closed or unreadable page: try the next publisher */}
  if(sources.length===3)break;
 }
 if(sources.length<2)return null;
 return {kind:'news',topic,rubric:null,angle:'',links:[],sources:sources.map(({title,url,publisher})=>({title,url,publisher})),sourceTexts:sources.map(s=>s.title+'\n'+s.text),
  facts:sources.map((s,i)=>`REPORT ${i+1} by ${s.publisher}, ${new Date(s.at).toISOString().slice(0,10)}`).join('\n'),key:key||sources.map(s=>s.url).sort().join(' '),...more};
}
/** Reports are sent once: `facts` holds the list, `sourceTexts` the texts used by the gate and the prompt. */
const forModel=b=>({...b,facts:b.kind==='news'?b.sourceTexts.map((t,i)=>b.facts.split('\n')[i]+'\n'+t).join('\n\n')+(metric(b.sourceTexts.join('\n'))?'\n\nУ МЕТРИЧНИХ ОДИНИЦЯХ:\n'+metric(b.sourceTexts.join('\n')):''):b.facts});
export async function run({dir,key,model,strong=[],mode,now=Date.now(),leads,read=readSource,asker=ask,words,pause=4500,clock=Date.now,log=console.log}){
 const store=openStore(dir),{state,index}=store,date=kyiv(now),sleep=ms=>pause?new Promise(r=>setTimeout(r,ms)):null;
 if(state.date!==date)Object.assign(state,{date,calls:0,tokens:0,failures:{}});
 const report=[];let stop=false,active=model,rested=false;const authors=strong.map(name=>({name,from:0})),written={};
 /** One request with patience: an overloaded or spent model is replaced, never blamed on the text. */
 const call=async(role,args)=>{
  for(let busy=0;;){
   if(state.calls>=MAX_CALLS)throw new Stop('daily request limit');
   // Every free model has its own small daily limit, so the drafts go round the strong ones first.
   const author=AUTHOR.has(role)?authors.find(x=>x.from<=clock()):null,used=author?.name||active;state.calls++;
   try{const r=await asker(role,args,{key,model:used});state.tokens+=r.tokens;if(role==='write')written[used]=(written[used]||0)+1;await sleep(pause);return r.value;}
   catch(e){
    const gone=/HTTP (400|401|403|404)/.test(e.message),spent=e instanceof QuotaError;
    if(author){const minutes=gone?1e6:spent?(author.spent=(author.spent||0)+1)>2?1e6:2:10;author.from=clock()+minutes*60000;log(author.name+': '+e.message+(minutes>1e5?', not used again in this run':', back in '+minutes+' min'));continue;}
    if(spent&&!rested){rested=true;await sleep(65000);continue;}
    if(spent||gone)throw new Stop(e.message);
    if(++busy>6)throw new Stop(e.message);
    if(busy%3===0&&active!==SPARE_MODEL){log(active+' is overloaded, using '+SPARE_MODEL);active=SPARE_MODEL;}
    else await sleep(busy*15000);
   }
  }
 };
 const {own,items:list}=mode==='own'?{own:'live',items:[]}:approved(dir,log),refused=state.refused??={},used=state.used??={},draftOnly=!!mode;
 const done=x=>index.items.some(i=>i.key===KEY+x.id)||!!used[KEY+x.id],open=x=>!done(x)&&(refused[x.id]||0)<TRIES;
 const today=()=>index.items.filter(i=>kyiv(Date.parse(i.publishedAt))===date),count=topic=>today().filter(i=>i.topic===topic).length;
 let world;leads??=(topic,at)=>findLeads(topic,at,{index:()=>world??=worldIndex(at),log});
 const known=()=>index.items.filter(i=>i.status==='live').map(i=>i.uk.title);
 /** Writes one article; true when it is saved. `x`: the owner's topic, otherwise the robot chose it. */
 const write=async(brief,x)=>{
  const topic=brief.topic,name=x?x.id:brief.key.startsWith('own:')?brief.key:brief.kind;
  const recent=index.items.map(i=>({title:i.en.title,titleUk:i.uk.title})),old=index.items.slice(0,60).map(i=>store.get(i.id)).filter(Boolean),past={uk:old.map(a=>a.uk),en:old.map(a=>a.en)},n=index.items.length+report.length;
  const b=forModel(brief),out=await produce(b,{call,past,recent,forms:FORMS.map((_,i)=>FORMS[(n+i)%FORMS.length]),samples:samplesFor(topic,n),words,pass:x?passes:strict});
  let mark=null;
  if(out.draft&&x)out.draft.uk={...out.draft.uk,title:x.title};
  else if(out.draft){
   if(brief.headline)out.draft.uk={...out.draft.uk,title:brief.headline};
   const best=await headline(out.draft,b,{call,known:known(),log});
   if(best){out.draft={uk:best.uk,en:best.en};mark=best.mark;}else{out.rejected=out.draft.uk;out.draft=null;out.problems=['no headline a stranger would open'];}
  }
  if(!out.draft){
   store.reject({topic,kind:brief.kind,at:new Date(now).toISOString(),problems:out.problems,marks:out.marks,uk:out.rejected||null});
   report.push(`${topic}: ${name} rejected: ${out.problems.join('; ').slice(0,700)}`);log(report.at(-1));return false;
  }
  const id=createHash('sha256').update(brief.key).digest('hex').slice(0,8),live=!draftOnly&&(x||own==='live');
  store.put({v:1,id,kind:brief.kind,topic,rubric:brief.rubric,publishedAt:x?.publishAt?new Date(x.publishAt).toISOString():new Date(now+report.length*1000).toISOString(),status:live?'live':'preview',indexable:false,uk:out.draft.uk,en:out.draft.en,sources:brief.sources,links:brief.links,key:brief.key,model:active,quality:{marks:out.marks,cost:out.cost,...(mark?{headline:mark}:{})}});
  used[brief.key]=new Date(now).toISOString();store.flush();
  report.push(`${topic}: ${x?'approved ':'own '}${name} ${id} «${out.draft.uk.title}», critic ${out.marks.join('/')}${mark?', headline '+mark:''}, remarks ${out.cost.uk}/${out.cost.en}`);log(report.at(-1));return true;
 };
 const ordered=async x=>{
  const brief=x.sources?await newsBrief(x.topic,x.sources,KEY+x.id,{links:links(x),angle:x.angle||''},read):columnBrief(x);
  if(!brief){report.push(`${x.topic}: ${x.id} waits, fewer than two sources open`);log(report.at(-1));}
  const ok=!!brief&&await write(brief,x);if(!ok)refused[x.id]=(refused[x.id]||0)+1;return ok;
 };
 /** The robot's own choice, the best reason first. */
 const chosen=async function*(topic){
  const recent=index.items.map(i=>({title:i.en.title,lead:i.en.lead,urls:i.urls,at:i.publishedAt}));
  if((state.failures[topic]||0)<3)for(const g of pick(await leads(topic,now),recent,now).slice(0,3)){const b=await newsBrief(topic,g.items,null,{},read);if(b&&!used[b.key])yield b;}
  for(const o of occasions(topic,date))if(!used[o.key]&&!covered(o,index.items,now))yield rubricBrief(topic,date,0,o);
  for(let i=0;i<2;i++){const b=await idea(topic,date,{call,used,known:known(),now,log,liked:list.slice(-8).map(x=>x.title)});if(!b)return;yield b;}
 };
 try{
  // A date set by the owner comes first: the article has to be ready before it.
  for(const x of list.filter(x=>x.publishAt&&open(x)).sort((a,b)=>Date.parse(a.publishAt)-Date.parse(b.publishAt)))await ordered(x);
  const last=t=>index.items.find(i=>i.topic===t&&Date.parse(i.publishedAt)<=now)?.publishedAt||'';
  for(const topic of [...TOPICS].sort((a,b)=>count(a)-count(b)||last(a).localeCompare(last(b)))){
   if(count(topic)>=PER_DAY||today().length>=DAY)continue;
   const queue=list.filter(x=>x.topic===topic&&!x.publishAt&&open(x));let ok=false;
   for(const x of queue.slice(0,2))if(ok=await ordered(x))break;
   // While the owner's topics of this category wait, the robot adds none of its own.
   if(ok||queue.length||own==='off')continue;
   let misses=0;
   for await(const b of chosen(topic)){
    if(await write(b))break;
    used[b.key]=new Date(now).toISOString();if(b.kind==='news')state.failures[topic]=(state.failures[topic]||0)+1;
    // One stubborn subject must not eat the day's requests of the other seven.
    if(++misses>=2)break;
   }
  }
 }catch(e){if(!(e instanceof Stop))throw e;stop=true;report.push('stopped, '+e.message);log(report.at(-1));}
 const old=now-200*864e5;for(const k of Object.keys(used))if(!k.startsWith(KEY)&&Date.parse(used[k])<old)delete used[k];
 store.flush();
 if(Object.keys(written).length)log('Drafts by model: '+Object.entries(written).map(([m,c])=>m+' '+c).join(', '));
 return {report,calls:state.calls,tokens:state.tokens,stopped:stop,own,waiting:list.filter(x=>!done(x)).map(x=>x.id),byHand:list.filter(x=>!done(x)&&!open(x)).map(x=>x.id),quiet:TOPICS.filter(t=>!count(t))};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const key=process.env.GEMINI_API_KEY,dir=process.argv[2];
 if(!dir)throw Error('Usage: run.mjs <news-data dir>');
 if(!key){console.log('::notice::GEMINI_API_KEY is not set. Nothing was written.');process.exit(0);}
 // Without the dictionary nobody would notice «у неділя»: better no articles than such ones.
 if(!morphology('у неділя','')?.length){console.log('::error::The Ukrainian dictionary is missing. Nothing was written.');process.exit(2);}
 const trial=['draft','own'].includes(process.env.NEWS_WRITER_TRIAL)?process.env.NEWS_WRITER_TRIAL:undefined;
 const out=await run({dir,key,model:process.env.NEWS_WRITER_MODEL||'gemini-3.5-flash-lite',strong:process.env.NEWS_STRONG_MODEL==='none'?[]:process.env.NEWS_STRONG_MODEL?[process.env.NEWS_STRONG_MODEL]:STRONG_MODELS,mode:trial});
 // A trial is read in the log of the run: nothing of it is saved.
 if(trial){const s=openStore(dir);for(const i of s.index.items.filter(i=>i.status==='preview'&&out.report.some(r=>r.includes(' '+i.id+' ')))){const a=s.get(i.id);for(const k of ['uk','en'])console.log('TRIAL '+k+' '+JSON.stringify(a[k]));}}
 const OWN={live:'робот сам пише й публікує',draft:'робот пише лише чернетки',off:'робот нічого не пише'};
 const summary=`### Статті\n\n${out.report.map(r=>'- '+r.replace(/[<>`]/g,'')).join('\n')}\n\nЗапитів сьогодні: ${out.calls} з ${MAX_CALLS}. Токенів: ${out.tokens}. Без схвалених тем ${OWN[out.own]}.${out.waiting.length?' Схвалені теми в черзі: '+out.waiting.join(', ')+'.':' Схвалених тем у черзі немає.'}${out.byHand.length?' Роботові не вдалося, треба написати вручну: '+out.byHand.join(', ')+'.':''}${out.quiet.length?' Сьогодні без статті: '+out.quiet.join(', ')+'.':''}\n\nПрибрати статтю із сайту: Actions → News: review → hide і її код.\n`;
 if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary);
 // Articles already written are saved by the next step; the red mark tells the owner to look.
 if(out.stopped&&!out.report.some(r=>r.includes('critic ')&&!r.includes('rejected'))){console.log('::error::The writer stopped before the first article. See the summary.');process.exitCode=2;}
}
