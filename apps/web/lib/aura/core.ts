/** Independently implemented behavioral compatibility with Javier Scavino's Aura Reader.
 * Source behavior: archive af28917f2537a36800c3c8b8cc4129dd5cb4b722, frontend/app.js and backend/n8n_bridge.py.
 * Not a measurement of a physical aura or a psychological diagnosis. */
export const ALGORITHM_VERSION='gaura-session-3';
export const EXPRESSIONS=['happy','neutral','angry','sad','fearful','disgusted','surprised'] as const;
export type Expression=typeof EXPRESSIONS[number];
export type Frame=Partial<Record<Expression,number>>;
export const PALETTE=['#a855f7','#ec4899','#34d399','#fef08a','#3b82f6','#ef4444','#451a03'] as const;
export type AuraColor=typeof PALETTE[number];
const mapping:Record<Exclude<Expression,'neutral'>,AuraColor>={happy:'#ec4899',angry:'#ef4444',sad:'#451a03',surprised:'#fef08a',fearful:'#a855f7',disgusted:'#34d399'};
// Original app.js:571–674: same ordered accumulation, thresholds and color map.
export function selectObservedAura(frames:readonly Frame[]){
 const totals=Object.fromEntries(EXPRESSIONS.map(e=>[e,0])) as Record<Expression,number>;
 for(const frame of frames)for(const e of EXPRESSIONS){const v=frame[e];if(typeof v==='number'&&Number.isFinite(v)&&v>0.25)totals[e]+=v;}
 let best:Expression='neutral',max=0;
 for(const e of EXPRESSIONS)if(e!=='neutral'&&totals[e]>max){best=e;max=totals[e];}
 return {totals,reading:best!=='neutral'&&max>0.35?{color:mapping[best as Exclude<Expression,'neutral'>],method:'expression' as const}:null};
}
export type AuraReading={color:AuraColor;method:'expression'|'symbolic-random'|'session-reuse'};
export function resolveAuraReading(observed:ReturnType<typeof selectObservedAura>,frameCount:number,previous:AuraColor|null,random:()=>number=Math.random):AuraReading|null{
 if(!Number.isInteger(frameCount)||frameCount<1)return null;
 if(observed.reading)return observed.reading;
 if(previous&&PALETTE.includes(previous))return {color:previous,method:'session-reuse'};
 const sample=random();if(!Number.isFinite(sample)||sample<0||sample>=1)throw new RangeError('Invalid random sample');
 return {color:PALETTE[Math.floor(sample*PALETTE.length)]!,method:'symbolic-random'};
}
function civil(date:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new RangeError('Invalid calendar date');const ms=Date.parse(date+'T00:00:00Z');if(!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==date)throw new RangeError('Invalid calendar date');return ms/86400000;}
export function dayCount(birth:string,day:string){const d=civil(day)-civil(birth);if(d<0)throw new RangeError('Future birth date');return d;}
export const PERIODS=[23,28,33,53] as const;
export function cycle(days:number,period:number){return Math.trunc((Math.sin(2*Math.PI*days/period)+1)/2*100);}
export function biorhythms(birth:string,day:string){const d=dayCount(birth,day);return PERIODS.map(p=>cycle(d,p));}
export function localDay(now=new Date()){return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');}
