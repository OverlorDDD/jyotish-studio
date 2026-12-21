import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarHeadline,dayCopy,rashiName,upcomingChoices} from '../apps/web/lib/forecast-display.ts';
import {SIGNS} from '../apps/web/lib/horoscope-signs.ts';
import {composeRubric} from '../apps/web/lib/news-rubric.ts';

test('tomorrow copy updates relative words in Ukrainian only at word boundaries',()=>{
 assert.equal(dayCopy('Сьогодні, сьогодні. Відсьогодні й сьогоднішній.',true,'uk'),'Завтра, завтра. Відсьогодні й сьогоднішній.');
 assert.equal(dayCopy('Що вчора не вдавалося, сьогодні під силу.',true,'uk'),'Що раніше не вдавалося, завтра під силу.');
});
test('English dates retain possessives and leave the original day intact',()=>{
 const raw='Today’s theme. What felt awkward yesterday becomes easier today.';
 assert.equal(dayCopy(raw,true,'en'),'Tomorrow’s theme. What felt awkward before becomes easier tomorrow.');
 assert.equal(dayCopy(raw,false,'en'),raw);
 assert.equal(dayCopy('Сьогодні',false,'uk'),'Сьогодні');
});
test('all twelve Janma Rashi names are readable in the selected locale',()=>{
 const names=SIGNS.map(s=>rashiName(s,'en'));
 assert.equal(new Set(names).size,12);
 assert.deepEqual([names[0],names[11]],['Mesha','Meena']);
 for(const s of SIGNS){
  assert.match(rashiName(s,'en'),/^[a-z]+$/i);
  assert.equal(rashiName(s,'uk'),s.sanskrit);
 }
});
const row=(n,score,flag=false)=>({date:'2026-12-'+n,ratings:{love:score,work:4,money:0},chandrashtama:flag,theme:{uk:'Дім',en:'Home'}});
const list=[row(20,5),row(22,2),row(21,2),row(23,4),row(24,5,true),row(25,5),row(26,5)];
const dates=list.slice(0,6).map(r=>r.date);
const p={list,bestFor:{love:dates,work:dates,money:dates},careful:['2026-12-25']};
test('only remaining highlighted days qualify, strongest score wins, ties use earlier date',()=>{
 const initial=JSON.stringify(p);
 assert.deepEqual(upcomingChoices(p,'2026-12-21').map(x=>[x.area,x.date,x.score]),[['love','2026-12-23',4],['work','2026-12-21',4]]);
 assert.equal(JSON.stringify(p),initial);
});
test('no fallback to expired, excluded or unscored dates at month end',()=>{
 assert.deepEqual(upcomingChoices(p,'2026-12-24'),[]);
 assert.deepEqual(upcomingChoices({...p,list:[]},'2026-12-20'),[]);
});
test('weekly summaries reflect actual dated events in each language',()=>{
 const lead=day=>composeRubric({kind:'week',key:'2026-12-21',start:'2026-12-21',end:'2026-12-27',days:7,events:[],keyDays:[{kind:'ekadashi',paksha:'Shukla',date:'2026-12-'+day}],eclipses:[],retrogradeAtStart:[]},()=>undefined).lead;
 for(const locale of ['uk','en']){
  assert.match(lead(21)[locale],/21/);
  assert.notEqual(lead(21)[locale],lead(23)[locale]);
 }
});

test('weekly headlines do not assign today to later dates',()=>{
 assert.equal(calendarHeadline('Words carry weight today','en'),'Words carry weight that day');
 assert.equal(calendarHeadline('Слова сьогодні мають вагу','uk'),'Слова цього дня мають вагу');
});
