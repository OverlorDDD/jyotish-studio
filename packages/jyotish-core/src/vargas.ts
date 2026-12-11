/**
 * N4.1: pure, versioned Parashari Shodashavarga sign mapping.
 * This is a symbolic varga sign, NOT a new physical ecliptic longitude.
 * D1/D9/D10 use the same canonical partition in both chart representations.
 * Parity with JHora 8.0 is an EXTERNAL gate, not presumed.
 */
export const VARGA_RULESET_VERSION='n4-parashari-v1.0.1' as const;
export type SavedVargaVersion = 'n4-parashari-v1.0.0' | typeof VARGA_RULESET_VERSION;
export function isSavedVargaVersion(value: unknown): value is SavedVargaVersion {
 return value === 'n4-parashari-v1.0.0' || value === VARGA_RULESET_VERSION;
}
export const VARGA_PROFILE='parashari-sunmoon-hora-unequal-trimsamsa-jhora-style-d60-v1' as const;
export const SHODASHAVARGA=[1,2,3,4,7,9,10,12,16,20,24,27,30,40,45,60] as const;
export type VargaNumber=typeof SHODASHAVARGA[number];
export type VargaPoint=Readonly<{name:string;longitude:number;speed?:number}>;
export type VargaPlacement=Readonly<{name:string;birthLongitude:number;birthSign:number;vargaSign:number;house:number;part:number;boundaryDistanceArcseconds:number;retrograde:boolean}>;
export type VargaChart=Readonly<{division:VargaNumber;profile:typeof VARGA_PROFILE;rulesVersion:typeof VARGA_RULESET_VERSION;certification:'internal_rules_only_external_reference_pending';lagna:VargaPlacement;planets:readonly VargaPlacement[]}>;
const mod=(x:number,n:number)=>((x%n)+n)%n;
const odd=(s:number)=>s%2===0; // Aries, 0-based, is zodiac sign #1
const ODD_STARTS=[0,5,10,18,25] as const;
const EVEN_STARTS=[0,5,12,20,25] as const;
const ODD_SIGNS=[0,10,8,2,6] as const;
const EVEN_SIGNS=[1,5,11,9,7] as const;

// All callers supply positive finite values. Subtract one ULP in the lower binade at powers of two.
export function previousPositive(value: number): number {
 const bits = new DataView(new ArrayBuffer(8));
 bits.setFloat64(0, value);
 bits.setBigUint64(0, bits.getBigUint64(0) - BigInt(1));
 return bits.getFloat64(0);
}
const LAST_LONGITUDE = previousPositive(360);
export function normalizeLongitude(x: number): number {
 if (!Number.isFinite(x)) throw new RangeError('Varga longitude must be finite');
 const remainder = x % 360;
 if (remainder === 0) return 0; // includes -0 and integral turns
 if (remainder > 0) return remainder;
 const wrapped = 360 + remainder;
 // FastTwoSum: 360 >= abs(remainder). If the rounded sum is above the
 // exact residue, select its predecessor, preserving every representable edge.
 const roundoff = remainder - (wrapped - 360);
 return roundoff < 0 ? previousPositive(wrapped) : Math.min(wrapped, LAST_LONGITUDE);
}

// The numerator is an exact integer; one binary64 division rounds the absolute rational edge once.
const limits = new Map<VargaNumber, number[]>();
for (const division of SHODASHAVARGA) {
 const count = division === 30 ? 5 : division;
 const starts = Array.from({length:12 * count}, (_, index) => {
  if (division !== 30) return 30 * index / division;
  const sign = Math.floor(index / 5);
  return 30 * sign + (odd(sign) ? ODD_STARTS : EVEN_STARTS)[index % 5];
 });
 limits.set(division, [...starts, 360]);
}

export function vargaSector(longitude: number, division: VargaNumber) {
 const edges = limits.get(division);
 if (!edges) throw new RangeError('Unsupported varga');
 const lon = normalizeLongitude(longitude);
 let lo = 0, hi = edges.length - 1;
 while (hi - lo > 1) {
  const mid = Math.floor((lo + hi) / 2);
  if (lon < edges[mid]) hi = mid;
  else lo = mid;
 }
 const count = division === 30 ? 5 : division;
 return {lon, sign: Math.floor(lo / count), part: lo % count, start: edges[lo], end: edges[hi]};
}

