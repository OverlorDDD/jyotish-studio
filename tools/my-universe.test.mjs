import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ECLIPSE_DATES,LORDS,PERIOD,besideThem,calendarFile,dayFor,daysFor,importantDates,nextLord,sharedDay} from '../apps/web/lib/my-universe.ts';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const START='2026-12-30';
test('every Moon sign gets a complete week, and the birth star moves a day by one step at most',()=>{
 for(let moon=1;moon<=12;moon++)for(const star of [null,1,14,27]){
  const week=daysFor({moon,star},START,7);assert.equal(week.length,7);
  for(const d of week){const plain=dayFor({moon},d.date).tone;for(const lang of ['uk','en'])assert.ok(d.head[lang]&&d.text[lang]&&d.step[lang]);
   assert.ok(!(plain==='good'&&d.tone==='careful')&&!(plain==='careful'&&d.tone!=='careful'));assert.equal(Boolean(d.tara),Boolean(star));}
 }
});
test('the shared day never falls on somebody’s careful day',()=>{
 for(let a=1;a<=12;a++)for(let b=1;b<=12;b++){const x=sharedDay([{moon:a},{moon:b}],START);if(!x)continue;assert.ok(x.date>=START&&x.date<='2027-01-05');for(const moon of [a,b])assert.notEqual(dayFor({moon},x.date).tone,'careful');}
 assert.equal(sharedDay([{moon:1}],START),null);
 for(const m of ['good','even','careful'])for(const t of ['good','even','careful'])assert.ok(besideThem(m,t).uk&&besideThem(m,t).en);
});
test('dates are sorted, upcoming, and open in any calendar',()=>{
 for(let moon=1;moon<=12;moon++){
  const list=importantDates({moon,star:moon*2},START,{date:'2032-03-12',title:{uk:'Час, діяти',en:'Time; to act'}});
  assert.ok(list.length>=5);assert.deepEqual(list.map(x=>x.date),list.map(x=>x.date).sort());assert.ok(list.every(x=>x.date>=START));assert.equal(list.filter(x=>x.kind==='star').length,1);
  const ics=calendarFile(list,'uk','20261230T090000Z');assert.equal(ics.match(/BEGIN:VEVENT/g).length,list.length);assert.match(ics,/Час\\, діяти/);
  for(const line of ics.split('\r\n'))assert.ok(Buffer.byteLength(line)<=75,line);assert.equal(new Set(ics.match(/UID:\S+/g)).size,list.length);
 }
 const page=read('apps/web/app/[locale]/eclipses/2027/page.tsx');for(const d of ECLIPSE_DATES)assert.ok(page.includes(d));
 assert.equal(page.match(/\{date:'2027-/g).length,ECLIPSE_DATES.length);
});
test('periods: nine lords in order, each in both languages',()=>{assert.equal(Object.keys(PERIOD).length,9);assert.equal(nextLord('Mars'),'Rahu');assert.equal(nextLord('Mercury'),'Ketu');for(const x of LORDS)assert.ok(PERIOD[x].text.uk&&PERIOD[x].text.en);});
test('the page is public and its old private address leads to it; names of people never leave the browser; the journal is gone',()=>{
 assert.match(read('apps/web/lib/site-indexing.ts'),/'my-universe'/);assert.match(read('apps/web/app/[locale]/personal/page.tsx'),/redirect\('\/'\+locale\+'\/my-universe'\)/);
 const circle=read('apps/web/app/components/universe/MyCircle.tsx');assert.doesNotMatch(circle,/fetch\(|sendBeacon/);
 for(const f of ['apps/web/app/components/AccountDashboard.tsx','apps/web/app/[locale]/yoga/[slug]/page.tsx','apps/web/app/components/universe/MyUniverse.tsx'])assert.doesNotMatch(read(f),/Journal/);
});
