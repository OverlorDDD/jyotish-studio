/** What a sky event means for each of the twelve Moon signs (Janma Rashi). */
import {houseOf,moonThird} from './sky/day-sky.ts';
import {sidereal} from './sky/vedic-sky.ts';
import {GOCHARA,VEDIC_SCENES,type Graha} from './sky/vedic-texts.ts';
import {plainLine} from './event-plain.ts';
import type {SkyEvent} from './news-public.ts';
type L={uk:string;en:string};
export function eventForSigns(e:SkyEvent):{house:number;text:L}[]|null{
 const t=Date.parse(e.atUtc);
 if(!Number.isFinite(t))return null;
 const twelve=(sign:number,text:(house:number)=>L)=>Array.from({length:12},(_,i)=>{const house=houseOf(i+1,sign);return {house,text:text(house)};});
 if(['new_moon','full_moon','lunar-eclipse','solar-eclipse'].includes(e.kind)){
  const scene=(h:number)=>VEDIC_SCENES[h-1][1];
  return twelve(moonThird(ms=>sidereal('Moon',ms),t).sign,h=>({uk:scene(h).head.uk+'. '+scene(h).step.uk,en:scene(h).head.en+'. '+scene(h).step.en}));
 }
 const sign=e.kind==='sidereal_ingress'?e.toSign:/_station$/.test(e.kind)?e.sign:undefined;
 const table=e.body?GOCHARA[e.body as Graha]:undefined;
 return sign&&sign>=1&&sign<=12&&table?twelve(sign,h=>plainLine(table[h-1])):null;
}
