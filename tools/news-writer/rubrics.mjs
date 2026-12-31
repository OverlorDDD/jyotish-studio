/** Articles from what Galaxiora already knows. The model gets only our own texts and
 * calculations as facts, so there is nothing for it to invent. */
import {daySky,shiftDate,kyivParts,longitude,gap,kyivInstant} from '../../apps/web/lib/sky/day-sky.ts';
import {aspectTitle,PLANET_NAME} from '../../apps/web/lib/sky/reading.ts';
import {EFFECT,STYLE,STAY} from '../../apps/web/lib/sky/texts.ts';
import {POSES,SITTINGS,LOOK,seasonSky} from './library.mjs';
import {PICTURE} from './cards.mjs';
import {TITHI_LORE} from './tithis.mjs';
import {STAR_WORK} from '../../apps/web/lib/sky/vedic-texts.ts';
import {starClass,vedicDay} from '../../apps/web/lib/sky/vedic-sky.ts';
import {TITHI_NOTE,QUESTIONS,cardOfDay,moonLight,nextLunation} from '../../apps/web/lib/today-notes.ts';
import {nakshatraByNumber} from '../../apps/web/lib/nakshatra-guides.ts';
import {SIGNS} from '../../apps/web/lib/horoscope-signs.ts';
import {BREATHING_PATTERNS} from '../../apps/web/lib/breathing-patterns.ts';
const l=(uk,en)=>({uk,en}),day=date=>Math.round(Date.parse(date+'T00:00:00Z')/864e5);
export const RUBRIC_NAME={astrology:l('Планета в русі','A planet on the move'),jyotish:l('Зоря дня','Star of the day'),astronomy:l('Вечірнє небо','The evening sky'),tarot:l('Дві карти поруч','Two cards together'),
 yoga:l('Практика до дня','Practice for the day'),meditation:l('П’ять тихих хвилин','Five quiet minutes'),vedic:l('Місячний день','The lunar day'),'self-development':l('Питання й карта','A question and a card')};
const both=x=>x.uk+' / '+x.en;
/** Where each naked-eye planet stands against the Sun: evening sky east of it, morning sky west. */
export function visible(date){
 const t=kyivInstant(date,18),sun=longitude('Sun',t);
 return ['Mercury','Venus','Mars','Jupiter','Saturn'].map(b=>{const e=gap(longitude(b,t),sun),a=Math.round(Math.abs(e));
  return {body:b,elongation:a,when:a<15?'hidden':a>150?'all night':e>0?'evening':a>100?'late night and morning':'morning'};});
}
const spoken=date=>{const f=lang=>new Intl.DateTimeFormat(lang,{timeZone:'UTC',day:'numeric',month:'long'}).format(new Date(date+'T12:00:00Z'));return {uk:f('uk-UA'),en:f('en-GB')};};
/** One planet stays in a sign for weeks, so each day looks at it from another side. */
const LENS=['a conversation that has been put off','work with a deadline','closeness between two people','the home and those who live in it','a quarrel and making peace','a purchase one keeps thinking about, without money advice','rest and one’s own pace, without health advice'];
/** `turn` 0 or 1: two rubrics of one topic on one day must differ.
 * `why` is a reason from topics.mjs: the column is then about that event and its day. The daily run writes only such columns. */
