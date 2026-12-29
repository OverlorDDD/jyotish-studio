import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildNatalReport,REPORT_ENTITLEMENT,REPORT_PRODUCT} from '../apps/api/src/natal-report-domain.ts';
import {buildN6Reader} from '../apps/api/src/reader-n6.ts';
import {product} from '../apps/api/src/billing-domain.ts';
import {BIRTH,chartOf} from './support-natal-chart.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),AS_OF='2026-12-29';
test('the report repeats the verified reader word for word and never uses D60',()=>{
 for(const lang of ['uk','en'])for(let seed=1;seed<=24;seed++){
  const chart=chartOf(seed),r=buildNatalReport(chart,BIRTH,lang,AS_OF),reader=buildN6Reader(chart,lang,AS_OF,false);
  assert.deepEqual(r.chapters.map(c=>[c.title,c.lead,c.paragraphs]),reader.chapters.map(c=>[c.title,c.lead,c.paragraphs]));
  assert.doesNotMatch(JSON.stringify(r),/D60|undefined|NaN/);
  assert.equal(r.table.length,9);assert.equal(r.charts.length,3);
  for(const c of r.charts){assert.equal(c.cells.flatMap(x=>x.planets).length,9);assert.equal(c.cells.find(x=>x.sign===c.lagna).house,1);}
 }
});
test('periods follow one another from birth, exactly one is current, finished ones carry no advice',()=>{
 for(let seed=1;seed<=24;seed++){
  const r=buildNatalReport(chartOf(seed),BIRTH,'uk',AS_OF);
  assert.ok(r.periods[0].dates.startsWith('01.01.2000'));assert.equal(r.periods.filter(p=>p.current).length,1);
  const now=r.periods.findIndex(p=>p.current);assert.ok(r.periods.slice(0,now).every(p=>p.text===''));assert.ok(r.periods[now].text);
  for(let i=1;i<r.periods.length;i++)assert.equal(r.periods[i].dates.slice(0,10),r.periods[i-1].dates.slice(-10));
  assert.ok(r.minor.length>=2);
 }
});
test('an unverified chart produces no report; the product opens only the report',()=>{
 assert.equal(buildNatalReport(chartOf(3,false),BIRTH,'uk',AS_OF),null);
 assert.deepEqual(product(REPORT_PRODUCT).grants,[REPORT_ENTITLEMENT]);assert.equal(product('course-all').grants.includes(REPORT_ENTITLEMENT),false);
 const api=read('apps/api/src/natal-report.ts');assert.match(api,/ownerId:id/);assert.doesNotMatch(api,/console\.|writeFile/);
});
