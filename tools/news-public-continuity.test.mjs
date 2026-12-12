import test from 'node:test';
import assert from 'node:assert/strict';
import {probePublicContinuity} from './news-public-continuity.mjs';
const now=new Date('2026-12-12T12:00:00Z'),date='2026-12-12T10:00:00Z',options={now,pause:async()=>{}};
const fixture=(url,n=5,extra={})=>{const q=new URL(url).searchParams,topic=q.get('topic');return {items:Array.from({length:n},(_,i)=>({id:topic+'-'+i,topic,sourceKind:'news',publishedAccuracy:'published',publishedAt:date,contentKind:'unknown',portalPublishedAt:null})),total:n,freshness:{publisherDated24h:n},lastScan:{createdAt:date.replace('10:','11:').replace('11:00','11:45')},...extra};};
const reply=body=>new Response(JSON.stringify(body),{headers:{'content-type':'application/json'}});
test('public checker counts same bilingual story once across locales and excludes archive/own/observed',async()=>{
 const result=await probePublicContinuity(async url=>{const b=fixture(url,8);b.items[5].sourceKind='own';b.items[6].publishedAccuracy='observed';b.items[7].portalPublishedAt=date;b.freshness.publisherDated24h=5;return reply(b);},options);
 assert.equal(result.bilingualExact,40);assert.equal(result.needsAttention,false);assert.ok(result.topics.every(t=>t.state==='target_met'));
});
test('missing locale, incomplete sample and stale scan never become healthy zeros',async()=>{
 const a=await probePublicContinuity(async url=>new URL(url).searchParams.get('lang')==='uk'?reply(fixture(url)):new Response('',{status:503}),options);
 assert.equal(a.bilingualExact,null);assert.equal(a.bilingualLowerBound,null);assert.ok(a.topics.every(t=>t.state==='unavailable'));
 const b=await probePublicContinuity(async url=>reply(fixture(url,3,{total:100,freshness:{publisherDated24h:10}})),options);
 assert.equal(b.bilingualExact,null);assert.equal(b.bilingualLowerBound,24);assert.ok(b.topics.every(t=>t.state==='unknown_truncated'));
 const c=await probePublicContinuity(async url=>reply(fixture(url,5,{lastScan:{createdAt:'2026-12-12T08:00:00Z'}})),options);
 assert.ok(c.topics.every(t=>t.state==='scan_stale'));
});
test('confirmed deficit and mismatched dates are separate',async()=>{
 const a=await probePublicContinuity(async url=>reply(fixture(url,2)),options);
 assert.equal(a.bilingualExact,16);assert.ok(a.topics.every(t=>t.state==='below_target'));
 const b=await probePublicContinuity(async url=>{const body=fixture(url);if(new URL(url).searchParams.get('lang')==='en')body.items[0].publishedAt='2026-12-12T09:00:00Z';return reply(body);},options);
 assert.equal(b.bilingualExact,null);assert.ok(b.topics.every(t=>t.state==='metadata_conflict'));
});
