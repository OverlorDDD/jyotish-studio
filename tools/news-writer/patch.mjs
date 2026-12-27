/** Sentence surgery. The model names a sentence and its replacement; the code puts it in place,
 * so mending one line can never spoil the rest, which whole rewrites kept doing. */
const flat=s=>s.replace(/\s+/g,' ').replace(/[’ʼ`]/g,"'").replace(/[“”„]/g,'"');
const bare=s=>flat(String(s)).trim().replace(/^[«"]+(?=[^«»"]*$)|(?<=^[^«»"]*)[»"]+$/g,'').trim();
/** Same text with single spaces and plain quotes keeps its length only per character, so map back by index. */
function locate(text,quote){
 let plain='',map=[];
 for(let i=0;i<text.length;i++){const c=flat(text[i]);if(c===' '&&plain.endsWith(' '))continue;plain+=c;map.push(i);}
 const q=bare(quote);if(q.length<8)return null;
 const at=plain.indexOf(q);return at<0?null:[map[at],map[at+q.length-1]+1];
}
const END=/[.!?…]/;
function sentence(text,[from,to]){
 let a=from,b=to;while(a>0&&!(END.test(text[a-1])||(a>1&&/\s/.test(text[a-1])&&END.test(text[a-2]))))a--;
 while(b<text.length&&!END.test(text[b-1]))b++;
 while(b<text.length&&/[»"”.!?…]/.test(text[b]))b++;
 return [a,b];
}
const tidy=s=>s.replace(/\s+/g,' ').replace(/\s+([.,;:!?])/g,'$1').trim();
/** changes: [{quote,text}]; an empty text removes the whole sentence. Returns a new article. */
export function applyPatches(article,changes){
 const a=structuredClone(article);let done=0;
 const edit=(value,c,whole)=>{
  const hit=locate(value,c.quote);if(!hit)return null;
  const text=tidy(String(c.text||''));if(text.length>(hit[1]-hit[0])*3+160)return null;
  const [x,y]=!text&&whole?sentence(value,hit):hit;
  return tidy(value.slice(0,x)+(text||' ')+value.slice(y));
 };
 for(const c of (Array.isArray(changes)?changes:[]).slice(0,16)){
  if(typeof c?.quote!=='string')continue;
  let v;
  if(c.text&&(v=edit(a.title,c)))a.title=v;
  else if(c.text&&(v=edit(a.lead,c)))a.lead=v;
  else if(c.text&&a.sections.some(s=>(v=edit(s.heading,c))&&(s.heading=v.replace(/\.$/,''))));
  else if(!a.sections.some(s=>s.paragraphs.some((p,i)=>(v=edit(p,c,true))!==null&&(s.paragraphs[i]=v,true))))continue;
  done++;
 }
 for(const s of a.sections)s.paragraphs=s.paragraphs.filter(p=>p.length>=30);
 a.sections=a.sections.filter(s=>s.paragraphs.length);
 return {article:a,done};
}
/** «3 miles», «7-foot» for a reader who counts in metres. The numbers become part of the facts. */
export function metric(text){
 const unit={mile:1.609344,foot:.3048,feet:.3048,inch:2.54,pound:.45359237},name={mile:['км','km'],foot:['м','m'],feet:['м','m'],inch:['см','cm'],pound:['кг','kg']},out=new Map();
 const fmt=x=>x>=100?Math.round(x):Number(x.toPrecision(2));
 for(const m of text.matchAll(/(\d[\d,]*(?:\.\d+)?)[\s-]?(million |billion )?(miles?|feet|foot|inch(?:es)?|pounds?)\b/gi)){
  const k=m[3].toLowerCase().replace(/^(mile|pound)s$/,'$1').replace('inches','inch'),n=Number(m[1].replace(/,/g,''));if(!unit[k]||!n)continue;
  const v=fmt(n*unit[k]);out.set(m[0].trim(),`${m[0].trim()} = ${String(v).replace('.',',')} ${m[2]?.trim()==='million'?'млн ':m[2]?'млрд ':''}${name[k][0]} (${v} ${m[2]||''}${name[k][1]})`);
 }
 for(const m of text.matchAll(/(-?\d[\d,]*)\s?(?:degrees Fahrenheit|°F)/gi)){const v=Math.round((Number(m[1].replace(/,/g,''))-32)/1.8);out.set(m[0],`${m[0]} = ${v} °C`);}
 return [...out.values()].slice(0,12).join('\n');
}
/** Mending tends to say the same thing twice. Of two sentences made of the same words the shorter goes. */
const FILLER=/^(?:може|можна|якщо|коли|його|вони|воно|після|тому|цього|який|також|when|that|this|with|from|they|your|have|will|then)$/;
export function dedupe(article){
 const a=structuredClone(article),seen=[],stems=s=>[...new Set((s.toLowerCase().match(/\p{L}{4,}/gu)||[]).filter(w=>!FILLER.test(w)).map(w=>w.slice(0,5)))];
 for(const s of a.sections)s.paragraphs.forEach((p,i)=>p.split(/(?<=[.!?…])\s+/).forEach(text=>seen.push({s,i,text,w:stems(text)})));
 for(let i=0;i<seen.length;i++)for(let j=i+1;j<Math.min(seen.length,i+9);j++){
  const [x,y]=[seen[i],seen[j]];if(x.gone||y.gone||Math.min(x.w.length,y.w.length)<3)continue;
  if(x.w.filter(w=>y.w.includes(w)).length/Math.min(x.w.length,y.w.length)>=.75)(x.w.length>y.w.length?y:x).gone=true;
 }
 for(const s of a.sections){s.paragraphs=s.paragraphs.map((p,i)=>seen.filter(x=>x.s===s&&x.i===i&&!x.gone).map(x=>x.text).join(' ')).filter(p=>p.length>=30);}
 a.sections=a.sections.filter(s=>s.paragraphs.length);return a;
}
/** A cut can leave «this constellation» without the constellation. Finds sentences that lean on the one
 * just removed: they follow it in the same paragraph and open with a pronoun, or have «це/цей …» inside. */
const LEANS=/^(?:він|вона|воно|вони|його|її|їх|там|тоді|тому|так)(?!\p{L})|(?<!\p{L})(?:це|цей|ця|ці|цього|цієї|цьому|цій|цю|цим|цією|цих) \p{L}{4,}/iu;
export function orphans(before,after){
 const split=t=>t.split(/(?<=[.!?…])\s+/),kept=new Set(after.sections.flatMap(s=>s.paragraphs.flatMap(split))),out=[];
 for(const p of before.sections.flatMap(s=>s.paragraphs)){const all=split(p);for(let i=1;i<all.length;i++)if(!kept.has(all[i-1])&&kept.has(all[i])&&LEANS.test(all[i]))out.push({gone:all[i-1],left:all[i]});}
 return out;
}
