/** The editorial desk: author → code check → editor → critic → English → last gate.
 * A text that does not get better is not printed; the next subject is tried instead. */
import {checkOne,check,shaped} from './gate.mjs';
import {lint} from './lint.mjs';
import {verdict} from './gemini.mjs';
export const FIT=4,MARK=7;
/** `call(role,args)` returns the model's value; it throws Stop when the budget is spent. */
export async function produce(brief,{call,past={uk:[],en:[]},recent=[],form='',words}){
 const look=(a,k)=>{const hard=checkOne(a,k,brief);if(!shaped(a))return {hard,notes:[],cost:99};
  return {hard,...lint(a,k,{facts:brief.facts+'\n'+brief.sourceTexts.join('\n'),past:past[k],day:brief.day,rubric:brief.rubric,...(words?{words}:{})})};};
 const better=(x,y)=>!y||x.hard.length<y.hard.length||(x.hard.length===y.hard.length&&x.cost<y.cost);
 /** Rewrites until the text is fit, at most `tries` times, and keeps the best version seen. */
 const polish=async(a,k,role,tries,extra=[])=>{
  let best={a,...look(a,k)};if(extra.length)best.cost+=FIT+1;
  for(let i=0,notes=[...best.hard,...extra,...best.notes];i<tries&&(best.hard.length||best.cost>FIT)&&shaped(best.a);i++){
   const next=await call(role,[brief,best.a,notes.slice(0,14)]),seen={a:next,...look(next,k)};
   if(better(seen,best))best=seen;notes=[...best.hard,...best.notes];
  }
  return best;
 };
 let uk=await call('write',[brief,{form,titles:recent.slice(0,10).map(r=>r.titleUk||r.title)}]);
 if(!shaped(uk))uk=await call('write',[brief,{form}]);
 let now=await polish(uk,'uk','edit',2),marks=null;
 const fail=notes=>({draft:null,problems:notes.slice(0,6),marks});
 if(now.hard.length||now.cost>FIT)return fail([...now.hard,...now.notes]);
 for(let round=0;;round++){
  const v=verdict(await call('judge',[brief,now.a]),now.a);
  if(!v)return fail(['critic gave no verdict']);
  marks=v.marks;
  if(!v.lies.length&&v.low>=MARK)break;
  const notes=[...v.lies,...v.weak];
  if(round===2||!notes.length)return fail(['critic: '+v.marks.join('/'),...notes]);
  const before=now;now=await polish(now.a,'uk','edit',2,notes);
  if(now.a===before.a||now.hard.length||now.cost>FIT)return fail(['the edit did not help',...notes,...now.hard,...now.notes]);
 }
 const en=await polish(await call('english',[brief,now.a]),'en','editEn',2);
 if(en.hard.length||en.cost>FIT)return fail([...en.hard,...en.notes]);
 const draft={uk:now.a,en:en.a},last=check(draft,brief,recent);
 return last.length?fail(last):{draft,problems:[],marks,left:[...now.notes,...en.notes],cost:{uk:now.cost,en:en.cost}};
}
