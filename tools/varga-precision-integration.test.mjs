import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateChart,localToUTC} from '../packages/jyotish-core/src/index.ts';
import {compareSampledVargaStability,VARGA_RULESET_VERSION} from '../packages/jyotish-core/src/vargas.ts';
import {verifyCalculatedChart} from '../apps/api/src/jyotish-integrity.ts';
import {makeN4RcPayload} from '../apps/api/src/n4-rc-contract.ts';
import {makeN4D60Candidate} from '../apps/api/src/n4-d60-candidate.ts';
import {buildN4VargaReadings,compactN4VargaFacts} from '../apps/api/src/reader-varga-n4.ts';
import {hasN4RcView} from '../apps/web/lib/n4-rc-view.ts';
import {hasD60Provisional} from '../apps/web/lib/n4-d60-view.ts';
import {isCurrentVerifiedChart,originalSignsAgree} from '../apps/api/src/personal-chart-recovery.ts';
import {runCalculation} from '../apps/api/src/logic.ts';
import {getEphemeris} from '../apps/api/src/ephemeris.ts';

const input = {date:'2000-01-01',time:'12:00',timeZone:'Etc/UTC',latitude:0,longitude:0};
const boundary=10/3;
const points = ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'].map((name,i)=>({
  name,longitude:[29.999999999999996,boundary,60,90,120,150,180,215,35][i],speed:1
}));

test('boundary chart survives the integrity gate, both public projections, both Readers and AI facts',()=>{
 const eph = {ascendant:boundary,ayanamsa:23,positions:points,julianDay:2451545,backend:'synthetic precision fixture'};
 const chart=calculateChart(input,eph);
 const verification=verifyCalculatedChart(input,eph,chart,localToUTC(input.date,input.time,input.timeZone));
 const n4=makeN4RcPayload(chart,verification),n4D60=makeN4D60Candidate(chart,verification);
 const source={...chart,verification,n4,n4D60};
 assert.equal(chart.lagnaD9.longitude,30);
 assert.equal(chart.d9.find(p=>p.name==='Moon').degreesInSign,0);
 assert.equal(chart.d1.find(p=>p.name==='Moon').pada,2);
 assert.equal(chart.d1.find(p=>p.name==='Sun').sign,1);
 assert.equal(n4.ruleVersion,VARGA_RULESET_VERSION);
 assert.equal(n4D60.rulesVersion,VARGA_RULESET_VERSION);
 assert.equal(n4.sourceDigest,verification.digest);
 assert.equal(hasN4RcView(source),true);
 assert.equal(hasD60Provisional(source),true);
 for (const lang of ['uk','en']) assert.equal(buildN4VargaReadings(source,lang).status,'available');
 assert.match(compactN4VargaFacts(source),/D60: METHOD_ONLY/);
 assert.equal(isCurrentVerifiedChart(source),true);
 const historical=structuredClone(source);
 delete historical.config.vargaRulesVersion;
 historical.n4.ruleVersion=historical.n4D60.rulesVersion='n4-parashari-v1.0.0';
 assert.equal(hasN4RcView(historical),true);
 assert.equal(hasD60Provisional(historical),true);
 assert.equal(isCurrentVerifiedChart(historical),false);
 assert.equal(originalSignsAgree(historical,source),true);
 historical.lagnaD9.sign=1;
 assert.equal(originalSignsAgree(historical,source),false);
 const future=structuredClone(source);
 future.n4.ruleVersion=future.n4D60.rulesVersion='unknown';
 assert.equal(hasN4RcView(future),false);
 assert.equal(hasD60Provisional(future),false);
});

test('sampled stability detects a one-ULP ingress only in the points that move',()=>{
 const samples=[{offsetMinutes:0,ascendantLongitude:3.333333333333333,points},
                {offsetMinutes:1,ascendantLongitude:boundary,points}];
 const result=compareSampledVargaStability(samples);
 assert.equal(result.length,16);
 assert.deepEqual(result.find(r=>r.division===9).changedBodies,['Ascendant']);
 assert.deepEqual(result.find(r=>r.division===1).changedBodies,[]);
});

test('native Swiss near-edge synthetic location runs through the actual natal API service',async()=>{
 const r=await runCalculation({...input,longitude:-177.7043449638284});
 assert.match(r.ephemeris,/verified-SWIEPH/);
 assert.ok(Math.abs(r.ascendant.longitude-170)<1e-9);
 // libm / CPU can select either side. The representable input decides the sign.
 const expected=r.ascendant.longitude<170?3:4;
 assert.equal(r.lagnaD9.sign,expected);
 const d9=r.n4.charts.find(c=>c.division===9);
 assert.equal(d9.lagnaSign,expected);
 assert.ok(d9.lagnaBoundaryArcseconds<0.00001);
 assert.equal(hasN4RcView(r)&&hasD60Provisional(r),true);
});

test('three independent Swiss time samples detect an actual D9 Lagna crossing',async()=>{
 const samples=[];
 for (const [offsetMinutes,time] of [[-1,'11:59'],[0,'12:00'],[1,'12:01']]) {
  const e=await getEphemeris({...input,time,longitude:-177.7043449638284});
  assert.match(e.backend,/verified-SWIEPH/);
  samples.push({offsetMinutes,ascendantLongitude:e.ascendant,points:e.positions});
 }
 assert.ok(samples[0].ascendantLongitude<170 && samples[2].ascendantLongitude>170);
 const result=compareSampledVargaStability(samples);
 assert.equal(result.find(c=>c.division===9).lagnaChanged,true);
 assert.equal(result.find(c=>c.division===1).lagnaChanged,false);
});
