/** What to write about when the owner's list has nothing left for a category and nothing happened in the world or the sky.
 * The old shelf went wrong because the date picked a pose or a card and a headline was invented afterwards.
 * Here the question a stranger would ask comes first; the facts are still only our own pages. */
import {SIGNS} from '../../apps/web/lib/horoscope-signs.ts';
import {FEELINGS} from '../../apps/web/lib/moon-feelings.ts';
import {ELEMENT_PAIR,LOVE_STYLE} from '../../apps/web/lib/compatibility-texts.ts';
import {ALL_PAIRS,elementKey} from '../../apps/web/lib/compatibility.ts';
import {NAKSHATRA_GUIDES} from '../../apps/web/lib/nakshatra-guides.ts';
import {TAROT_LIBRARY} from '../../apps/web/lib/tarot-meanings.ts';
import {PEDIA_ARTICLES} from '../../apps/web/lib/pedia-content.ts';
import {YOGA_PRACTICES} from '../../apps/web/lib/yoga-content.ts';
import {QUESTIONS,cardOfDay} from '../../apps/web/lib/today-notes.ts';
import {POSES,SITTINGS} from './library.mjs';
import {PICTURE} from './cards.mjs';
import {TITHI_LORE} from './tithis.mjs';
import {rubricBrief} from './rubrics.mjs';
import {checkOne} from './gate.mjs';
const both=x=>x.uk+' / '+x.en,link=(path,uk,en)=>[{path,label:{uk,en}}];
export const OWN='own:',REST=45,GOOD=7,HONEST=8;
const NAME={uk:'Колонка',en:'Column'};
const sign=s=>`${both(s)}: born ${both(s.western)}; element ${both(s.element)}; ruler ${both(s.ruler)}; ${both(s.traits)}.`;
const card=c=>[both(c.name),'На малюнку: '+PICTURE[c.slug]+'.',...['k','u','r','l','w','a'].map(k=>both({uk:String(c.uk[k]),en:String(c.en[k])}))].join('\n');
const page=a=>({id:'page-'+a.slug,facts:both(a.title)+'\n'+a.sections.map(s=>both(s.title)+'\n'+s.paragraphs.map(both).join('\n')).join('\n'),links:link('pedia/'+a.slug,'Докладніше в енциклопедії','More in our encyclopedia')});
const pages=(...cats)=>PEDIA_ARTICLES.filter(a=>cats.includes(a.category)).map(page);
/** Packs of facts for one category; one pack makes one article. */
export function packs(topic,date){
 if(topic==='astrology')return [...SIGNS.map((s,i)=>({id:'sign-'+s.slug,facts:[sign(s),'In love: '+both(LOVE_STYLE[i]),'When the Moon is in this sign at birth: '+both(FEELINGS[i]),'The sign people know is the place of the Sun on the day of birth; the Moon and the rising sign are read too.'].join('\n'),links:link('horoscope','Гороскоп для вашого знака','Horoscope for your sign')})),
  ...ALL_PAIRS.map(({a,b})=>({id:'pair-'+a.slug+'-'+b.slug,facts:['The couple or friends '+both(a)+' and '+both(b)+'.',sign(a),both(LOVE_STYLE[a.n-1]),...(a===b?[]:[sign(b),both(LOVE_STYLE[b.n-1])]),'Together: '+both(ELEMENT_PAIR[elementKey(a,b)].text),'The Sun sign alone does not decide: the Moon, Venus and Mars are compared too.'].join('\n'),links:link('horoscope/compatibility','Перевірити свою пару','Check your match')})),...pages('western')];
 if(topic==='jyotish')return [...NAKSHATRA_GUIDES.map(g=>({id:'star-'+g.slug,facts:['The Indian zodiac has 27 stars of the Moon, nakshatras; a person’s star is the one where the Moon stood at birth. This one: '+both(g.name),'Deity: '+both(g.deity),'Symbol: '+both(g.symbol),both(g.essence),both(g.moon)].join('\n'),links:link('nakshatra/'+g.slug,'Усе про зорю '+g.name.uk,'All about '+g.name.en)})),...pages('jyotish')];
 // The sky changes, so a guide to it may return every other week.
 if(topic==='astronomy'){const b=rubricBrief('astronomy',date);return [{id:'sky-'+date.slice(0,7)+(Number(date.slice(8))>15?'b':'a'),facts:b.facts,links:b.links,extra:b.angle},...pages('astronomy')];}
 if(topic==='tarot')return [...TAROT_LIBRARY.map(c=>({id:'card-'+c.slug,facts:card(c),links:[{path:'tarot/cards/'+c.slug,label:c.name}]})),...pages('tarot')];
 if(topic==='yoga')return [...POSES.map(p=>({id:'pose-'+p.name.en.toLowerCase().replace(/[^a-z]+/g,'-').replace(/^-|-$/g,''),facts:p.facts,links:link('yoga','Практики йоги','Yoga practices')})),
  ...YOGA_PRACTICES.map(p=>({id:'practice-'+p.slug,facts:[both(p.title),both(p.subtitle),both(p.purpose),both(p.preparation),...p.steps.map(s=>both(s.name)+': '+both(s.guide)),'Safety: '+both(p.safety)].join('\n'),links:link('yoga','Практики йоги','Yoga practices')}))];
 if(topic==='meditation')return SITTINGS.map(p=>({id:'sit-'+p.name.en.toLowerCase().replace(/[^a-z]+/g,'-').replace(/^-|-$/g,''),facts:p.facts,links:link('yoga','Йога та медитація','Yoga and meditation')}));
 if(topic==='vedic')return [...TITHI_LORE.map((t,i)=>({id:'lore-'+(i+1),facts:'In India the month is counted by the Moon: 30 lunar days, tithis, each with its own deity. From the tradition:\n'+t,links:link('panchanga','Календар Місяця на сьогодні','The Moon calendar for today')})),...pages('panchanga')];
 return QUESTIONS.map((q,i)=>{const c=cardOfDay('2026-0'+(1+i%9)+'-'+String(10+i%18));return {id:'question-'+i,facts:'Question to oneself: '+both(q)+'\nA picture to think with, a Tarot card:\n'+card(c),links:[{path:'tarot/cards/'+c.slug,label:c.name}]};});
}
/** The same day gives the same order, another day another one. */
const roll=(id,seed)=>{let h=2166136261;for(const c of seed+'|'+id)h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>15;h=Math.imul(h,2246822507);return (h^h>>>13)>>>0;};
/** A pack rests for six weeks: the same page can answer another question later. */
export const free=(topic,date,used,now,n=4,skip=0)=>packs(topic,date).filter(p=>!(now-Date.parse(used[OWN+topic+':'+p.id])<REST*864e5)).sort((a,b)=>roll(a.id,date)-roll(b.id,date)).slice(skip,skip+n);
/** Words a newcomer does not know may stand in a headline only when the next words explain them. */
const TERMS=/(тітхі|накшатр|екадаш|панчанг|амавас|прадош|джйотіш|дхарм|лагн|аянамш|даш[аіуи](?!\p{L})|асцендент|десцендент|тратак|джап|шавасан|асан[аиуі]|аркан|пентакл)\p{L}*(.?)/iu;
export const riddle=title=>{const m=TERMS.exec(title);return !!m&&!/[,:(]/.test(m[2]);};
const clean=t=>String(t||'').trim().replace(/[.!]$/,'');
const words=t=>new Set((clean(t).toLowerCase().match(/\p{L}{4,}/gu)||[]).map(w=>w.slice(0,5)));
/** Too close to a headline that is already on the site. */
export const same=(t,known)=>{const a=words(t);return known.some(k=>{const b=words(k);let n=0;for(const w of a)if(b.has(w))n++;return n>=3&&n/Math.min(a.size,b.size)>=.6;});};
/** A stranger's eye: marks from 1 to 10; the lower of «clear» and «open» counts. A title without marks gets nothing. */
export async function rate(titles,call){
 const r=await call('open',[titles]),out=titles.map(()=>0);
 for(const m of Array.isArray(r?.marks)?r.marks:[])if(Number.isInteger(m?.n)&&m.n>=1&&m.n<=titles.length)out[m.n-1]=Math.min(Number(m.clear)||0,Number(m.open)||0);
 return out;
}
/** The best question for the free packs, or null: a day without a good one stays without an article. */
export async function idea(topic,date,{call,used={},known=[],now,liked=[],log=()=>{}}){
 // When four packs give no question worth opening, the next four get a chance.
 for(let round=0;round<2;round++){
  const pool=free(topic,date,used,now,4,round*4);if(!pool.length)break;
  const r=await call('ideas',[topic,pool.map(p=>p.facts.slice(0,2500)),{date,liked,known:known.slice(0,25)}]);
  const list=(Array.isArray(r?.ideas)?r.ideas:[]).filter(x=>pool[x?.pack-1]&&clean(x.title).length>=15&&clean(x.title).length<=100&&!riddle(x.title)&&!same(x.title,known)).slice(0,12);
  const marks=list.length?await rate(list.map(x=>clean(x.title)),call):[],best=list.map((x,i)=>({...x,mark:marks[i]})).sort((a,b)=>b.mark-a.mark)[0];
  log(topic+' ideas: '+(list.map((x,i)=>marks[i]+' «'+clean(x.title)+'»').join(' | ')||'none'));
  if(!best||best.mark<GOOD)continue;
  const p=pool[best.pack-1],title=clean(best.title);
  return {kind:'rubric',topic,day:null,rubric:NAME,facts:p.facts,links:p.links,sources:[],sourceTexts:[],key:OWN+topic+':'+p.id,headline:title,
   angle:`Тема: «${title}». Дайте відповідь на це запитання у вступі, далі поясніть новачкові. ${String(best.angle||'').slice(0,300)} ${p.extra||''} Незнайоме слово поясніть одразу.`};
 }
 return null;
}
/** The headline decides whether anybody opens the text, so it is chosen apart from it, and it may not promise
 * more than the text says. Null: none is good enough. */
export async function headline(draft,brief,{call,known=[],log=()=>{}}){
 const r=await call('titles',[brief,draft,known.slice(0,10)]),pairs=[{uk:draft.uk.title,en:draft.en.title},...(Array.isArray(r?.titles)?r.titles:[])].map(t=>({uk:clean(t?.uk),en:clean(t?.en)}))
  .filter(t=>!riddle(t.uk)&&!same(t.uk,known)&&['uk','en'].every(k=>!checkOne({...draft[k],title:t[k]},k,brief).length)).slice(0,8);
 if(!pairs.length)return null;
 const marks=await rate(pairs.map(t=>t.uk),call),asked=await call('honest',[draft.uk,pairs.map(t=>t.uk)]);
 const honest=pairs.map((_,i)=>Number((Array.isArray(asked?.marks)?asked.marks:[]).find(m=>m?.n===i+1)?.honest)||0),fit=marks.map((m,i)=>honest[i]>=HONEST?m:0),i=fit.indexOf(Math.max(...fit));
 log(brief.topic+' headlines: '+pairs.map((t,k)=>marks[k]+'/'+honest[k]+' «'+t.uk+'»').join(' | '));
 return fit[i]<GOOD?null:{uk:{...draft.uk,title:pairs[i].uk},en:{...draft.en,title:pairs[i].en},mark:fit[i]};
}
