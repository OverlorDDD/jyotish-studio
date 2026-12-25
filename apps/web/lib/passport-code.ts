/** A shareable Star Passport carries three signs and nothing else: no date, time or
 * place can be recovered from it. «leo-cancer-libra», «…-any» when the Moon is unknown. */
import {SIGNS,signBySlug,type SignInfo} from './horoscope-signs.ts';
export type PassportResult={western:{sunSign:number};vedic:{sunSign:number;moonSigns:number[];nakshatra?:{name:string;pada:number}|null};ayanamshaDegrees?:number|null;timeKnown:boolean};
export type PassportSigns={west:SignInfo;vedic:SignInfo;moon:SignInfo|null};
/** The sidereal Sun of 1900–2099 is 22–26° behind, so it is in the same sign or the previous one. */
const possible=(west:number,vedic:number)=>vedic===west||vedic===(west===1?12:west-1);
export function passportSigns(r:PassportResult|null|undefined):PassportSigns|null{
 const west=SIGNS[(r?.western?.sunSign??0)-1],vedic=SIGNS[(r?.vedic?.sunSign??0)-1],moons=r?.vedic?.moonSigns;
 if(!west||!vedic||!Array.isArray(moons)||!possible(west.n,vedic.n))return null;
 return {west,vedic,moon:moons.length===1?SIGNS[moons[0]-1]??null:null};
}
export const passportCode=(p:PassportSigns)=>p.west.slug+'-'+p.vedic.slug+'-'+(p.moon?.slug??'any');
export function parsePassportCode(code:string):PassportSigns|null{
 const parts=code.split('-');
 if(parts.length!==3)return null;
 const west=signBySlug(parts[0]),vedic=signBySlug(parts[1]),moon=parts[2]==='any'?null:signBySlug(parts[2]);
 if(!west||!vedic||moon===undefined||!possible(west.n,vedic.n))return null;
 return {west,vedic,moon};
}
export async function fetchPassport(input:{date:string;time?:string;zone?:string}):Promise<PassportResult>{
 const r=await fetch('/api/v1/horoscope/v3/passport',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',
  body:JSON.stringify({date:input.date,...(input.time?{time:input.time}:{}),zone:input.zone||'Europe/Kyiv'})});
 if(!r.ok)throw Error('passport');
 const data=await r.json() as PassportResult;
 if(!passportSigns(data))throw Error('passport');
 return data;
}
