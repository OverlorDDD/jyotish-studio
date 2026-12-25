/** Decides whether a draft may be published. No AI and no exceptions: a draft that
 * fails twice is not published. Returns a list of problems, empty when all is well. */
import {tokens,overlap} from './leads.mjs';
const all=a=>[a.title,a.lead,...a.sections.flatMap(s=>[s.heading,...s.paragraphs])];
export const textOf=a=>all(a).join('\n');
const words=t=>t.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}’'-]+/gu)||[];
const isText=(v,min,max)=>typeof v==='string'&&v.trim().length>=min&&v.length<=max;
export function shape(d){
 const out=[];
 for(const k of ['uk','en']){
  const a=d?.[k];
  if(!a||!isText(a.title,15,110)||!isText(a.lead,50,330)||!Array.isArray(a.sections)||a.sections.length<2||a.sections.length>5||
   !a.sections.every(s=>s&&isText(s.heading,4,110)&&Array.isArray(s.paragraphs)&&s.paragraphs.length&&s.paragraphs.length<=5&&s.paragraphs.every(p=>isText(p,30,1300))))out.push(k+': wrong structure');
 }
 return out;
}
/** Numbers of two digits and more, so «2027», «13,42» and «1 300» compare equal in any spelling. */
export const numbers=t=>[...t.replace(/(\d)[\s\u00a0\u202f](?=\d{3}\b)/g,'$1').matchAll(/\d+(?:[.,:]\d+)*/g)].map(m=>m[0].replace(/[.,:]/g,'')).filter(x=>x.length>1).map(x=>x.replace(/^0+/,''));
const COMMON=new Set(('monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december sun moon mercury venus mars jupiter saturn uranus neptune pluto earth rahu ketu '+
 'aries taurus gemini cancer leo virgo libra scorpio sagittarius capricorn aquarius pisces galaxiora kyiv ukraine europe america american indian india vedic hindu buddhist sanskrit english western tarot jyotish yoga western milky way north south east west nakshatra tithi panchanga full new god gods christmas i').split(' '));
/** Headings are often in Title Case, so only the lead and the paragraphs are read for names. */
export function strangers(en,facts){
 const known=new Set(words(facts)),out=new Set();
 for(const line of [en.lead,...en.sections.flatMap(s=>s.paragraphs)])for(const sentence of line.split(/(?<=[.!?:“"])\s+/))
  for(const m of [...sentence.matchAll(/(?<=[\p{L},;)] )\p{Lu}[\p{L}’'-]+/gu)]){const w=m[0].toLowerCase().replace(/[’']s?$/,'');if(!known.has(w)&&!known.has(w+'s')&&!COMMON.has(w)&&!COMMON.has(w.replace(/s$/,'')))out.add(m[0]);}
 return [...out];
}
/** The longest run of words shared with a source. */
export function longestRun(text,source){
 const a=words(text),index=new Map();words(source).forEach((w,i)=>{if(!index.has(w))index.set(w,[]);index.get(w).push(i);});
 let best=0,previous=new Map();
 for(const w of a){const now=new Map();for(const i of index.get(w)||[]){const n=(previous.get(i-1)||0)+1;now.set(i,n);if(n>best)best=n;}previous=now;}
 return best;
}
const BAD=[[/https?:|www\.|<[a-z/]|\]\(|\*\*|^#+ /im,'markup or a link in the text'],[/as an ai|language model|мовн\S+ модел|штучн\S+ інтелект\S* (написа|створ)/i,'the model speaks about itself'],
 [/guarantee|will definitely|certainly will|гаранту|неодмінно станеться|обов.язково станеться|точно станеться/i,'a promise'],[/\bcures?\b|\bheals? (your )?(disease|depression|cancer|illness)|treats? (disease|depression|anxiety)|виліку|лікує (хвороб|депрес|тривог|рак)|замість лікаря|припиніть приймати/i,'a medical claim'],
 [/investment advice|invest in|інвестуйте|купуйте акції/i,'a money tip']];
export function check(draft,brief,recent=[]){
 const out=shape(draft);if(out.length)return out;
 const uk=textOf(draft.uk),en=textOf(draft.en),facts=brief.facts+'\n'+brief.sourceTexts.join('\n');
 for(const [k,t] of [['uk',uk],['en',en]]){
  const n=words(t).length;if(n<200||n>800)out.push(k+': '+n+' words, need 300–550');
  for(const [re,why] of BAD)if(re.test(t))out.push(k+': '+why);
 }
 const letters=uk.match(/\p{L}/gu)||[],cyrillic=uk.match(/[а-яіїєґ]/gi)||[];
 if(cyrillic.length/letters.length<.85)out.push('uk: too much Latin text');
 if(/[ыэъё]/i.test(uk))out.push('uk: Russian letters');
 if(/(^|[^\p{L}’'-])(ти|тебе|тобі|твій|твоя|твоє|твої|твою)(?=[^\p{L}’'-]|$)/iu.test(uk))out.push('uk: address the reader as «ви»');
 if(/[а-яіїєґ]/i.test(en))out.push('en: Cyrillic text');
 const have=new Set(numbers(facts));
 const odd=[...new Set([...numbers(uk),...numbers(en)])].filter(n=>!have.has(n));if(odd.length)out.push('numbers absent from the facts: '+odd.slice(0,6).join(', '));
 const names=strangers(draft.en,facts);if(names.length>2)out.push('names absent from the facts: '+names.slice(0,6).join(', '));
 for(const s of brief.sourceTexts){const run=longestRun(en,s);if(run>=9)out.push('en: '+run+' words in a row repeat a source');}
 if(['yoga','meditation'].includes(brief.topic)&&brief.kind==='rubric'&&!/зупин|припин|не форсу|не тисн|болить|біль|болю|вагітн|лікар|фахів|спеціаліст/iu.test(uk))out.push('uk: the safety note is missing');
 const title=tokens(draft.en.title);if(recent.some(r=>overlap(tokens(r.title),title)>=.8&&title.size>2))out.push('the title repeats a recent article');
 return out;
}
