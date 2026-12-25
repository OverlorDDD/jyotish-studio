/** Articles from what Galaxiora already knows. The model gets only our own texts and
 * calculations as facts, so there is nothing for it to invent. */
import {daySky,shiftDate,kyivParts,longitude,gap,kyivInstant} from '../../apps/web/lib/sky/day-sky.ts';
import {aspectTitle,PLANET_NAME} from '../../apps/web/lib/sky/reading.ts';
import {EFFECT,STYLE,STAY} from '../../apps/web/lib/sky/texts.ts';
import {STAR_WORK} from '../../apps/web/lib/sky/vedic-texts.ts';
import {starClass,vedicDay} from '../../apps/web/lib/sky/vedic-sky.ts';
import {TITHI_NOTE,QUESTIONS,cardOfDay,moonLight,nextLunation} from '../../apps/web/lib/today-notes.ts';
import {nakshatraByNumber} from '../../apps/web/lib/nakshatra-guides.ts';
import {SIGNS} from '../../apps/web/lib/horoscope-signs.ts';
import {YOGA_PRACTICES} from '../../apps/web/lib/yoga-content.ts';
import {BREATHING_PATTERNS} from '../../apps/web/lib/breathing-patterns.ts';
const l=(uk,en)=>({uk,en}),day=date=>Math.round(Date.parse(date+'T00:00:00Z')/864e5);
export const RUBRIC_NAME={astrology:l('Планета в русі','A planet on the move'),jyotish:l('Зоря завтрашнього дня','Tomorrow’s star'),astronomy:l('Небо цього вечора','This evening’s sky'),tarot:l('Дві карти поруч','Two cards together'),
 yoga:l('Практика до дня','Practice for the day'),meditation:l('П’ять тихих хвилин','Five quiet minutes'),vedic:l('Місячний день','The lunar day'),'self-development':l('Питання й карта','A question and a card')};