function mappedSign(s: number, p: number, division: VargaNumber): number {
 const m=s%3;
 switch(division){
  case 1:return s;
  case 2:return odd(s)?(p===0?4:3):(p===0?3:4); // Sun/Moon Hora
  case 3:return mod(s+4*p,12);
  case 4:return mod(s+3*p,12);
  case 7:return mod(s+(odd(s)?0:6)+p,12);
  case 9:return mod(s*9+p,12); // identical to legacy Galaxiora D9
  case 10:return mod((odd(s)?s:s+8)+p,12); // legacy D10
  case 12:return mod(s+p,12);
  case 16:return mod([0,4,8][m]+p,12);
  case 20:return mod([0,8,4][m]+p,12);
  case 24:return mod((odd(s)?4:3)+p,12); // pinned even-sign forward method
  case 27:return mod(3*(s%4)+p,12);
  case 30:return (odd(s)?ODD_SIGNS:EVEN_SIGNS)[p];
  case 40:return mod((odd(s)?0:6)+p,12);
  case 45:return mod([0,4,8][m]+p,12);
  case 60:return mod(s+p,12); // JHora-style inclusive count, alternative BPHS exists
 }
}
export function vargaSign(longitude: number, division: VargaNumber): number {
 const sector = vargaSector(longitude, division);
 return mappedSign(sector.sign, sector.part, division);
}
export function vargaPart(longitude: number, division: VargaNumber): number {
 return vargaSector(longitude, division).part;
}
function distance({lon,start,end}: ReturnType<typeof vargaSector>): number {
 return Math.min(lon-start, end-lon)*3600;
}
export function vargaBoundaryDistanceArcseconds(longitude: number, division: VargaNumber): number {
 return distance(vargaSector(longitude, division));
}
export function divisionalLongitude(longitude: number, division: 9|10): number {
 const cell = vargaSector(longitude, division);
 const start = 30 * mappedSign(cell.sign, cell.part, division);
 const projected = start + (cell.lon - cell.start) * division;
 // A rounded sum can equal the next sign even though the original longitude was inside this cell.
 return projected < start+30 ? projected : previousPositive(start+30);
}
export function calculateVargaFromLongitudes(division:VargaNumber,ascendantLongitude:number,points:readonly VargaPoint[]):VargaChart{
 if(!Array.isArray(points)||points.length!==9)throw new RangeError('Expected nine natal grahas');
 const names=['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'];
 if(new Set(points.map(p=>p.name)).size!==9||names.some(n=>!points.some(p=>p.name===n)))
  throw new RangeError('Missing or duplicate natal graha');
 const asc=vargaSign(ascendantLongitude,division);
 const make=(p:VargaPoint):VargaPlacement=>{
  const cell=vargaSector(p.longitude,division),sign=mappedSign(cell.sign,cell.part,division);
  return Object.freeze({name:p.name,birthLongitude:cell.lon,birthSign:cell.sign+1,
    vargaSign:sign+1,house:mod(sign-asc,12)+1,part:cell.part+1,
    boundaryDistanceArcseconds:distance(cell),retrograde:(p.speed??0)<0});
 };
 return Object.freeze({division,profile:VARGA_PROFILE,rulesVersion:VARGA_RULESET_VERSION,
  certification:'internal_rules_only_external_reference_pending',
  lagna:make({name:'Ascendant',longitude:ascendantLongitude}),
  planets:Object.freeze(points.map(make))});
}
export function calculateAllVargas(ascendantLongitude:number,points:readonly VargaPoint[]):readonly VargaChart[]{
 return Object.freeze(SHODASHAVARGA.map(n=>calculateVargaFromLongitudes(n,ascendantLongitude,points)));
}
/**
 * Compare ephemeris-recalculated time samples. This does NOT certify a stable
 * interval between samples or infer time accuracy from angular distance.
 */
export type VargaTimeSample=Readonly<{offsetMinutes:number;ascendantLongitude:number;points:readonly VargaPoint[]}>;
export type VargaSampledStability=Readonly<{division:VargaNumber;testedOffsetsMinutes:readonly number[];changedBodies:readonly string[];lagnaChanged:boolean;method:'sampled_ephemeris_positions_only'}>;
export function compareSampledVargaStability(samples:readonly VargaTimeSample[]):readonly VargaSampledStability[]{
 if(!Array.isArray(samples)||samples.length<2||samples.length>100)
  throw new RangeError('Supply 2..100 independently recomputed time samples');
 const offsets=samples.map(s=>s.offsetMinutes);
 if(offsets.some(x=>!Number.isFinite(x))||new Set(offsets).size!==offsets.length||!offsets.includes(0))
  throw new RangeError('A unique finite offset for each sample and a 0-minute baseline are required');
 const charts=samples.map(s=>calculateAllVargas(s.ascendantLongitude,s.points));
 const baseline=charts[offsets.indexOf(0)];
 return Object.freeze(SHODASHAVARGA.map((n,i)=>{
  const changed=new Set<string>(),base=baseline[i];
  for(const chart of charts){
   if(chart[i].lagna.vargaSign!==base.lagna.vargaSign)changed.add('Ascendant');
   for(const p of base.planets){
    if(chart[i].planets.find(q=>q.name===p.name)?.vargaSign!==p.vargaSign)changed.add(p.name);
   }
  }
  return Object.freeze({division:n,testedOffsetsMinutes:Object.freeze([...offsets].sort((a,b)=>a-b)),
   changedBodies:Object.freeze([...changed].sort()),lagnaChanged:changed.has('Ascendant'),
   method:'sampled_ephemeris_positions_only' as const});
 }));
}
