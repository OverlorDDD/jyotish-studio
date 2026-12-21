import test from 'node:test';
import assert from 'node:assert/strict';
import {dayLabel} from '../apps/web/lib/panchanga-label.ts';
import {chooseInitialDay} from '../apps/web/lib/panchanga-integration.ts';

test('civil dates use identical weekday case and punctuation across ICU versions',()=>{
 const uk=['неділя','понеділок','вівторок','середа','четвер','п’ятниця','субота'];
 const en=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
 for(let i=0;i<7;i++){
  const date='2026-12-'+(20+i);
  assert.equal(dayLabel(date,'uk'),uk[i]+', '+(20+i)+' грудня');
  assert.equal(dayLabel(date,'en'),en[i]+' '+(20+i)+' December');
  assert.equal(dayLabel(date,'uk','weekday'),uk[i]);
  assert.equal(dayLabel(date,'en','short'),en[i].slice(0,3)+' '+(20+i));
 }
 assert.equal(dayLabel('2028-02-29','uk'),'вівторок, 29 лютого');
});
test('SSR day follows Kyiv or Delhi midnight and explicit date still wins',()=>{
 for(const [zone,t] of [['Europe/Kyiv','22:00'],['Asia/Kolkata','18:30']]){
  const next=new Date('2026-12-31T'+t+':00Z');
  assert.equal(chooseInitialDay(null,zone,new Date(+next-1)),'2026-12-31');
  assert.equal(chooseInitialDay(null,zone,next),'2027-01-01');
  assert.equal(chooseInitialDay('2026-12-31',zone,next),'2026-12-31');
 }
});
