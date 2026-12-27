/** Two runs a day: the first brings every topic to one article, the second to two.
 * News needs two independent sources; otherwise a column from our own library takes the place.
 * node --experimental-strip-types tools/news-writer/run.mjs <news-data dir> */
import {createHash} from 'node:crypto';
import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {TOPICS,FEEDS,feedRows,siteRows,normalize,cluster,pick} from './leads.mjs';
import {getText,readSource} from './facts.mjs';
import {worldIndex,SUBJECT} from './world.mjs';
import {rubricBrief} from './rubrics.mjs';
import {ask,QuotaError,FORMS} from './gemini.mjs';
import {produce} from './desk.mjs';
import {samplesFor} from './samples.mjs';
import {morphology} from './lint.mjs';
import {metric} from './patch.mjs';
import {COLUMNS,nextColumn,left,stored} from './columns.mjs';
import {openStore} from './store.mjs';
export const MAX_CALLS=400,SPARE_MODEL='gemini-3.1-flash-lite',STRONG_MODELS=['gemini-3.8-flash','gemini-3.6-flash','gemini-3-flash-preview'],PER_DAY=2;
class Stop extends Error{}
const kyiv=ms=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Kyiv',year:'numeric',month:'2-digit',day:'2-digit'}).format(ms);
/** The world index is read once a run and shared by all topics. */
let world=null;
export async function findLeads(topic,now,{index=worldIndex}={}){
 world??=index(now).catch(e=>(console.log('world index unavailable ('+e.message.slice(0,60)+')'),[]));
 const rows=(await world).filter(r=>SUBJECT[topic].test(r.title));
 try{rows.push(...siteRows(JSON.parse(await getText('https://galaxiora.com/api/v1/news/feed?'+new URLSearchParams({scope:'all',sort:'latest',lang:'en',limit:'48',topic}),{accept:'application/json'}))));}catch(e){console.log(topic+': own source list unavailable ('+e.message.slice(0,60)+')');}
 for(const feed of FEEDS[topic]||[]){try{rows.push(...feedRows(await getText(feed,{accept:'application/rss+xml, application/atom+xml, application/xml'})));}catch(e){console.log(topic+': '+new URL(feed).hostname+' unavailable ('+e.message.slice(0,60)+')');}}
 return cluster(normalize(rows,topic,now));
}
export async function newsBrief(topic,group,read=readSource){
 const sources=[];
 for(const i of group.items.slice(0,5)){
  try{const text=await read(i.url);sources.push({title:i.title,url:i.url,publisher:i.publisher,at:i.at,text});}catch{/* closed or unreadable page: try the next publisher */}
  if(sources.length===3)break;
 }
 if(sources.length<2)return null;
 return {kind:'news',topic,rubric:null,angle:'',links:[],sources:sources.map(({title,url,publisher})=>({title,url,publisher})),sourceTexts:sources.map(s=>s.title+'\n'+s.text),
  facts:sources.map((s,i)=>`REPORT ${i+1} by ${s.publisher}, ${new Date(s.at).toISOString().slice(0,10)}`).join('\n'),key:sources.map(s=>s.url).sort().join(' ')};
}
/** Reports are sent once: `facts` holds the list, `sourceTexts` the texts used by the gate and the prompt. */
const forModel=b=>({...b,facts:b.kind==='news'?b.sourceTexts.map((t,i)=>b.facts.split('\n')[i]+'\n'+t).join('\n\n')+(metric(b.sourceTexts.join('\n'))?'\n\nУ МЕТРИЧНИХ ОДИНИЦЯХ:\n'+metric(b.sourceTexts.join('\n')):''):b.facts});
export async function run({dir,key,model,strong=[],mode,now=Date.now(),target,leads=findLeads,read=readSource,asker=ask,words,pause=4500,clock=Date.now,log=console.log,shelf=COLUMNS}){
 const store=openStore(dir),{state,index}=store,date=kyiv(now),sleep=ms=>pause?new Promise(r=>setTimeout(r,ms)):null;
 if(state.date!==date)Object.assign(state,{date,calls:0,tokens:0,failures:{}});
 const report=[];let stop=false,active=model,rested=false;const authors=strong.map(name=>({name,from:0})),written={};
 /** One request with patience: an overloaded or spent model is replaced, never blamed on the text. */
 const call=async(role,args)=>{
  for(let busy=0;;){
   if(state.calls>=MAX_CALLS)throw new Stop('daily request limit');
   // Every free model has its own small daily limit, so the drafts go round the strong ones first.
   const author=role==='write'?authors.find(x=>x.from<=clock()):null,used=author?.name||active;state.calls++;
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
 for(const topic of TOPICS){
  const today=()=>index.items.filter(i=>i.topic===topic&&kyiv(Date.parse(i.publishedAt))===date);
  let groups=null,turn=0,refused=0;
  while(today().length<target&&!stop){
   const recent=index.items.map(i=>({title:i.en.title,titleUk:i.uk.title,urls:i.urls})),old=index.items.slice(0,60).map(i=>store.get(i.id)).filter(Boolean),past={uk:old.map(a=>a.uk),en:old.map(a=>a.en)};
   let brief=null;
   if((state.failures[topic]||0)<3){
    groups??=pick(await leads(topic,now),recent,now).slice(0,4);
    while(groups.length&&!brief)brief=await newsBrief(topic,groups.shift(),read);
   }
   if(!brief){
    while(turn<6&&index.items.some(i=>i.key===topic+':'+date+':'+turn))turn++;
    if(turn>=6)break;
    brief=rubricBrief(topic,date,turn++);
   }
   const n=index.items.length+report.length;let out;
   try{out=await produce(forModel(brief),{call,past,recent,forms:FORMS.map((_,i)=>FORMS[(n+i)%FORMS.length]),samples:samplesFor(topic,n),words});}
   catch(e){if(!(e instanceof Stop))throw e;stop=true;report.push(`${topic}: stopped, ${e.message}`);log(report.at(-1));break;}
   if(out.draft){
    const id=createHash('sha256').update(brief.key).digest('hex').slice(0,8);
    store.put({v:1,id,kind:brief.kind,topic,rubric:brief.rubric,publishedAt:new Date(now+report.length*1000).toISOString(),status:mode==='live'?'live':'preview',indexable:false,uk:out.draft.uk,en:out.draft.en,sources:brief.sources,links:brief.links,key:brief.key,model:active,quality:{marks:out.marks,cost:out.cost}});
    if(brief.kind==='news')state.failures[topic]=0;
    store.flush();
    report.push(`${topic}: ${brief.kind} ${id}, critic ${out.marks.join('/')}, remarks ${out.cost.uk}/${out.cost.en}`);log(report.at(-1));
   }else{
    if(brief.kind==='news')state.failures[topic]=(state.failures[topic]||0)+1;
    store.reject({topic,kind:brief.kind,at:new Date(now).toISOString(),problems:out.problems,marks:out.marks,uk:out.rejected||null});
    report.push(`${topic}: rejected ${brief.kind}: ${out.problems.join('; ').slice(0,700)}`);log(report.at(-1));
    // One stubborn subject must not eat the day's requests of the other seven.
    if(++refused>=2||(brief.kind==='rubric'&&turn>=6))break;
   }
  }
 }
 // One finished column a day may stand in for a topic the models failed. Only the evening run
 // does it: until then Gemini still has a second try.
 const used=state.columns??=[];
 if(target>=PER_DAY)for(const topic of TOPICS){
  const today=index.items.filter(i=>i.topic===topic&&kyiv(Date.parse(i.publishedAt))===date);
  if(today.length>=target||today.some(i=>i.key.startsWith('column:')))continue;
  const x=nextColumn(topic,used,shelf);if(!x)continue;
  const id=createHash('sha256').update('column:'+x.id).digest('hex').slice(0,8);
  store.put({v:1,id,...stored(x),publishedAt:new Date(now+report.length*1000).toISOString(),status:mode==='live'?'live':'preview'});
  used.push(x.id);report.push(`${topic}: column ${id} from the shelf`);log(report.at(-1));
 }
 store.flush();
 if(Object.keys(written).length)log('Drafts by model: '+Object.entries(written).map(([m,c])=>m+' '+c).join(', '));
 return {report,shelf:left(TOPICS,used,shelf),calls:state.calls,tokens:state.tokens,stopped:stop,missing:TOPICS.filter(t=>index.items.filter(i=>i.topic===t&&kyiv(Date.parse(i.publishedAt))===date).length<target)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const key=process.env.GEMINI_API_KEY,dir=process.argv[2];
 if(!dir)throw Error('Usage: run.mjs <news-data dir>');
 if(!key){console.log('::notice::GEMINI_API_KEY is not set. Nothing was written.');process.exit(0);}
 // Without the dictionary nobody would notice «у неділя»: better no articles than such ones.
 if(!morphology('у неділя','')?.length){console.log('::error::The Ukrainian dictionary is missing. Nothing was written.');process.exit(2);}
 const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Kyiv',hour:'2-digit',hourCycle:'h23'}).format(Date.now()));
 const out=await run({dir,key,model:process.env.NEWS_WRITER_MODEL||'gemini-3.5-flash-lite',strong:process.env.NEWS_STRONG_MODEL==='none'?[]:process.env.NEWS_STRONG_MODEL?[process.env.NEWS_STRONG_MODEL]:STRONG_MODELS,mode:process.env.NEWS_WRITER_MODE,target:Number(process.env.NEWS_TARGET)||(hour<13?1:PER_DAY)});
 const summary=`### Статті\n\n${out.report.map(r=>'- '+r.replace(/[<>`]/g,'')).join('\n')}\n\nЗапитів сьогодні: ${out.calls} з ${MAX_CALLS}. Токенів: ${out.tokens}.${out.missing.length?' Бракує: '+out.missing.join(', ')+'.':''}\n\nГотових колонок у запасі: ${Object.entries(out.shelf).map(([t,n])=>t+' '+n).join(', ')}.\n`;
 if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary);
 // Articles already written are saved by the next step; the red mark tells the owner to look.
 if(out.stopped&&!out.report.some(r=>r.includes('critic ')&&!r.includes('rejected'))){console.log('::error::The writer stopped before the first article. See the summary.');process.exitCode=2;}
}
