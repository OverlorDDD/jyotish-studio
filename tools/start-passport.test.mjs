import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {passportSigns,passportCode,parsePassportCode} from '../apps/web/lib/passport-code.ts';
import {FEELINGS as SITE_FEELINGS} from '../apps/web/lib/moon-feelings.ts';
import {FEELINGS as READER_FEELINGS} from '../apps/api/src/reader10-plain.ts';
import {NATAL_STEPS,safeGrowthEvent} from '../apps/web/lib/growth-metrics.ts';
import {SIGNS} from '../apps/web/lib/horoscope-signs.ts';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const result=(w,v,moons)=>({western:{sunSign:w},vedic:{sunSign:v,moonSigns:moons},timeKnown:false});
test('a shared passport survives the round trip for every sign, including the Aries–Pisces step',()=>{
 for(const s of SIGNS)for(const v of [s.n,s.n===1?12:s.n-1])for(const moons of [[7],[7,8]]){
  const p=passportSigns(result(s.n,v,moons));
  assert.deepEqual(parsePassportCode(passportCode(p)),p);
  assert.equal(p.moon===null,moons.length>1);
 }
});
test('impossible, foreign or broken values are refused',()=>{
 for(const code of ['','leo','leo-cancer','leo-aries-libra','leo-cancer-1990','leo-cancer-libra-1990','__proto__-leo-any'])assert.equal(parsePassportCode(code),null,code);
 for(const bad of [null,{},result(0,1,[1]),result(5,9,[1]),result(5,4,undefined)])assert.equal(passportSigns(bad),null);
});
test('the shared page stays out of search and holds no birth data',()=>{
 assert.match(read('apps/web/app/[locale]/passport/[code]/page.tsx'),/robots:\{index:false,follow:true\}/);
 assert.doesNotMatch(read('apps/web/app/sitemap.ts'),/passport/);
 assert.doesNotMatch(read('apps/web/lib/passport-code.ts'),/localStorage|sessionStorage|location\./);
});
test('the first step is measured by names only and only where the visitor acts',()=>{
 const page=read('apps/web/app/astrology/jyotish/page.tsx')+read('apps/web/app/components/YourDay.tsx');
 for(const name of NATAL_STEPS){
  assert.equal(safeGrowthEvent(name),true);
  assert.equal(page.split("reportGrowthEvent('"+name+"')").length,2,name+' is sent from one place');
 }
 assert.equal(safeGrowthEvent('natal_date_1990'),false);
});
test('Moon texts for a visitor without a birth time are the ones the full reading uses',()=>{
 assert.deepEqual(SITE_FEELINGS,READER_FEELINGS);
 assert.equal(SITE_FEELINGS.length,12);
});
