// Invented placements for tests only: exercises the rules, never the astronomy.
import {calculateChart} from '../packages/jyotish-core/src/index.ts';
import {makeN4RcPayload} from '../apps/api/src/n4-rc-contract.ts';
const GRAHAS=['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'];
export const BIRTH={date:'2000-01-01',time:'12:00',timeZone:'Etc/UTC',latitude:50.45,longitude:30.52,place:'Fixture <City> & Co'};
export function chartOf(seed,verified=true){
 const lon=GRAHAS.map((_,i)=>(11+i*35.2+seed*(16.41+i*.13))%360);lon[8]=(lon[7]+180)%360;
 const base=calculateChart(BIRTH,{ayanamsa:23.8,ascendant:(10.713+seed*13.37)%360,julianDay:2451545,backend:'SYNTHETIC_TEST_ONLY',positions:GRAHAS.map((name,i)=>({name,longitude:lon[i],speed:i%3?.1:-.1}))});
 if(!verified)return base;
 const verification={version:'jyotish-integrity-v3',status:'verified_internal',digest:seed.toString(16).padStart(64,'a'),checks:['SYNTHETIC_TEST_ONLY'],externalReferenceChecked:false};
 return {...base,verification,n4:makeN4RcPayload(base,verification)};
}
