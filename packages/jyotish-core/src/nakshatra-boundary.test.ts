import test from 'node:test';
import assert from 'node:assert/strict';
import {nakshatraOf,signIndex,vimshottari} from './index.ts';
import {angaIndex,fiveAngas} from './panchanga.ts';
import {verifiedDailyMoonStrength} from './lunar-strength.ts';
import {vimshottariTrueSiderealSolar} from './solar-dasha.ts';

// Independent binary rational comparison against once-rounded 200-arcminute edges.
// No production sector helper or modulo is used to construct expectations.
const edges=Array.from({length:109},(_,k)=>Number(BigInt(k)*200n)/60);
function adjacent(x:number,d:1|-1){
 if(x===0)return d*Number.MIN_VALUE;
 const b=new DataView(new ArrayBuffer(8));
 b.setFloat64(0,x);
 b.setBigUint64(0,b.getBigUint64(0)+BigInt(x>0?d:-d));
 return b.getFloat64(0);
}
function rational(x:number):[bigint,bigint]{
 const parts=Math.abs(x).toString(2).split('.');
 return [BigInt('0b'+parts.join(''))*(x<0?-1n:1n),1n<<BigInt((parts[1]||'').length)];
}
const exactEdges=edges.map(rational);
function expected(x:number){
 let [n,d]=rational(x);
 n=((n%(360n*d))+360n*d)%(360n*d);
 let k=107;
 while(k>0&&n*exactEdges[k][1]<exactEdges[k][0]*d)k--;
 return k;
}
const lords=['Ketu','Venus','Sun','Moon','Mars','Rahu','Jupiter','Saturn','Mercury'];
test('all 108 pada edges and their neighbors, exact rational wraps, seeded positions, shared calendar consumers',()=>{
 let checked=0;
 const check=(x:number)=>{
  const k=expected(x),n=nakshatraOf(x);
  assert.equal(n.index,Math.floor(k/4),String(x));
  assert.equal(n.pada,k%4+1,String(x));
  assert.ok(n.fraction>=0&&n.fraction<1,String(x));
  checked++;
  if(x>=0&&x<360){
   const a=fiveAngas({sun:0,moon:x},0);
   const strength=verifiedDailyMoonStrength({moonLongitude:x,moonSign:signIndex(x)+1},{nakshatraNumber:1,moonSign:1});
   assert.equal(a.nakshatra.number,Math.floor(k/4)+1);
   assert.equal(a.nakshatra.pada,k%4+1);
   assert.equal(a.nakshatra.name,n.name);
   assert.equal(angaIndex('nakshatra',{sun:0,moon:x}),Math.floor(k/4));
   assert.equal(strength.tarabala.birthNakshatraIndex,Math.floor(k/4)+1);
  }
 };
 for(const e of edges)for(const x of [e,adjacent(e,-1),adjacent(e,1),e-1/3600,e+1/3600,e-360,e+720])check(x);
 for(const e of [-10,-40,-80,-120,-150,360,-360,0,1e20,-1e20,Number.MAX_VALUE,-Number.MAX_VALUE])
  for(const x of [e,adjacent(e,-1),adjacent(e,1)])if(Number.isFinite(x))check(x);
 let seed=2712026;
 for(let j=0;j<10000;j++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  check((seed/4294967296-0.5)*2880);
 }
 assert.equal(checked,10797);
 for(const x of [NaN,Infinity,-Infinity])assert.throws(()=>nakshatraOf(x),RangeError);
 for(const x of [-1,360,NaN,Infinity,-Infinity])assert.throws(()=>fiveAngas({sun:0,moon:x},0));
});
test('all 27 nakshatra boundaries: exact zero fraction, first lord and balance in both dasha methods',()=>{
 const birth='2000-01-01T12:00:00.000Z',jd=2451545;
 const sunAt=(x:number)=>({longitude:((x-jd)*360/365.25636%360+360)%360,longitudeSpeed:360/365.25636});
 for(let k=0;k<27;k++){
  const e=edges[k*4];
  assert.equal(nakshatraOf(e).fraction,0);
  for(const x of [adjacent(e,-1),e,adjacent(e,1)]){
   const n=expected(x),lord=lords[Math.floor(n/4)%9];
   for(const periods of [vimshottari(x,birth),vimshottariTrueSiderealSolar(x,birth,sunAt)]){
    assert.equal(periods[0].lord,lord);
    assert.equal(periods[0].antardashas?.[0].lord,lord);
    const t=Date.parse(x<e?periods[0].end:periods[0].start);
    // Date serializes milliseconds; JD resolution cannot express a sub-ms elapsed arc.
    assert.ok(Math.abs(t-Date.parse(birth))<=2,String(x));
   }
  }
 }
});
