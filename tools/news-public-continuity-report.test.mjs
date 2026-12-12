import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {summarizePublicContinuity} from './news-public-continuity-report.mjs';
const topics=['jyotish','astrology','tarot','yoga','meditation','vedic','self-development','astronomy'],H=3600000,D=24*H;
const hash=s=>createHash('sha256').update(s).digest('hex');
const start=Date.parse('2026-11-27T22:00:00Z'),now=new Date(start+14*D+2*H);
const sample=(d,h,n=5)=>({version:2,generatedAt:new Date(start+d*D+h*H+17*60000).toISOString(),topics:topics.map(topic=>({topic,state:n>=5?'target_met':'below_target',bilingualLowerBound:n,evidence:Array.from({length:n},(_,i)=>({id:hash(d+':'+topic+':'+i),publishedAt:new Date(start+d*D+5*60000).toISOString()}))}))});
const complete=()=>Array.from({length:14},(_,d)=>Array.from({length:24},(_,h)=>sample(d,h))).flat();
test('14 completed Kyiv days: repeated hourly observations are not duplicate publications',()=>{
 const r=summarizePublicContinuity(complete(),{now});
 assert.equal(r.days.length,14);assert.equal(r.daysMeetingObservedTextTarget,14);assert.equal(r.textGate,'OBSERVED_TEXT_TARGET_14_DAYS');
 assert.ok(r.days.every(d=>d.observedDistinctPublisherDatedBilingual===40&&d.expectedHours===24));
});
test('missing days and coverage cannot turn into healthy zero or pass',()=>{
 const r=summarizePublicContinuity(complete().filter((_,i)=>i>=24),{now});
 assert.equal(r.days[0].observedDistinctPublisherDatedBilingual,null);assert.equal(r.days[0].coverageSufficient,false);assert.equal(r.textGate,'NOT_PROVEN');
 const gaps=summarizePublicContinuity(complete().filter((_,i)=>i%24!==0),{now});
 assert.equal(gaps.daysMeetingObservedTextTarget,0);
});
test('metadata conflicts excluded and distinct daily shortfall not proven',()=>{
 const input=complete();input[1].topics[0].evidence[0].publishedAt=new Date(start+6*60000).toISOString();
 const r=summarizePublicContinuity(input,{now});assert.equal(r.conflictingArticleIdentities,1);assert.equal(r.days[0].topics[0].observedDistinctPublisherDatedBilingual,4);assert.equal(r.textGate,'NOT_PROVEN');
 const low=complete();for(const r of low.slice(0,24)){r.topics[0].evidence.pop();r.topics[0].bilingualLowerBound=4;r.topics[0].state='below_target';}
 assert.equal(summarizePublicContinuity(low,{now}).days[0].topics[0].state,'target_not_proven');
});
test('Kyiv DST civil-day length and partial current day',()=>{
 const r=summarizePublicContinuity([],{now:new Date('2026-11-01T12:00:00Z')});
 assert.equal(r.days.find(d=>d.day==='2026-10-25').expectedHours,25);assert.ok(!r.days.some(d=>d.day==='2026-11-01'));
});
