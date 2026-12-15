/** Independent, human-labelled real-URL acceptance; diagnostic Claude data
 * cannot satisfy this gate. No automatic production mutation or approval. */
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {canonicalUrl,publisherDomain,TOPICS} from '../apps/api/src/news-domain.ts';
import {RSS_SOURCES,isScd21RightsHeld,isScd21Feed} from '../apps/api/src/news-sources.ts';
import {NEWS5R_RULESET} from '../apps/api/src/news/selection.ts';
import {fixture,score} from './news5r-benchmark.mjs';
import {verifyReviewCapture} from './news5r-review-integrity.mjs';
import {shadowEvidence} from '../apps/api/src/news/shadow-store.ts';
const file=process.argv[2],capture=process.argv[3];if(!file||!capture)throw Error('Usage: node --experimental-strip-types tools/news5r-acceptance.mjs independent-labelled.json original-unlabelled.json');
const bytes=readFileSync(file),data=JSON.parse(bytes),rows=data.samples;
assert.ok(Array.isArray(rows)&&rows.length>=300,'At least 300 distinct real candidates required');
assert.ok(data.meta?.evaluationAt&&Number.isFinite(Date.parse(data.meta.evaluationAt)),'Frozen evaluation timestamp required');
const now=Date.parse(data.meta.evaluationAt);
assert.ok(now<=Date.now(),'Evaluation time cannot be future');
assert.equal(data.meta.ruleset,NEWS5R_RULESET);
assert.ok(typeof data.meta.reviewProtocol==='string'&&data.meta.reviewProtocol.trim().length>=30&&!/^PENDING/i.test(data.meta.reviewProtocol.trim()),'Document actual independent labeling protocol');
const oldKeys=new Set(fixture.samples.map(s=>s.publisher_key)),oldTitles=new Set(fixture.samples.map(s=>s.title.trim().toLowerCase()));
const captureSha256=verifyReviewCapture(data,readFileSync(capture),oldTitles,NEWS5R_RULESET);
const seen=new Set(),splits=new Map(),hostSplits=new Map(),registry=new Map(RSS_SOURCES.map(s=>[s.key,s])),evaluated=[];
const oldHosts=new Set(RSS_SOURCES.filter(s=>oldKeys.has(s.key)).map(s=>publisherDomain(s.url)));
for(const x of rows){
 const s=registry.get(x.publisher_key);assert.ok(s&&!isScd21RightsHeld(s.key),'Unqualified or held publisher');
 const url=canonicalUrl(x.url);assert.ok(url===x.url&&publisherDomain(url)===publisherDomain(s.url),'Real same-host canonical URL required');
 assert.ok(!/example\.|localhost|\.invalid$/i.test(new URL(url).hostname),'Synthetic URL');
 assert.equal(x.id,createHash('sha256').update(url).digest('hex'));assert.ok(!seen.has(url),'Duplicate URL');seen.add(url);
 assert.ok(!oldTitles.has(x.title.trim().toLowerCase()),'Historical diagnostic title reused');
 assert.ok(typeof x.title==='string'&&x.title.trim().length>0&&x.title.length<=300);
 assert.ok(Array.isArray(x.categories)&&x.categories.every(c=>typeof c==='string'));
 assert.ok(typeof x.feed_url==='string'&&publisherDomain(x.feed_url)===publisherDomain(s.url));
 assert.equal(x.publishedAccuracy,'published');const publishedAt=new Date(x.publishedAt);assert.ok(Number.isFinite(+publishedAt)&&+publishedAt<=now);
 assert.ok(['dev','holdout'].includes(x.split));assert.ok(!splits.has(s.key)||splits.get(s.key)===x.split,'Publisher leakage');splits.set(s.key,x.split);const host=publisherDomain(s.url);assert.ok(!hostSplits.has(host)||hostSplits.get(host)===x.split,'Publisher host leakage');hostSplits.set(host,x.split);
 assert.ok(['F','E','X','N','I','A'].includes(x.human_label),'Missing label');
 assert.ok(typeof x.reviewed_by==='string'&&x.reviewed_by.trim().length>0,'Reviewer provenance required');
 assert.ok(typeof x.label_reason==='string'&&x.label_reason.trim().length>=10,'Label rationale required');
 if(['F','E'].includes(x.human_label)){assert.ok(TOPICS.includes(x.topic_label));assert.ok(['news','evergreen','event'].includes(x.temporal_label));if(x.topic_labels!=null){assert.ok(Array.isArray(x.topic_labels)&&x.topic_labels.length>0&&x.topic_labels.every(t=>TOPICS.includes(t))&&x.topic_labels.includes(x.topic_label)&&new Set(x.topic_labels).size===x.topic_labels.length,'Invalid admissible topic set');}}
 if(x.split==='holdout')assert.ok(!oldKeys.has(s.key)&&!oldHosts.has(host),'Holdout publisher used in historical diagnostic');
 const archiveOnly=x.feed_page>1;
 const replay=shadowEvidence({url,title:x.title,publishedAt,publishedAccuracy:'published',source:s.name,language:x.language??'unknown',description:x.description??undefined,categories:x.categories},{sourceKey:archiveOnly?'scd-archive:'+s.key+':'+x.feed_page:s.key,feedUrl:s.url,hint:s.hint,allowSnippet:s.allowSnippet&&!archiveOnly,archiveOnly,metadataOnly:isScd21Feed(s.key),isGdelt:false},new Date(now));
 assert.ok(replay,'Candidate not replayable');
 const verdict=replay.verdict;
 const relevant=['F','E'].includes(x.human_label);
 evaluated.push({...x,sourceTopic:s.hint,relevant:x.human_label==='A'?null:relevant,in_metrics:x.human_label!=='A',candidate_decision:verdict.decision,topicCorrect:!relevant||(x.topic_labels??[x.topic_label]).includes(verdict.topic),kindCorrect:!relevant||verdict.contentKind===x.temporal_label});
}
const checks=[],report=(name,rs,p,r,minPositive=1,minNegative=1)=>{const m=score(rs,'candidate_decision');const ok=m.TP+m.FN>=minPositive&&m.TN+m.FP>=minNegative&&(m.precision??0)>=p&&(m.recall??0)>=r&&!m.expiredAccepted&&!m.ambiguousAccepted;checks.push({name,ok,...m});};
report('all',evaluated,.85,.85,100,50);
report('fresh',evaluated.filter(x=>x.human_label==='F'||!x.relevant),.85,.8,20,20);
report('evergreen',evaluated.filter(x=>x.human_label==='E'||!x.relevant),.85,.8,20,20);
const holdout=evaluated.filter(x=>x.split==='holdout');report('holdout',holdout,.85,.7,40,20);
for(const topic of TOPICS)report('holdout:'+topic,holdout.filter(x=>x.sourceTopic===topic),.85,.7,5,3);
// Do not manufacture negatives from a genuinely specialist publisher.
// Per-source metrics remain descriptive; independent topic/overall gates are mandatory.
const publisherDiagnostics=Object.fromEntries([...splits].filter(([,split])=>split==='holdout').map(([key])=>[key,score(holdout.filter(x=>x.publisher_key===key),'candidate_decision')]));
const misclassified=evaluated.filter(x=>x.relevant&&x.candidate_decision==='accept'&&(!x.topicCorrect||!x.kindCorrect)).length;
checks.push({name:'accepted topic and temporal labels',ok:misclassified===0,misclassified});
const ok=checks.every(x=>x.ok);
console.log(JSON.stringify({status:ok?'TEXT_METRIC_GATE_PASS':'TEXT_METRIC_GATE_BLOCKED',ruleset:NEWS5R_RULESET,corpusSha256:createHash('sha256').update(bytes).digest('hex'),captureSha256,checks,publisherDiagnostics,note:'Human provenance still requires owner verification; video, shadow and production gates are separate.'},null,2));
if(!ok)process.exitCode=1;
