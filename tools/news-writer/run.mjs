/** Two runs a day: the first brings every topic to one article, the second to two.
 * News needs two independent sources; otherwise a column from our own library takes the place.
 * node --experimental-strip-types tools/news-writer/run.mjs <news-data dir> */
import {createHash} from 'node:crypto';
import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {TOPICS,gdeltUrl,gdeltRows,FEEDS,feedRows,siteRows,normalize,cluster,pick} from './leads.mjs';
import {getText,readSource} from './facts.mjs';
import {rubricBrief} from './rubrics.mjs';
import {check,shape} from './gate.mjs';
import {remarks,misspelled,repair} from './style.mjs';
import {write,QuotaError} from './gemini.mjs';
import {openStore} from './store.mjs';
export const MAX_CALLS=90,SPARE_MODEL='gemini-3.1-flash-lite',PER_DAY=2;
const kyiv=ms=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Kyiv',year:'numeric',month:'2-digit',day:'2-digit'}).format(ms);
export async function findLeads(topic,now,{wait=6000}={}){
 const rows=[];
 try{rows.push(...gdeltRows(JSON.parse(await getText(gdeltUrl(topic),{accept:'application/json',timeout:25000}))));}catch(e){console.log(topic+': world index unavailable ('+e.message.slice(0,60)+')');}
 try{rows.push(...siteRows(JSON.parse(await getText('https://galaxiora.com/api/v1/news/feed?'+new URLSearchParams({scope:'all',sort:'latest',lang:'en',limit:'48',topic}),{accept:'application/json'}))));}catch(e){console.log(topic+': own source list unavailable ('+e.message.slice(0,60)+')');}
 for(const feed of FEEDS[topic]||[]){try{rows.push(...feedRows(await getText(feed,{accept:'application/rss+xml, application/atom+xml, application/xml'})));}catch(e){console.log(topic+': '+new URL(feed).hostname+' unavailable ('+e.message.slice(0,60)+')');}}
 if(wait)await new Promise(r=>setTimeout(r,wait));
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
const forModel=b=>({...b,facts:b.kind==='news'?b.sourceTexts.map((t,i)=>b.facts.split('\n')[i]+'\n'+t).join('\n\n'):b.facts});
export async function run({dir,key,model,mode,now=Date.now(),target,leads=findLeads,read=readSource,writer=write,spell=misspelled,pause=65000,log=console.log}){
 const store=openStore(dir),{state,index}=store,date=kyiv(now);
 if(state.date!==date)Object.assign(state,{date,calls:0,tokens:0,failures:{}});
 const report=[];let stop=false,paused=false,active=model;
 for(const topic of TOPICS){
  const today=()=>index.items.filter(i=>i.topic===topic&&kyiv(Date.parse(i.publishedAt))===date);
  let groups=null,turn=0;
  while(today().length<target&&!stop){
   const recent=index.items.map(i=>({title:i.en.title,urls:i.urls}));
   let brief=null;
   if((state.failures[topic]||0)<3){
    groups??=pick(await leads(topic,now),recent,now).slice(0,4);
    while(groups.length&&!brief)brief=await newsBrief(topic,groups.shift(),read);
   }
   if(!brief){
    while(turn<4&&index.items.some(i=>i.key===topic+':'+date+':'+turn))turn++;
    if(turn>=4)break;
    brief=rubricBrief(topic,date,turn++);
   }
   // Facts and safety must be clean. Style remarks are sent back too; the best clean draft wins.
   let problems=[],best=null,busy=0;
   for(let attempt=0;attempt<3;attempt++){
    if(state.calls>=MAX_CALLS){stop=true;break;}
    state.calls++;
    try{
     const answer=await writer(forModel(brief),{key,model:active,problems});state.tokens+=answer.tokens;
     const slips=shape(answer.draft).length?[]:spell(answer.draft,brief.facts)||[];let typos=slips;if(slips.length)({draft:answer.draft,left:typos}=repair(answer.draft,slips));
     const hard=check(answer.draft,brief,recent),shaped=!hard.some(p=>/wrong structure/.test(p)),soft=shaped?remarks(answer.draft,brief):[];
     if(typos.length)soft.push('uk: check the spelling or replace: '+typos.slice(0,8).join(', '));
     if(!hard.length&&typos.length<3&&(!best||soft.length<best.soft.length))best={draft:answer.draft,soft};
     problems=[...hard,...soft];
    }catch(e){
     // An overloaded model is not a bad draft: wait, then move the rest of the run to the spare one.
     if(/HTTP 5\d\d|timeout|fetch failed/i.test(e.message)&&busy<4){
      if(++busy===3&&active!==SPARE_MODEL){log(topic+': '+active+' is overloaded, using '+SPARE_MODEL);active=SPARE_MODEL;}
      else if(pause)await new Promise(r=>setTimeout(r,busy*15000));
      attempt--;continue;
     }
     problems=[e.message.slice(0,120)];
     if(e instanceof QuotaError&&pause&&!paused){paused=true;await new Promise(r=>setTimeout(r,pause));continue;}
     if(e instanceof QuotaError||/HTTP (400|401|403|404)/.test(e.message)){stop=true;break;}
    }
    if(!problems.length)break;
   }
   const draft=best?.draft;
   if(draft){
    const id=createHash('sha256').update(brief.key).digest('hex').slice(0,8);
    store.put({v:1,id,kind:brief.kind,topic,rubric:brief.rubric,publishedAt:new Date(now+report.length*1000).toISOString(),status:mode==='live'?'live':'preview',indexable:false,uk:draft.uk,en:draft.en,sources:brief.sources,links:brief.links,key:brief.key,model:active});
    if(brief.kind==='news')state.failures[topic]=0;
    report.push(`${topic}: ${brief.kind} ${id}${best.soft.length?' (remarks left: '+best.soft.join('; ').slice(0,400)+')':''}`);log(report.at(-1));
   }else{
    if(brief.kind==='news')state.failures[topic]=(state.failures[topic]||0)+1;
    report.push(`${topic}: rejected ${brief.kind}: ${problems.join('; ')}`);log(report.at(-1));
    if(brief.kind==='rubric'&&turn>=4)break;
   }
  }
 }
 store.flush();
 return {report,calls:state.calls,tokens:state.tokens,stopped:stop,missing:TOPICS.filter(t=>index.items.filter(i=>i.topic===t&&kyiv(Date.parse(i.publishedAt))===date).length<target)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const key=process.env.GEMINI_API_KEY,dir=process.argv[2];
 if(!dir)throw Error('Usage: run.mjs <news-data dir>');
 if(!key){console.log('::notice::GEMINI_API_KEY is not set. Nothing was written.');process.exit(0);}
 const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Kyiv',hour:'2-digit',hourCycle:'h23'}).format(Date.now()));
 const out=await run({dir,key,model:process.env.NEWS_WRITER_MODEL||'gemini-3.5-flash-lite',mode:process.env.NEWS_WRITER_MODE,target:Number(process.env.NEWS_TARGET)||(hour<13?1:PER_DAY)});
 const summary=`### Статті\n\n${out.report.map(r=>'- '+r.replace(/[<>`]/g,'')).join('\n')}\n\nЗапитів сьогодні: ${out.calls} з ${MAX_CALLS}. Токенів: ${out.tokens}.${out.missing.length?' Бракує: '+out.missing.join(', ')+'.':''}\n`;
 if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary);
 // Articles already written are saved by the next step; the red mark tells the owner to look.
 if(out.stopped&&!out.report.some(r=>!r.includes('rejected'))){console.log('::error::The writer stopped before the first article. See the summary.');process.exitCode=2;}
}
