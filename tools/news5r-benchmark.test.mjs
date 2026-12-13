import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,evaluate} from './news5r-benchmark.mjs';
import {classifyWithReason} from '../apps/api/src/news-domain.ts';
import {isBalancedFeed} from '../apps/api/src/news-sources.ts';
test('NEWS5R immutable legacy evidence and strict evaluator',()=>{
 const {samples,meta}=fixture;
 assert.equal(meta.evaluation_now,'2026-12-13T15:00:00Z');
 const a=evaluate(samples,'baseline_decision').all,b=evaluate(samples,'prototype_decision').all;
 assert.deepEqual([a.TP,a.FP,a.FN,a.TN],[34,4,94,52]);
 assert.deepEqual([b.TP,b.FP,b.FN,b.TN],[123,26,5,30]);
 assert.throws(()=>evaluate(samples,'candidate_decision'));
 assert.throws(()=>evaluate([...samples.slice(0,-1),samples[0]],'baseline_decision'));
 for(const s of samples){
  const c={url:'https://example-'+s.publisher_key+'.com/'+encodeURIComponent(s.title.slice(0,40)),title:s.title,publishedAt:new Date(s.published_date+'T12:00:00Z'),source:s.publisher_key,language:'en',hint:s.topic_hint,allowSnippet:false,allowEvergreenArchive:isBalancedFeed(s.publisher_key),smartDiscovery:true,archiveOnly:s.feed_page>1,curatedSource:true,publishedAccuracy:'published'};
  const actual=classifyWithReason(c,Date.parse(meta.evaluation_now));
  assert.equal(actual.reason,s.baseline_reason,'sample '+s.id);
  assert.equal(actual.article?.topic??null,s.baseline_topic,'sample '+s.id);
 }
});

import {makeReviewPack,verifyReviewCapture} from './news5r-review-integrity.mjs';
import {freshnessBreakdown} from './news5r-freshness.mjs';
test('independent review cannot change dates, categories, publisher, split or cohort',()=>{
 const raw=Buffer.from(JSON.stringify({meta:{capturedAt:'2026-12-13T15:00:00Z'},samples:[{id:'a',title:'A real source title',publishedAccuracy:'published',publishedAt:'2026-12-12T14:00:00Z',categories:['Yoga'],split:'holdout'},{id:'b',title:'Another real title',publishedAccuracy:'published',publishedAt:'2026-12-12T14:00:00Z'}]}));
 const pack=makeReviewPack(raw,new Set(),'ruleset');
 pack.samples[0].human_label='E';
 assert.ok(verifyReviewCapture(pack,raw,new Set(),'ruleset'));
 for(const [key,value] of [['publishedAt','2026-12-13T14:00:00Z'],['categories',['Tarot']],['split','dev'],['publisher_key','other']]){
  const changed=structuredClone(pack);changed.samples[0][key]=value;
  assert.throws(()=>verifyReviewCapture(changed,raw,new Set(),'ruleset'),/Frozen source metadata changed/);
 }
 const subset=structuredClone(pack);subset.samples.pop();
 assert.throws(()=>verifyReviewCapture(subset,raw,new Set(),'ruleset'),/cohort size/);
 assert.throws(()=>verifyReviewCapture(pack,Buffer.from(raw.toString()+' '),new Set(),'ruleset'),/captureSha256/);
});
test('supply evidence separates verified publisher freshness from archive and observation time',()=>{
 const now=new Date('2026-12-13T15:00:00Z');
 const base={sourceKey:'source',topic:'yoga',old:'reject',new:'accept',publishedAccuracy:'published'};
 const result=freshnessBreakdown([
  {...base,publishedAt:'2026-12-12T15:00:00Z'},
  {...base,publishedAt:'2026-12-06T15:00:00Z'},
  {...base,publishedAt:'2026-12-06T14:59:59Z'},
  {...base,publishedAt:'2026-12-13T14:00:00Z',publishedAccuracy:'observed'},
  {...base,publishedAt:'2026-12-13T16:00:00Z'}
 ],['yoga','tarot'],now);
 assert.deepEqual(Object.values(result.byAge).map(x=>x.unique),[1,1,1,1,1]);
 assert.deepEqual(result.freshByRoutedTopic,{yoga:1,tarot:0});
 assert.deepEqual(result.byPublisher.source,{raw24h:1,legacyEligible24h:0,newEligible24h:1});
});

import {supplyCatalog,supplementPlan} from './news5r-supply-catalog.mjs';
test('fresh supply catalog retains cohorts, deduplicates endpoints and respects holds',()=>{
 const rows=supplyCatalog();
 assert.equal(new Set(rows.map(s=>new URL(s.url).href)).size,rows.length);
 assert.equal(new Set(rows.map(s=>s.key)).size,rows.length);
 assert.ok(rows.some(s=>s.key==='news4-exp-ttd-press'));
 assert.ok(rows.some(s=>s.key==='scd21-todaysjourneytarot-com'));
 assert.ok(!rows.some(s=>s.key==='scd21-askastrology-com'||s.key.startsWith('news4-exp-hindustan-')));
 const plan=supplementPlan([{key:'a',url:'https://example.org/feed'},{key:'b',url:'https://www.example.org/other'},{key:'c',url:'https://other.org/feed'}],[{key:'a',endpoint:'https://example.org/feed',reason:'feed HTTP 429'}]);
 assert.deepEqual(plan.pending.map(s=>s.key),['c']);assert.deepEqual(plan.deferred.map(s=>s.key),['b']);
});
