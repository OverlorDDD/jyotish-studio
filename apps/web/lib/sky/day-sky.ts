/** The real sky of one Kyiv calendar day, tropical zodiac: Moon ingress, exact
 * lunar aspects with clock times, how long each planet stays in its sign.
 * Pure computation (vendored Astronomy Engine, MIT), no API call and no text.
 * Checked against the project's Swiss Ephemeris in tools/horoscope-v4.test.mjs. */
import * as A from './vendor/astronomy-engine.js';

export const PLANETS=['Sun','Mercury','Venus','Mars','Jupiter','Saturn'] as const;
export type Planet=typeof PLANETS[number];
export type SkyBody=Planet|'Moon';
export type Quality='meet'|'flow'|'tension';
export type MoonAspect={at:string;body:Planet;angle:0|60|90|120|180;quality:Quality};
export type Stay={sign:number;until:string;retrograde:boolean};
export type DaySky={date:string;from:string;to:string;
 lon:Record<SkyBody,number>;moonSign:number;moonDay:0|1|2;
 ingress:{at:string;from:number;to:number}|null;aspects:MoonAspect[];
 phase:'new'|'waxing'|'full'|'waning';stays:Record<Planet,Stay>};

const HOUR=3600000,DAY=24*HOUR;
const norm=(x:number)=>((x%360)+360)%360;
export const signOf=(lon:number)=>Math.floor(norm(lon)/30)+1;
/** Whole-sign house of a sign counted from the reader's sign. */
export const houseOf=(ref:number,sign:number)=>((sign-ref+12)%12)+1;

export function longitude(body:SkyBody,ms:number){
 const d=new Date(ms);
 if(body==='Sun')return norm(A.SunPosition(d).elon);
 if(body==='Moon')return norm(A.EclipticGeoMoon(d).lon);
 return norm(A.Ecliptic(A.GeoVector(body,d,true)).elon);
}
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Kyiv',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export function kyivParts(ms:number){
 const p=Object.fromEntries(clock.formatToParts(ms).map(x=>[x.type,x.value]));
 return {date:p.year+'-'+p.month+'-'+p.day,hour:Number(p.hour),minute:Number(p.minute),time:p.hour+':'+p.minute};
}
/** UTC instant of a Kyiv wall-clock hour on a date (correct on clock-change days). */
export function kyivInstant(date:string,hour=0){
 const guess=Date.parse(date+'T00:00:00Z')+hour*HOUR;
 for(const offset of [2,3]){const ms=guess-offset*HOUR,p=kyivParts(ms);if(p.date===date&&p.hour===hour)return ms;}
 return guess-2*HOUR;
}
export const shiftDate=(date:string,n:number)=>new Date(Date.parse(date+'T00:00:00Z')+n*DAY).toISOString().slice(0,10);

/** Signed distance to a target angle, −180…180, so a root is a sign change near zero. */
export const gap=(value:number,target:number)=>{const x=norm(value-target);return x>180?x-360:x;};
function root(f:(ms:number)=>number,a:number,b:number){
 let lo=a,hi=b;const start=f(a);
 for(let i=0;i<24;i++){const mid=(lo+hi)/2;if(f(mid)*start>0)lo=mid;else hi=mid;}
 return Math.round((lo+hi)/2/60000)*60000;
}
export function crossings(f:(ms:number)=>number,from:number,to:number,step:number){
 const out:number[]=[];let prev=f(from);
 for(let t=from+step;t-step<to;t+=step){
  const end=Math.min(t,to),v=f(end);
  // |values| < 90 rejects the jump at the far side of the circle.
  if(prev*v<=0&&prev!==0&&Math.abs(prev)<90&&Math.abs(v)<90)out.push(root(f,end-Math.min(step,end-(t-step)),end));
  prev=v;
 }
 return out;
}
const ANGLES:[MoonAspect['angle'],number[],Quality][]=[[0,[0],'meet'],[60,[60,300],'flow'],[90,[90,270],'tension'],[120,[120,240],'flow'],[180,[180],'tension']];

function stay(body:Planet,noon:number):Stay{
 const sign=signOf(longitude(body,noon));
 const step=body==='Jupiter'||body==='Saturn'?5*DAY:DAY;
 let t=noon;
 for(let i=0;i<220;i++){
  if(signOf(longitude(body,t+step))!==sign){
   let lo=t,hi=t+step;
   for(let k=0;k<24;k++){const mid=(lo+hi)/2;if(signOf(longitude(body,mid))===sign)lo=mid;else hi=mid;}
   t=hi;break;
  }
  t+=step;
 }
 return {sign,until:new Date(t).toISOString(),retrograde:body!=='Sun'&&gap(longitude(body,noon+12*HOUR),longitude(body,noon-12*HOUR))<0};
}

/** Which third of its stay in the current sign the Moon is in at an instant.
 * Texts change at real moments (every 18 hours or so), never at midnight or noon. */
export function moonThird(lon:(ms:number)=>number,ms:number):{sign:number;third:0|1|2}{
 const sign=signOf(lon(ms)),edge=(step:number)=>{
  let a=ms,b=ms+step;
  while(signOf(lon(b))===sign){a=b;b+=step;}
  for(let i=0;i<16;i++){const mid=(a+b)/2;if(signOf(lon(mid))===sign)a=mid;else b=mid;}
  return (a+b)/2;
 };
 const from=edge(-6*HOUR),to=edge(6*HOUR);
 return {sign,third:Math.max(0,Math.min(2,Math.floor(3*(ms-from)/(to-from)))) as 0|1|2};
}
function compute(date:string):DaySky{
 const from=kyivInstant(date),to=kyivInstant(shiftDate(date,1)),noon=kyivInstant(date,12);
 const lon=Object.fromEntries((['Moon',...PLANETS] as SkyBody[]).map(b=>[b,longitude(b,noon)])) as DaySky['lon'];
 const {sign:moonSign,third:moonDay}=moonThird(ms=>longitude('Moon',ms),noon);
 const a=signOf(longitude('Moon',from)),b=signOf(longitude('Moon',to));
 const ingress=a===b?null:{from:a,to:b,at:new Date(crossings(ms=>gap(longitude('Moon',ms),(b-1)*30),from,to,3*HOUR)[0]).toISOString()};
 const aspects=PLANETS.flatMap(body=>ANGLES.flatMap(([angle,targets,quality])=>targets.flatMap(target=>
  crossings(ms=>gap(longitude('Moon',ms)-longitude(body,ms),target),from,to,3*HOUR)
   .map(ms=>({at:new Date(ms).toISOString(),body,angle,quality})))))
  .sort((x,y)=>x.at.localeCompare(y.at));
 const e=norm(lon.Moon-lon.Sun);
 const phase=e<12||e>=348?'new':e>=168&&e<192?'full':e<180?'waxing':'waning';
 const stays=Object.fromEntries(PLANETS.map(p=>[p,stay(p,noon)])) as DaySky['stays'];
 return {date,from:new Date(from).toISOString(),to:new Date(to).toISOString(),lon,moonSign,moonDay,ingress,aspects,phase,stays};
}
const cache=new Map<string,DaySky>();
export function daySky(date:string):DaySky{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||shiftDate(date,0)!==date)throw Error('Invalid date');
 let hit=cache.get(date);
 if(!hit){
  hit=compute(date);
  if(cache.size>=120)cache.delete(cache.keys().next().value!);
  cache.set(date,hit);
 }
 return hit;
}