const both=x=>x.uk+' / '+x.en;
/** Where each naked-eye planet stands against the Sun: evening sky east of it, morning sky west. */
export function visible(date){
 const t=kyivInstant(date,18),sun=longitude('Sun',t);
 return ['Mercury','Venus','Mars','Jupiter','Saturn'].map(b=>{const e=gap(longitude(b,t),sun),a=Math.round(Math.abs(e));
  return {body:b,elongation:a,when:a<15?'hidden':a>150?'all night':e>0?'evening':a>100?'late night and morning':'morning'};});
}
const practice=p=>[both(p.title),both(p.purpose),both(p.preparation),both(p.safety)].join('\n');
/** `turn` 0 or 1: two rubrics of one topic on one day must differ. */
export function rubricBrief(topic,date,turn=0){
 const target=shiftDate(date,turn),n=day(date)*2+turn,v=vedicDay(shiftDate(date,1+turn));
 const personal=['Venus','Mercury','Mars'];
 let facts='',links=[],angle='';
 if(topic==='astrology'){
  const s=daySky(target),b=personal[n%3],st=s.stays[b],sign=SIGNS[st.sign-1];
  facts=[`Date ${target}. ${both(PLANET_NAME[b])} is in ${both({uk:sign.uk,en:sign.en})} (tropical zodiac) until ${kyivParts(Date.parse(st.until)).date}; ${st.retrograde?'retrograde':'direct'} motion.`,both(STYLE[b][st.sign-1]),
   ...[1,4,7,10].map(h=>{const who=SIGNS[(st.sign-h+12)%12];return 'For people with the Sun in '+both({uk:who.uk,en:who.en})+': '+both(STAY[b][h-1]);}),...s.aspects.slice(0,3).map(a=>`${kyivParts(Date.parse(a.at)).time} Kyiv: ${both(aspectTitle(a))}. ${both(EFFECT[a.body][a.quality][n%2])}`)].join('\n');
  links=[{path:'horoscope',label:l('Гороскоп для вашого знака','Horoscope for your sign')}];angle='Explain how this placement feels in talks, love or work, and one sensible step.';
 }else if(topic==='jyotish'){
  const g=nakshatraByNumber(v.star);
  facts=[`Date ${v.date}. The Moon is in nakshatra ${both(g.name)}.`,'Deity: '+both(g.deity),'Symbol: '+both(g.symbol),both(g.essence),both(g.moon),both(STAR_WORK[starClass(v.star)])].join('\n');
  links=[{path:'nakshatra/'+g.slug,label:l('Усе про накшатру '+g.name.uk,'All about '+g.name.en)}];angle='What this star is good for, what to leave for another day, and what it means for people born under it.';
 }else if(topic==='astronomy'){
  const t=kyivInstant(target,18),m=nextLunation(target);
  facts=[`Evening of ${target}. The Moon is ${moonLight(t)}% lit. Next ${m.kind==='new'?'New':'Full'} Moon: ${m.date} at ${m.time} Kyiv time.`,...visible(target).map(p=>`${both(PLANET_NAME[p.body])}: ${p.elongation}° from the Sun, ${p.when==='hidden'?'too close to the Sun to see':p.when==='all night'?'visible most of the night':'visible in the '+p.when+' sky'}.`)].join('\n');
  links=[{path:'panchanga',label:l('Календар неба','Sky calendar')}];angle='Tell a beginner what to look for tonight and how to recognise it. No astrology in this one.';
 }else if(topic==='tarot'){
  const a=cardOfDay(shiftDate(date,30+turn)),b=cardOfDay(shiftDate(date,47+turn*3));
  facts=[a,b].map(c=>both(c.name)+'\n'+['k','u','l','w','a'].map(k=>both({uk:String(c.uk[k]),en:String(c.en[k])})).join('\n')).join('\n---\n');
  links=[a,b].map(c=>({path:'tarot/cards/'+c.slug,label:c.name}));angle='How the two cards change each other when they fall side by side: in love, at work, as advice.';
 }else if(topic==='yoga'){
  const list=YOGA_PRACTICES.filter(p=>p.category!=='meditation'),p=list[n%list.length],b=BREATHING_PATTERNS[n%BREATHING_PATTERNS.length],g=nakshatraByNumber(v.star);
  facts=[practice(p),both(b.title),both(b.summary),both(b.safety),`Date ${v.date}, nakshatra ${both(g.name)}. ${both(STAR_WORK[starClass(v.star)])}`].join('\n');
  links=[{path:'yoga/'+p.slug,label:p.title}];angle='A short practice that suits the mood of this day, step by step, with the safety note kept in full meaning.';
 }else if(topic==='meditation'){
  const list=YOGA_PRACTICES.filter(p=>p.category==='meditation'),p=list[n%list.length],b=BREATHING_PATTERNS[(n+1)%BREATHING_PATTERNS.length],q=QUESTIONS[(n*5)%QUESTIONS.length];
  facts=[practice(p),both(b.title),both(b.summary),both(b.safety),'Question to sit with: '+both(q)].join('\n');
  links=[{path:'yoga/'+p.slug,label:p.title}];angle='Five quiet minutes: how to sit, what to do when thoughts run, how to finish. Keep the safety note in full meaning.';
 }else if(topic==='vedic'){
  const k=v.tithi===30?16:(v.tithi-1)%15+1,g=nakshatraByNumber(v.star);
  facts=[`Date ${v.date}. Tithi ${k} (${v.tithi<=15?'waxing':'waning'} Moon). ${both(TITHI_NOTE[k-1])}`,`Nakshatra ${both(g.name)}, deity ${both(g.deity)}. ${both(STAR_WORK[starClass(v.star)])}`].join('\n');
  links=[{path:'panchanga',label:l('Панчанга дня','Panchanga of the day')}];angle='What tradition keeps this lunar day for and how a modern person can honour it at home.';
 }else{
  const q=QUESTIONS[(n*4+1)%QUESTIONS.length],c=cardOfDay(shiftDate(date,11+turn*5));
  facts=['Question: '+both(q),'Card: '+both(c.name),...['k','u','a'].map(k=>both({uk:String(c.uk[k]),en:String(c.en[k])}))].join('\n');
  links=[{path:'tarot/cards/'+c.slug,label:c.name}];angle='An honest short essay around the question, with the card as an image. One small exercise at the end.';
 }
 return {kind:'rubric',topic,rubric:RUBRIC_NAME[topic],facts,links,angle,sources:[],sourceTexts:[],key:topic+':'+date+':'+turn};
}
