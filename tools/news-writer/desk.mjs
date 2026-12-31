/** The editorial desk. Several drafts, the code picks the best, sentences are mended one by one,
 * the critic checks the facts, false claims are cut out by code. A weak text is not printed. */
import {checkOne,check,shaped} from './gate.mjs';
import {lint} from './lint.mjs';
import {verdict} from './gemini.mjs';
import {applyPatches,orphans,dedupe} from './patch.mjs';
export const FIT=4,DRAFTS=3;
/** Marks: concrete, useful, natural, fresh. A small model gives 5 or 6 to good texts too, so the marks
 * only stop the plainly weak ones. Invented facts and the code's own remarks decide the rest. */
export const passes=m=>m.length===4&&m.every(x=>x>=5)&&m.reduce((a,b)=>a+b,0)>=23;
/** Nobody reads the robot's own choice before the readers do, so it has to be better than «passable». */
export const strict=m=>passes(m)&&m.every(x=>x>=6)&&m.reduce((a,b)=>a+b,0)>=25;
/** `call(role,args)` returns the model's value; it throws when the budget is spent. */
export async function produce(brief,{call,past={uk:[],en:[]},recent=[],forms=[''],samples=[],words,pass=passes}){
 const look=(raw,k)=>{const a=shaped(raw)?dedupe(raw):raw,hard=checkOne(a,k,{...brief,samples});if(!shaped(a))return {a,hard,notes:[],cost:99};
  return {a,hard,...lint(a,k,{facts:brief.facts+'\n'+brief.sourceTexts.join('\n'),past:past[k],day:brief.day,rubric:brief.rubric,...(words?{words}:{})})};};
 const worth=x=>x.hard.length*10+x.cost,fit=x=>!x.hard.length&&x.cost<=FIT;
 /** Asks for replacements of the marked sentences; a change that makes things worse is dropped. */
 const mend=async(x,k,role,tries)=>{
  for(let i=0;i<tries&&!fit(x)&&shaped(x.a);i++){
   const r=await call(role,[brief,x.a,[...x.hard,...x.notes].slice(0,12)]),y=look(applyPatches(x.a,r?.changes).article,k);
   if(worth(y)<worth(x))x=y;
  }
  return x;
 };
 const titles=recent.slice(0,10).map(r=>r.titleUk||r.title),drafts=[],log=[];
 for(let i=0;i<DRAFTS;i++){
  const x=look(await call('write',[brief,{form:forms[i%forms.length],titles,samples}]),'uk');
  drafts.push(x);
  // The strong free models give some twenty drafts a day each: a good draft is not asked for twice.
  if(!x.hard.length&&x.cost<=2.5)break;
 }
 drafts.sort((x,y)=>worth(x)-worth(y));
 let marks=null;
 for(const first of drafts.slice(0,2)){
  let x=await mend(first,'uk','patch',2);
  if(!fit(x)){log.push(...x.hard,...x.notes);continue;}
  let good=false;
  for(let round=0;round<3;round++){
   const v=verdict(await call('judge',[brief,x.a]),x.a,brief.facts);
   if(!v){log.push('critic gave no verdict');break;}
   marks=v.marks;
   if(!v.lies.length&&pass(marks)){good=true;break;}
   log.push('critic '+marks.join('/'),...v.lies.map(c=>'not in the facts: '+c.quote.slice(0,120)));
   if(round===2)break;
   // False claims go first and without discussion; then the critic's own replacements, if they help.
   const cut=look(applyPatches(x.a,v.lies).article,'uk'),better=look(applyPatches(cut.a,v.weak).article,'uk');
   let y=better.hard.length<=cut.hard.length&&better.cost<=Math.max(FIT,cut.cost)?better:cut;
   const torn=orphans(x.a,y.a).slice(0,4);
   if(torn.length){
    const r=await call('patch',[brief,y.a,torn.map(o=>`перед реченням «${o.left}» вилучено інше («${o.gone.slice(0,160)}»). Перепишіть це речення так, щоб воно було зрозуміле без вилученого`)]);
    const z=look(applyPatches(y.a,r?.changes).article,'uk');if(z.hard.length<=y.hard.length&&z.cost<=Math.max(FIT,y.cost))y=z;
   }
   y=await mend(y,'uk','patch',1);
   if(!fit(y)){log.push(...y.hard,...y.notes);break;}
   const clean=v.lies.length>0&&pass(marks);x=y;
   if(clean){good=true;break;}
  }
  if(!good)continue;
  let en=look(await call('english',[brief,x.a]),'en');if(!shaped(en.a))en=look(await call('english',[brief,x.a]),'en');
  en=await mend(en,'en','patchEn',2);
  if(!fit(en)){log.push(...en.hard,...en.notes);continue;}
  const draft={uk:x.a,en:en.a},last=check(draft,{...brief,samples},recent);
  if(last.length){log.push(...last);continue;}
  return {draft,problems:[],marks,cost:{uk:x.cost,en:en.cost}};
 }
 return {draft:null,problems:[...new Set(log)].slice(0,8),marks,rejected:drafts[0]?.a};
}
