/** The day across all twelve signs, read straight from the published ratings.
 * No extra request and no new prediction: only a comparison of today's scores. */
import {SIGNS,type SignInfo} from './horoscope-signs.ts';
import type {DayReading} from './horoscope-v3.ts';
export type Highlight={area:'love'|'work'|'money';score:number;signs:SignInfo[]};
export function dayHighlights(rows:DayReading[]|null){
 if(!rows||rows.length!==12||rows.some((r,i)=>r.sign!==i+1))return null;
 const best=(['love','work','money'] as const).flatMap(area=>{
  const score=Math.max(...rows.map(r=>r.ratings[area]));
  const signs=SIGNS.filter((s,i)=>rows[i].ratings[area]===score);
  // A tie of half the zodiac or a weak maximum tells the reader nothing.
  return score>=4&&signs.length<=5?[{area,score,signs}]:[];
 });
 const careful=SIGNS.filter((s,i)=>rows[i].system==='vedic'?rows[i].chandrashtama:rows[i].ratings.mood<=2);
 return {best,careful:careful.length<=5?careful:[]};
}
