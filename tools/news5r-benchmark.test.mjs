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
