import test from 'node:test';
import assert from 'node:assert/strict';
import {sidereal,vedicDay,vedicReading,vedicAll,taraOf,starsOfSign,nextChandrashtama,goodDays,starClass,vedhaBy,VEDHA,starOf} from '../apps/web/lib/sky/vedic-sky.ts';
import {VEDIC_SCENES,GOCHARA,TARA,STAR_WORK} from '../apps/web/lib/sky/vedic-texts.ts';
import {SCENES} from '../apps/web/lib/sky/texts.ts';
import {shiftDate,houseOf} from '../apps/web/lib/sky/day-sky.ts';
const start='2026-12-25',days=n=>Array.from({length:n},(_,i)=>shiftDate(start,i));
const diff=(a,b)=>Math.abs(((a-b+540)%360)-180);
test('vedic v4: sidereal positions and Rahu agree with the project Swiss Ephemeris (Lahiri)',async()=>{
 const {dailyTransit}=await import('../apps/api/src/personal-transits.ts');
 for(let i=0;i<540;i+=45){
  const t=await dailyTransit(shiftDate(start,i),'Europe/Kyiv'),ms=Date.parse(t.sampledAtUtc);
  for(const p of t.planets)if(p.name!=='Ketu')assert.ok(diff(sidereal(p.name,ms),p.longitude)<1/60,p.name+' '+t.sampledAtUtc+' '+diff(sidereal(p.name,ms),p.longitude)*60);
 }
});
test('vedic v4: rashi and nakshatra changes chain without gaps over a year',()=>{
 let sign=null,star=null;
 for(const d of days(365)){
  const s=vedicDay(d);
  for(const c of [s.rashiChange].filter(Boolean)){if(sign)assert.equal(c.from,sign,d);assert.equal(c.to,c.from%12+1);sign=c.to;
   const t=Date.parse(c.at);assert.equal(Math.floor(sidereal('Moon',t+120000)/30)+1,c.to);}
  for(const c of s.starChanges){if(star)assert.equal(c.from,star,d);assert.equal(c.to,c.from%27+1);star=c.to;assert.equal(starOf(sidereal('Moon',Date.parse(c.at)+120000)),c.to);}
  assert.ok(s.tithi>=1&&s.tithi<=30);
 }
});
test('vedic v4: Chandrashtama is the eighth house, lasts 2–3 days and never reads as favourable',()=>{
 for(let sign=1;sign<=12;sign++){
  const c=nextChandrashtama(sign,start),length=(Date.parse(c.to)-Date.parse(c.from))/864e5;
  assert.ok(length>1.9&&length<2.8,sign+' '+length);
  assert.equal(houseOf(sign,Math.floor(sidereal('Moon',(Date.parse(c.from)+Date.parse(c.to))/2)/30)+1),8);
  for(const d of days(60)){const r=vedicReading(sign,d);assert.equal(r.chandrashtama,r.house===8);if(r.house===8)assert.equal(r.tone,'careful');
   if(r.tone==='good')assert.ok([1,3,6,7,10,11].includes(r.house)&&!r.vedha);}
 }
});
test('vedic v4: Tara Bala, stars of a sign, activity classes and Vedha follow the classical tables',()=>{
 assert.deepEqual([1,2,3,4,5,6,7,8,9,10].map(n=>TARA[taraOf(1,n)].name.en),['Janma','Sampat','Vipat','Kshema','Pratyari','Sadhaka','Vadha','Mitra','Parama Mitra','Janma']);
 assert.equal(TARA[taraOf(27,1)].name.en,'Sampat');
 assert.deepEqual([starsOfSign(1),starsOfSign(4),starsOfSign(8),starsOfSign(12)],[[1,2,3],[7,8,9],[16,17,18],[25,26,27]]);
 for(let n=1;n<=27;n++)assert.ok(STAR_WORK[starClass(n)]);
 assert.deepEqual(Object.keys(VEDHA.Jupiter).map(Number),[2,5,7,9,11]);
 const at=signs=>({moonSign:signs.Moon??12,stays:Object.fromEntries(Object.keys(GOCHARA).map(g=>[g,{sign:signs[g]??2}]))});
 assert.equal(vedhaBy('Moon',1,at({Moon:3,Mars:9})),'Mars');
 assert.equal(vedhaBy('Moon',1,at({Moon:3,Mercury:9})),null,'Moon and Mercury do not obstruct each other');
 assert.equal(vedhaBy('Saturn',1,at({Saturn:3,Sun:12,Moon:6})),null,'Sun and Saturn do not obstruct each other');
});
test('vedic v4: texts are bilingual, unique, separate from the Western ones and promise nothing',()=>{
 const scenes=VEDIC_SCENES.flat().flatMap(s=>[s.head,s.text,s.step]),all=[...scenes,...Object.values(GOCHARA).flat(),...TARA.map(t=>t.text),...Object.values(STAR_WORK)];
 assert.ok(VEDIC_SCENES.length===12&&VEDIC_SCENES.every(x=>x.length===3)&&Object.values(GOCHARA).every(x=>x.length===12));
 for(const k of ['uk','en'])assert.equal(new Set(all.map(t=>t[k])).size,all.length,k);
 const western=new Set(SCENES.flat().map(s=>s.head.uk));for(const s of VEDIC_SCENES.flat())assert.ok(!western.has(s.head.uk),s.head.uk);
 for(const t of all){assert.doesNotMatch(t.uk,/[ыэъёA-Za-z]/i);assert.doesNotMatch(t.en,/[а-яіїєґ]/i);assert.doesNotMatch(t.uk,/гаранту|вилікує|діагноз|розбагаті|\bты\b/i);}
 assert.match(GOCHARA.Saturn[11].uk+GOCHARA.Saturn[0].uk+GOCHARA.Saturn[1].uk,/Початок Саде-саті.*Середина Саде-саті.*Остання третина Саде-саті/);
 assert.equal(new Set(vedicAll(start).map(r=>r.head.uk)).size,12);
});
test('vedic v4: recommended days are favourable, outside Rikta tithis and match the star',()=>{
 let found=0;
 for(let sign=1;sign<=12;sign++){const g=goodDays(sign,start,60);
  for(const [k,kind] of [['love','gentle'],['lasting','fixed'],['trade','swift']])for(const d of g[k]){found++;const s=vedicDay(d);assert.equal(starClass(s.star),kind);assert.equal(vedicReading(sign,d).tone,'good');assert.ok(![4,9,14,19,24,29,30].includes(s.tithi));}}
 assert.ok(found>20,String(found));
 assert.throws(()=>vedicReading(0,start));
});
test('vedic v4: Chandrashtama ends on the page when it ends in the sky',()=>{
 const day='2026-12-25',end=Date.parse('2026-12-25T12:03:00Z');
 assert.equal(vedicReading(8,day,end-120000).chandrashtama,true);
 const after=vedicReading(8,day,end+120000);
 assert.equal(after.chandrashtama,false);assert.equal(after.house,9);assert.doesNotMatch(after.text.uk,/Чандраштама/);
 assert.ok(Date.parse(nextChandrashtama(8,day,end+120000).from)>end);
});
