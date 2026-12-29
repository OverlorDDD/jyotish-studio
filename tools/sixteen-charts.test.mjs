import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {sixteenCharts,SHODASHAVARGA} from '../apps/api/src/sixteen-charts.ts';
import {chartOf} from './support-natal-chart.mjs';
const root=fileURLToPath(new URL('..',import.meta.url));
// Lessons that teach exactly these three charts, and the integrity check that really covers only them.
const ABOUT_THREE=[/academy/i,/pedia-seo-jyotish\.ts$/,/billing-shop\.ts$/,/app\/astrology\/jyotish\/page\.tsx$/];
test('no page, rule or readme presents the natal module as three charts',()=>{
 const files=['AGENTS.md','README.md',...['apps/web/app','apps/web/lib'].flatMap(d=>readdirSync(root+d,{recursive:true}).filter(f=>/\.tsx?$/.test(f)).map(f=>d+'/'+f.replaceAll('\\','/')))];
 const bad=files.filter(f=>!ABOUT_THREE.some(r=>r.test(f))).flatMap(f=>readFileSync(root+f,'utf8').split('\n').flatMap((line,i)=>/\bD1\b.{0,14}\bD9\b.{0,14}\bD10\b/.test(line)&&!/\b16\b|sixteen|шістнадц|Older documents/i.test(line)?[f+':'+(i+1)]:[]));
 assert.deepEqual(bad,[],'name all sixteen charts');
});
test('the shared list always holds sixteen complete charts and refuses a chart that disagrees with the verified one',()=>{
 for(let seed=1;seed<=30;seed++){const m=sixteenCharts(chartOf(seed));assert.deepEqual([...m.keys()],[...SHODASHAVARGA]);for(const c of m.values()){assert.equal(Object.keys(c.planets).length,9);assert.ok(c.lagnaSign>=1&&c.lagnaSign<=12);}}
 const chart=chartOf(3),d9=chart.d9.map((p,i)=>i?p:{...p,sign:p.sign%12+1});assert.throws(()=>sixteenCharts({...chart,d9}),/disagree with the verified D9/);
});
