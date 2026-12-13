import test from 'node:test';
import assert from 'node:assert/strict';
import {parseXml} from '../apps/api/src/news-domain.ts';
import {evaluateEditorial,selectEditorialCandidates,news5rShadowEnabled} from '../apps/api/src/news/selection.ts';
import {shadowEvidence} from '../apps/api/src/news/shadow-store.ts';
import {fixture,evaluate} from './news5r-benchmark.mjs';
const now=Date.parse('2026-12-13T15:00:00Z');
const item={url:'https://example.org/article',title:'The role of ethics in ordinary life',source:'Fixture',language:'en',hint:'vedic',sourceKey:'hinduism-today',publishedAt:new Date('2010-01-01T00:00:00Z'),publishedAccuracy:'published',identityConfirmed:true,rightsAllowed:true,curatedSource:true};
test('RSS and Atom categories bounded, old parser security unchanged',()=>{
 const rss='<rss><channel><item><title>Example educational article</title><link>https://example.org/article</link><pubDate>Sun, 13 Dec 2026 12:00:00 GMT</pubDate><category>Philosophy</category><category>Philosophy</category><category>Practice</category></item></channel></rss>';
 assert.deepEqual(parseXml(rss,'Fixture')[0].categories,['Philosophy','Practice']);
 const atom='<feed><entry><title>Example educational article</title><link href="https://example.org/article"/><published>2026-12-13T12:00:00Z</published><category term="Philosophy"/></entry></feed>';
 assert.deepEqual(parseXml(atom,'Fixture')[0].categories,['Philosophy']);
 assert.equal(parseXml('<!DOCTYPE rss>'+rss,'Fixture').length,0);
});
test('independent evidence, no age-only veto, no weak-source admission, rights and date veto',()=>{
 const out=evaluateEditorial(item,now);assert.equal(out.decision,'accept');assert.equal(out.contentKind,'evergreen');
 assert.equal(evaluateEditorial({...item,sourceKey:'unknown'},now).decision,'review');
 const blocked=evaluateEditorial({...item,rightsAllowed:false},now);assert.equal(blocked.decision,'reject');assert.equal(blocked.evidence.topic,'dedicated_source');
 assert.equal(evaluateEditorial({...item,identityConfirmed:false},now).decision,'reject');
 assert.equal(evaluateEditorial({...item,publishedAt:new Date(now+1)},now).decision,'reject');
 assert.equal(evaluateEditorial({...item,categories:['Shopping']},now).decision,'reject');
 assert.equal(evaluateEditorial({...item,title:'Daily horoscope for December 1, 2026'},now).decision,'review');
 assert.equal(news5rShadowEnabled({}),false);assert.equal(news5rShadowEnabled({NEWS5R_SELECTION_MODE:'active'}),false);
});
test('repeated poll does not duplicate verdict, changed metadata does, rights-safe storage',()=>{
 const ctx={sourceKey:'hinduism-today',hint:'vedic',feedUrl:'https://example.org/feed',allowSnippet:false,isGdelt:false};
 const a=shadowEvidence({...item,description:'Not permitted for persistent storage'},ctx,new Date(now));
 const b=shadowEvidence(item,ctx,new Date(now+1000));
 assert.equal(a.verdict.id,b.verdict.id);assert.equal(a.row.editorialDescription,null);
 assert.notEqual(a.verdict.id,shadowEvidence({...item,categories:['Philosophy']},ctx,new Date(now)).verdict.id);
 assert.equal(shadowEvidence(item,{...ctx,feedUrl:'https://elsewhere.org/feed'},new Date(now)).verdict.decision,'reject');
});
test('selection is bounded, topic-balanced and globally deduplicated',()=>{
 const assessment=evaluateEditorial(item,now);
 const make=(id,publisher,topic)=>({urlHash:id,sourceKey:'fixture',publisher,publishedAt:item.publishedAt,assessment:{...assessment,topic}});
 const rows=[make('a','P','vedic'),make('a','P','vedic'),make('b','P','vedic'),make('c','P','vedic'),make('d','Q','yoga')];
 const selected=selectEditorialCandidates(rows,10);
 assert.equal(selected.length,3);assert.equal(new Set(selected.map(r=>r.urlHash)).size,3);assert.equal(selected[1].assessment.topic,'yoga');
 assert.deepEqual(selectEditorialCandidates(rows,0),[]);
});
test('historical diagnostic replay runs candidate on all 206, does not certify activation',()=>{
 const samples=fixture.samples.map(s=>({...s,candidate_decision:evaluateEditorial({url:'https://example-'+s.publisher_key+'.com/'+s.id,title:s.title,publishedAt:new Date(s.published_date+'T12:00:00Z'),publishedAccuracy:'published',source:s.publisher_key,language:'en',hint:s.topic_hint,sourceKey:s.publisher_key,curatedSource:true,identityConfirmed:true,rightsAllowed:true},now).decision}));
 const result=evaluate(samples,'candidate_decision');
 console.log('NEWS5R_DIAGNOSTIC_ONLY',JSON.stringify({all:result.all,holdout:result.bySplit.holdout,bySourceTopic:result.bySourceTopic}));
 assert.equal(result.all.TP+result.all.FP+result.all.FN+result.all.TN,184);
});