export function rubricBrief(topic,date,turn=0,why=null){
 // A planet has settled in its new sign, and its next stay is known, on the day after the change.
 const target=why?shiftDate(why.date,topic==='astrology'?1:0):shiftDate(date,turn),n=day(date)*2+turn,v=vedicDay(why?why.date:shiftDate(date,1+turn));
 const personal=['Venus','Mercury','Mars'];
 let facts='',links=[],angle='';
 if(topic==='astrology'){
  const s=daySky(target),b=why?.body||personal[n%3],st=s.stays[b],sign=SIGNS[st.sign-1],moon=SIGNS[Math.floor(longitude('Moon',kyivInstant(target,12))/30)];
  facts=[`Date ${target}. ${both(PLANET_NAME[b])} is in ${both({uk:sign.uk,en:sign.en})} (tropical zodiac) until ${kyivParts(Date.parse(st.until)).date}; ${st.retrograde?'retrograde':'direct'} motion.`,both(STYLE[b][st.sign-1]),`At noon the Moon is in ${both({uk:moon.uk,en:moon.en})}.`,
   ...[1,4,7,10].map(h=>(h+n-1)%12+1).map(h=>{const who=SIGNS[(st.sign-h+12)%12];return 'For people with the Sun in '+both({uk:who.uk,en:who.en})+': '+both(STAY[b][h-1]);}),...s.aspects.slice(0,3).map(a=>`${kyivParts(Date.parse(a.at)).time} Kyiv: ${both(aspectTitle(a))}. ${both(EFFECT[a.body][a.quality][n%2])}`)].join('\n');
  links=[{path:'horoscope',label:l('Гороскоп для вашого знака','Horoscope for your sign')}];angle=(why?'Say what changes when the planet moves into this sign and until what date it stays. ':'Look at this placement through one thing only: '+LENS[n%LENS.length]+'. ')+'Then the signs from the facts, and one sensible step. Say once that this is the Western (tropical) zodiac.';
 }else if(topic==='jyotish'){
  const g=nakshatraByNumber(why?.star||v.star);
  facts=[`Date ${v.date}. The Moon is in nakshatra ${both(g.name)}.`,'Deity: '+both(g.deity),'Symbol: '+both(g.symbol),both(g.essence),both(g.moon),both(STAR_WORK[starClass(v.star)])].join('\n');
  links=[{path:'nakshatra/'+g.slug,label:l('Усе про накшатру '+g.name.uk,'All about '+g.name.en)}];angle=(why?'Begin with the New or Full Moon named in the reason and the star it falls in. ':'Begin with the symbol or the deity as an image. ')+'Then what this star is good for, what to leave for another day, and people born under it.';
 }else if(topic==='astronomy'){
  const t=kyivInstant(target,18),m=nextLunation(target);
  facts=[`Evening of ${target}. The Moon is ${moonLight(t)}% lit. Next ${m.kind==='new'?'New':'Full'} Moon: ${m.date} at ${m.time} Kyiv time.`,...visible(target).map(p=>`${both(PLANET_NAME[p.body])}: ${p.elongation}° from the Sun, ${p.when==='hidden'?'too close to the Sun to see':p.when==='all night'?'visible most of the night':'visible in the '+p.when+' sky'}.${p.when==='hidden'?'':' '+LOOK[p.body]}`),seasonSky(target),'Planets shine steadily, stars twinkle. Eyes need about 20 minutes in the dark; a phone screen resets them.',m.kind==='new'?'The Moon is shrinking towards New Moon: it rises later every night and leaves dark evenings for faint stars.':'The Moon is growing towards Full Moon: it is already up in the evening and hides faint stars, but its craters are sharpest along the edge of the shadow.'].join('\n');
  links=[{path:'panchanga',label:l('Календар неба','Sky calendar')}];angle=(why?'Begin with the meeting of the Moon and the planet: it is the reason to go out. ':'')+'Take a beginner outside: what to find first, what next, how to be sure it is the right point of light. Skip planets that cannot be seen. No astrology in this one.';
 }else if(topic==='tarot'){
  const a=cardOfDay(shiftDate(date,30+turn)),b=cardOfDay(shiftDate(date,47+turn*3));
  facts=[a,b].map(c=>both(c.name)+'\nНа малюнку: '+PICTURE[c.slug]+'.\n'+['k','u','l','w','a'].map(k=>both({uk:String(c.uk[k]),en:String(c.en[k])})).join('\n')).join('\n---\n');
  links=[a,b].map(c=>({path:'tarot/cards/'+c.slug,label:c.name}));angle='What happens between these two cards when they fall side by side. Begin with their contrast, then love, work, advice.';
 }else if(topic==='yoga'){
  const p=POSES[(n*5)%POSES.length],b=BREATHING_PATTERNS[n%BREATHING_PATTERNS.length];
  facts=[p.facts,'Breathing after the pose, sitting: '+[b.title,b.summary,b.safety].map(both).join(' ')].join('\n');
  links=[{path:'yoga',label:l('Практики йоги','Yoga practices')}];angle='Teach this one pose to a person at home: how to enter, what to feel, the usual mistake, how to leave it. Breathing comes only after the pose, never inside it. Keep the safety note in full meaning.';
 }else if(topic==='meditation'){
  const p=SITTINGS[(n*3)%SITTINGS.length];
  facts=p.facts;
  links=[{path:'yoga',label:l('Йога та медитація','Yoga and meditation')}];angle='Lead the reader through these minutes from the first to the last. Say plainly what goes wrong and what to do then. Keep the safety note in full meaning.';
 }else if(topic==='vedic'){
  const tithi=why?.tithi||v.tithi,k=tithi===30?16:(tithi-1)%15+1;
  facts=[`Date ${v.date}. Tithi ${k} (${tithi<=15?'waxing':'waning'} Moon). ${both(TITHI_NOTE[k-1])}`,TITHI_LORE[k-1]].join('\n');
  links=[{path:'panchanga',label:l('Панчанга дня','Panchanga of the day')}];angle='Tell the story of the deity or the festival of this lunar day, then two small things a person can do at home in its spirit. The festivals named in the facts fall in other months: do not say they happen on this date. Do not mention the Moon’s star.';
 }else{
  const q=QUESTIONS[(n*4+1)%QUESTIONS.length],c=cardOfDay(shiftDate(date,11+turn*5));
  facts=['Question: '+both(q),'Card: '+both(c.name),'На малюнку: '+PICTURE[c.slug]+'.',...['k','u','a'].map(k=>both({uk:String(c.uk[k]),en:String(c.en[k])}))].join('\n');
  links=[{path:'tarot/cards/'+c.slug,label:c.name}];angle='An essay around the question. Begin with one recognisable scene from ordinary life, let the card answer it as a picture, end with one five-minute exercise with a pen.';
 }
 if(why)facts='Reason for the column: '+why.why+'.\n'+facts;
 return {kind:'rubric',topic,day:why?spoken(why.date):['jyotish','vedic'].includes(topic)?spoken(v.date):['astrology','astronomy'].includes(topic)?spoken(target):null,rubric:RUBRIC_NAME[topic],facts,links,angle,sources:[],sourceTexts:[],key:why?.key||topic+':'+date+':'+turn,...(why?{name:why.name}:{})};
}
