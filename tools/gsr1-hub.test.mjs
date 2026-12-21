import test from 'node:test';
import assert from 'node:assert/strict';
import {westernCardReading} from '../apps/web/lib/horoscope-v3.ts';

const date='2026-12-21';
const r={date,system:'western',sign:2,ratings:{love:4,work:2},headline:{uk:'День',en:'Today'},
 sections:{love:{uk:'Влаштуйте побачення.',en:'Plan a date.'},work:{uk:'Перевірте цифри.',en:'Check the numbers.'}}};
test('uses the stronger topic, work on a tie, exact locale',()=>{
 assert.equal(westernCardReading(r,2,date,'uk'),r.sections.love.uk);
 for(const work of [4,5])assert.equal(westernCardReading({...r,ratings:{love:4,work}},2,date,'en'),r.sections.work.en);
});
test('no preview for another forecast, wrong language, missing data or repeated headline',()=>{
 for(const value of [undefined,{...r,sign:4},{...r,system:'vedic'},{...r,date:'2026-12-20'},
   {...r,sections:null},{...r,sections:{love:{uk:'Лише українською'}}},{...r,sections:{love:r.headline}}])
  assert.equal(westernCardReading(value,2,date,'en'),null);
});
