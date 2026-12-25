/** The sidereal sky of one Kyiv day for the Vedic horoscope: Lahiri ayanamsha,
 * the Moon's rashi, nakshatra and tithi with the clock times when they change,
 * and the Gochara of the slower grahas with Vedha. No API call.
 * Checked against the project's Swiss Ephemeris in tools/vedic-v4.test.mjs. */
import {crossings,daySky,gap,houseOf,kyivInstant,kyivParts,longitude,moonThird,shiftDate,signOf,type DaySky,type SkyBody} from './day-sky.ts';
import {NAKSHATRA_CLASS_MEMBERS} from '../nakshatra-guides.ts';
import {GOCHARA,STAR_WORK,TARA,VEDIC_SCENES,type Graha,type Tone} from './vedic-texts.ts';
import type {L} from './texts.ts';
const HOUR=3600000,DAY=24*HOUR,rad=Math.PI/180;
const norm=(x:number)=>((x%360)+360)%360;
/** Lahiri ayanamsha plus nutation, because our tropical longitudes are apparent. */
export function ayanamsha(ms:number){
 const t=(ms-Date.UTC(2000,0,1,12))/DAY/36525;
 return 23.857092+1.396971*t+0.000308*t*t-0.00478*Math.sin((125.04452-1934.136261*t)*rad);
}
export type VedicBody=SkyBody|'Rahu';
export function sidereal(body:VedicBody,ms:number){
 if(body==='Rahu'){const t=(ms-Date.UTC(2000,0,1,12))/DAY/36525;return norm(125.04452-1934.136261*t+0.0020708*t*t-ayanamsha(ms)-0.00478*Math.sin((125.04452-1934.136261*t)*rad));}
 return norm(longitude(body,ms)-ayanamsha(ms));
}
const STAR=360/27;
export const starOf=(lon:number)=>Math.floor(norm(lon)/STAR)+1;
export type Change={at:string;from:number;to:number};
export type VedicDay={date:string;lon:DaySky['lon'];moonSign:number;moonDay:0|1|2;star:number;tithi:number;
 rashiChange:Change|null;starChanges:Change[];stays:Record<Graha,{sign:number;until:string;retrograde:boolean}>};

function change(f:(ms:number)=>number,size:number,from:number,to:number):Change[]{
 const out:Change[]=[],index=(ms:number)=>Math.floor(norm(f(ms))/size)+1,count=Math.round(360/size);
 for(let i=index(from),last=index(to),guard=0;i!==last&&guard<3;guard++){
  const next=i%count+1,at=crossings(ms=>gap(f(ms),(next-1)*size),from,to,3*HOUR)[0];
  if(at===undefined)break;
  out.push({at:new Date(at).toISOString(),from:i,to:next});i=next;
 }
 return out;
}
function stay(body:Graha,noon:number){
 const sign=signOf(sidereal(body,noon)),step=body==='Jupiter'||body==='Saturn'||body==='Rahu'?5*DAY:DAY;
 let t=noon;
 for(let i=0;i<220;i++,t+=step)if(signOf(sidereal(body,t+step))!==sign){
  let lo=t,hi=t+step;
  for(let k=0;k<20;k++){const mid=(lo+hi)/2;if(signOf(sidereal(body,mid))===sign)lo=mid;else hi=mid;}
  t=hi;break;
 }
 return {sign,until:kyivParts(t).date,retrograde:body!=='Sun'&&body!=='Rahu'&&gap(sidereal(body,noon+12*HOUR),sidereal(body,noon-12*HOUR))<0};
}
export const GRAHAS=['Saturn','Jupiter','Rahu','Mars','Sun','Venus','Mercury'] as const;
const cache=new Map<string,VedicDay>();
export function vedicDay(date:string):VedicDay{
 let hit=cache.get(date);
 if(!hit){
  daySky(date); // validates the date
  const from=kyivInstant(date),to=kyivInstant(shiftDate(date,1)),noon=kyivInstant(date,12);
  const moon=(ms:number)=>sidereal('Moon',ms),{sign:moonSign,third:moonDay}=moonThird(moon,noon);
  const lon=Object.fromEntries((['Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn'] as SkyBody[]).map(b=>[b,sidereal(b,noon)])) as DaySky['lon'];
  hit={date,lon,moonSign,moonDay,
   star:starOf(lon.Moon),tithi:Math.floor(norm(lon.Moon-lon.Sun)/12)+1,
   rashiChange:change(moon,30,from,to)[0]??null,starChanges:change(moon,STAR,from,to),
   stays:Object.fromEntries(GRAHAS.map(g=>[g,stay(g,noon)])) as VedicDay['stays']};
  if(cache.size>=160)cache.delete(cache.keys().next().value!);
  cache.set(date,hit);
 }
 return hit;
}

/** Favourable houses from the Moon sign with the house whose occupant blocks them (Vedha). */
export const VEDHA:Record<Graha|'Moon',Record<number,number>>={
 Moon:{1:5,3:9,6:12,7:2,10:4,11:8},Sun:{3:9,6:12,10:4,11:5},Mars:{3:12,6:9,11:5},Mercury:{2:5,4:3,6:9,8:1,10:8,11:12},
 Jupiter:{2:12,5:4,7:3,9:10,11:8},Venus:{1:8,2:7,3:1,4:10,5:9,8:5,9:11,11:6,12:3},Saturn:{3:12,6:9,11:5},Rahu:{3:12,6:9,11:5}};
