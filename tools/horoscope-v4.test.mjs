import test from 'node:test';
import assert from 'node:assert/strict';
import {daySky,longitude,kyivInstant,kyivParts,shiftDate,signOf,houseOf} from '../apps/web/lib/sky/day-sky.ts';
import {signReading,readingsFor} from '../apps/web/lib/sky/reading.ts';
import {SCENES,SHIFT,WHERE,EFFECT,STAY} from '../apps/web/lib/sky/texts.ts';
const start='2026-12-25',days=n=>Array.from({length:n},(_,i)=>shiftDate(start,i));
const diff=(a,b)=>Math.abs(((a-b+540)%360)-180);

test('v4: positions agree with the project Swiss Ephemeris within one arcminute',async()=>{
 const {tropicalSkyForDay}=await import('../apps/api/src/western-horoscope.ts');
 for(let i=0;i<360;i+=30){
  const s=await tropicalSkyForDay(shiftDate(start,i),'Europe/Kyiv');
  for(const [body,p] of Object.entries(s.planets))assert.ok(diff(longitude(body,Date.parse(s.sampledAtUtc)),p.longitude)<1/60,body+' '+s.sampledAtUtc);
 }
});
test('v4: aspect and ingress times are exact and belong to the Kyiv day, including clock changes',()=>{
 for(const date of [...days(60),'2027-03-28','2027-10-31']){
  const s=daySky(date);
  assert.equal(kyivParts(Date.parse(s.from)).time,'00:00');
  for(const a of s.aspects){
   assert.equal(kyivParts(Date.parse(a.at)).date,date);
   const sep=diff(longitude('Moon',Date.parse(a.at)),longitude(a.body,Date.parse(a.at)));
   assert.ok(Math.abs(sep-a.angle)<0.02,date+' '+a.body+' '+a.angle+' '+sep);
  }
  if(s.ingress){
   const t=Date.parse(s.ingress.at);
   assert.equal(signOf(longitude('Moon',t-120000)),s.ingress.from);assert.equal(signOf(longitude('Moon',t+120000)),s.ingress.to);
  }
 }
 assert.equal(new Date(kyivInstant('2027-07-01',12)).toISOString(),'2027-07-01T09:00:00.000Z');
});
test('v4: a month of lunar aspects is complete (each planet: about 8 per lunar round)',()=>{
 const count={};for(const d of days(27))for(const a of daySky(d).aspects)count[a.body]=(count[a.body]||0)+1;
 for(const b of ['Sun','Mercury','Venus','Mars','Jupiter','Saturn'])assert.ok(count[b]>=7&&count[b]<=9,b+' '+count[b]);
});
test('v4: a sign never gets the same scene twice within 21 days, and neighbours differ',()=>{
 for(let sign=1;sign<=12;sign++){
  const last=new Map();
  days(120).forEach((d,i)=>{const h=signReading(sign,d).head.uk;if(last.has(h))assert.ok(i-last.get(h)>=21,sign+' '+d+' '+h);last.set(h,i);});
 }
 assert.equal(new Set(readingsFor(start).map(r=>r.head.uk)).size,12);
});
test('v4: all texts are bilingual, unique, free of health scores and guarantees',()=>{
 const all=[...SCENES.flat().flatMap(s=>[s.head,s.text,s.step]),...SHIFT,...WHERE,...Object.values(EFFECT).flatMap(q=>Object.values(q).flat()),...Object.values(STAY).flat()];
 assert.equal(SCENES.length,12);assert.ok(SCENES.every(h=>h.length===3));
 for(const key of ['uk','en'])assert.equal(new Set(all.map(t=>t[key])).size,all.length,key);
 for(const t of all){
  assert.match(t.uk,/[іїєґа-я]/i);assert.doesNotMatch(t.en,/[а-яіїєґ]/i);assert.doesNotMatch(t.uk,/[ыэъё]/i);
  assert.doesNotMatch(t.uk,/гарантова|обов’язково станеться|вилікує|діагноз/i);
 }
});
test('v4: reading is deterministic, moments are ordered and prefer waking hours',()=>{
 for(const d of days(30)){
  const r=signReading(5,d);assert.deepEqual(r,signReading(5,d));
  assert.equal(r.moonHouse,houseOf(5,daySky(d).moonSign));
  assert.ok(r.moments.length<=4);
  assert.deepEqual(r.moments.map(m=>m.at),[...r.moments.map(m=>m.at)].sort());
  const awake=t=>{const h=kyivParts(Date.parse(t)).hour;return h>=7&&h<23;},sky=daySky(d);
  const aspects=r.moments.filter(m=>m.kind==='aspect'),day=sky.aspects.filter(a=>awake(a.at)).length;
  assert.equal(aspects.length,day>=2?Math.min(3,day):Math.min(2,sky.aspects.length),d);
  assert.equal(r.moments.some(m=>m.kind==='shift'),Boolean(sky.ingress));
 }
 assert.throws(()=>signReading(13,start));assert.throws(()=>daySky('2026-02-30'));
});
