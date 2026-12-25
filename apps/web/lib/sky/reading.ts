/** Turns one day's sky into a reading for one sign. Deterministic: the same sign
 * and date always give the same text, and every line points to a real event. */
import {daySky,houseOf,kyivParts,longitude,moonThird,shiftDate,signOf,type DaySky,type MoonAspect,type Planet} from './day-sky.ts';
import {EFFECT,LUNATION,RETRO,SCENES,SEASON,SHIFT,STAY,STYLE,TENSE,WHERE,type L} from './texts.ts';

export type Moment={at:string;time:string;kind:'shift'|'aspect';body?:Planet;quality?:MoonAspect['quality'];title:L;text:L};
export type Background={body:Planet;sign:number;until:string;retrograde:boolean;text:L};
export type SignReading={date:string;sign:number;moonHouse:number;head:L;text:L;step:L;tense:L|null;moments:Moment[];background:Background[]};

export const PLANET_NAME:Record<Planet|'Moon',L>={Moon:{uk:'Місяць',en:'Moon'},Sun:{uk:'Сонце',en:'Sun'},Mercury:{uk:'Меркурій',en:'Mercury'},Venus:{uk:'Венера',en:'Venus'},Mars:{uk:'Марс',en:'Mars'},Jupiter:{uk:'Юпітер',en:'Jupiter'},Saturn:{uk:'Сатурн',en:'Saturn'}};
const WITH_UK:Record<Planet,string>={Sun:'Сонцем',Mercury:'Меркурієм',Venus:'Венерою',Mars:'Марсом',Jupiter:'Юпітером',Saturn:'Сатурном'};
const ANGLE:Record<number,L>={0:{uk:'Місяць зустрічається з ',en:'The Moon meets '},60:{uk:'Місяць у секстилі з ',en:'The Moon sextiles '},90:{uk:'Місяць у квадраті з ',en:'The Moon squares '},120:{uk:'Місяць у тригоні з ',en:'The Moon trines '},180:{uk:'Місяць навпроти: опозиція з ',en:'The Moon opposes '}};
export const aspectTitle=(a:MoonAspect):L=>({uk:ANGLE[a.angle].uk+WITH_UK[a.body],en:ANGLE[a.angle].en+(a.body==='Sun'?'the Sun':a.body)});

const waking=(iso:string)=>{const h=kyivParts(Date.parse(iso)).hour;return h>=7&&h<23;};
const WEIGHT:Record<Planet,number>={Sun:3,Venus:3,Mars:3,Mercury:2,Jupiter:2,Saturn:2};
/** At most three lunar aspects, the weightier first, then by clock. On a quiet day
 * the night ones fill in, so a real event is never hidden behind an empty list. */
export function mainAspects(sky:DaySky,limit=3){
 const rank=(a:MoonAspect)=>WEIGHT[a.body]+(a.quality==='flow'?0:1);
 const best=(list:MoonAspect[])=>[...list].sort((a,b)=>rank(b)-rank(a)||a.at.localeCompare(b.at));
 const day=best(sky.aspects.filter(a=>waking(a.at))),night=best(sky.aspects.filter(a=>!waking(a.at)));
 return [...day.slice(0,limit),...night.slice(0,Math.max(0,2-day.length))].sort((a,b)=>a.at.localeCompare(b.at));
}
const join=(a:L,b:L):L=>({uk:a.uk+' '+b.uk,en:a.en+' '+b.en});

/** `now` is given only for today's page: the headline then follows the Moon at that moment. */
export function signReading(sign:number,date:string,now?:number):SignReading{
 if(!Number.isInteger(sign)||sign<1||sign>12)throw Error('Invalid sign');
 const sky=daySky(date),moon=now===undefined?{sign:sky.moonSign,third:sky.moonDay}:moonThird(ms=>longitude('Moon',ms),now);
 const moonHouse=houseOf(sign,moon.sign),scene=SCENES[moonHouse-1][moon.third];
 const moments:Moment[]=mainAspects(sky).map(a=>{
  // The two wordings alternate with the angle and the day, not at random.
  const lunation=a.body==='Sun'?a.angle===180?LUNATION.full:a.angle===0?LUNATION.new:null:null;
  // At the Full Moon the culmination belongs to the Moon's own house.
  if(lunation)return {at:a.at,time:kyivParts(Date.parse(a.at)).time,kind:'aspect',body:a.body,quality:a.quality,title:lunation.title,
   text:join(lunation.text,WHERE[houseOf(sign,signOf(longitude('Moon',Date.parse(a.at))))-1])};
  const pick=((a.angle/30)+Number(date.slice(8))+sign)%2;
  return {at:a.at,time:kyivParts(Date.parse(a.at)).time,kind:'aspect',body:a.body,quality:a.quality,title:aspectTitle(a),
   text:join(EFFECT[a.body][a.quality][pick as 0|1],WHERE[houseOf(sign,sky.stays[a.body].sign)-1])};
 });
 if(sky.ingress){
  const house=houseOf(sign,sky.ingress.to);
  moments.push({at:sky.ingress.at,time:kyivParts(Date.parse(sky.ingress.at)).time,kind:'shift',
   title:{uk:'Місяць переходить у ваш '+house+'-й дім',en:'The Moon moves into your house '+house},text:SHIFT[house-1]});
 }
 moments.sort((a,b)=>a.at.localeCompare(b.at));
 const background=(['Sun','Venus','Mercury','Mars','Jupiter','Saturn'] as const).map(body=>{
  const st=sky.stays[body],house=houseOf(sign,st.sign)-1;
  const text=body==='Sun'||body==='Jupiter'||body==='Saturn'?SEASON[body][house]:
   st.retrograde?join(STAY[body][house],RETRO[body]):join(STAY[body][house],STYLE[body][st.sign-1]);
  return {body,sign:st.sign,until:kyivParts(Date.parse(st.until)).date,retrograde:st.retrograde,text};
 });
 const aspects=moments.filter(m=>m.kind==='aspect'),tense=aspects.length>1&&aspects.every(m=>m.quality==='tension')?TENSE:null;
 return {date,sign,moonHouse,tense,head:scene.head,text:scene.text,step:scene.step,moments,background};
}
export const readingsFor=(date:string,now?:number)=>Array.from({length:12},(_,i)=>signReading(i+1,date,now));
export const weekFor=(sign:number,start:string,now?:number)=>Array.from({length:7},(_,i)=>signReading(sign,shiftDate(start,i),i?undefined:now));