/** Father and son do not obstruct each other: Sun and Saturn, Moon and Mercury. */
const EXEMPT:Partial<Record<Graha|'Moon',Graha|'Moon'>>={Sun:'Saturn',Saturn:'Sun',Moon:'Mercury',Mercury:'Moon'};
export function vedhaBy(planet:Graha|'Moon',sign:number,day:VedicDay):Graha|'Moon'|null{
 const signs:Record<string,number>={Moon:day.moonSign,...Object.fromEntries(GRAHAS.map(g=>[g,day.stays[g].sign]))};
 const blocked=VEDHA[planet][houseOf(sign,signs[planet])];
 if(!blocked)return null;
 return (Object.keys(signs) as (Graha|'Moon')[]).find(p=>p!==planet&&p!==EXEMPT[planet]&&p!=='Rahu'&&houseOf(sign,signs[p])===blocked)??null;
}
/** The nakshatras that fall in a rashi, with their share of padas (4, or a part). */
export const starsOfSign=(sign:number)=>{const first=(sign-1)*9;return [...new Set(Array.from({length:9},(_,i)=>Math.floor((first+i)/4)+1))];};
export const taraOf=(birth:number,today:number)=>((today-birth+27)%27)%9;
export const starClass=(star:number)=>Object.keys(NAKSHATRA_CLASS_MEMBERS).find(k=>NAKSHATRA_CLASS_MEMBERS[k].includes(star))!;

export type VedicReading={date:string;sign:number;house:number;tone:Tone;chandrashtama:boolean;vedha:Graha|'Moon'|null;
 head:L;text:L;step:L;starWork:L;taras:{birth:number;tara:number;next:{at:string;tara:number}|null}[];
 gochara:{graha:Graha;house:number;sign:number;until:string;retrograde:boolean;good:boolean;vedha:Graha|'Moon'|null;text:L}[]};
/** The day as it stands at an instant: the Moon's rashi, star and tithi at that moment. */
export function vedicNow(date:string,now:number):VedicDay{
 const day=vedicDay(date),moon=(ms:number)=>sidereal('Moon',ms),m=moonThird(moon,now);
 return {...day,moonSign:m.sign,moonDay:m.third,star:starOf(moon(now)),tithi:Math.floor(norm(moon(now)-sidereal('Sun',now))/12)+1};
}
export function vedicReading(sign:number,date:string,now?:number):VedicReading{
 if(!Number.isInteger(sign)||sign<1||sign>12)throw Error('Invalid sign');
 const day=now===undefined?vedicDay(date):vedicNow(date,now),house=houseOf(sign,day.moonSign),scene=VEDIC_SCENES[house-1][day.moonDay],vedha=vedhaBy('Moon',sign,day);
 const at=now??kyivInstant(date,12),turn=day.starChanges.find(c=>Date.parse(c.at)>at)??null;
 return {date,sign,house,chandrashtama:house===8,vedha,tone:house===8?'careful':VEDHA.Moon[house]&&!vedha?'good':'even',
  head:scene.head,text:scene.text,step:scene.step,starWork:STAR_WORK[starClass(day.star)],
  taras:starsOfSign(sign).map(birth=>({birth,tara:taraOf(birth,day.star),next:turn?{at:turn.at,tara:taraOf(birth,turn.to)}:null})),
  gochara:GRAHAS.map(graha=>{
   const st=day.stays[graha],h=houseOf(sign,st.sign),v=vedhaBy(graha,sign,day);
   return {graha,house:h,...st,good:Boolean(VEDHA[graha][h]),vedha:v,text:GOCHARA[graha][h-1]};
  })};
}
export const vedicAll=(date:string,now?:number)=>Array.from({length:12},(_,i)=>vedicReading(i+1,date,now));
/** Days suited to three kinds of work: a kind Moon, the right class of star and no Rikta tithi or New Moon. */
export function goodDays(sign:number,start:string,count:number){
 const out={love:[] as string[],lasting:[] as string[],trade:[] as string[]};
 for(let i=0;i<count;i++){
  const date=shiftDate(start,i),day=vedicDay(date),kind=starClass(day.star);
  if([4,9,14,19,24,29,30].includes(day.tithi)||vedicReading(sign,date).tone!=='good')continue;
  if(kind==='gentle')out.love.push(date);if(kind==='fixed')out.lasting.push(date);if(kind==='swift')out.trade.push(date);
 }
 return out;
}
/** The next (or current) Chandrashtama for a sign: exact start and end. */
export function nextChandrashtama(sign:number,start:string,now=kyivInstant(start)):{from:string;to:string}{
 const target=(sign+6)%12+1;let from='';
 for(let i=-3;i<32;i++){
  const c=vedicDay(shiftDate(start,i)).rashiChange;
  if(!c)continue;
  if(c.to===target)from=c.at;
  if(c.from===target&&from&&Date.parse(c.at)>now)return {from,to:c.at};
 }
 throw Error('Chandrashtama not found');
}
