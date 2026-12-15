/** RC1 independent gate. No automatic deployment, no training on holdout.
 * prepare <capture.json> <owner-audit.txt> <historical-capture.json> <template.json>
 * verify <capture.json> <owner-audit.txt> <historical-capture.json> <labelled.json>
 */
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fixture,score} from './news5r-benchmark.mjs';
import {makeReviewPack,verifyReviewCapture} from './news5r-review-integrity.mjs';
import {canonicalUrl,publisherDomain,classifyWithReason,editorialDecision,TOPICS} from '../apps/api/src/news-domain.ts';
import {RSS_SOURCES,NEWS4_TEXT_CANDIDATES,SCD23_CANDIDATE_FEEDS,SCD30_SITE_FEEDS,isBalancedFeed,isScd21RightsHeld,isScd21Feed} from '../apps/api/src/news-sources.ts';
import {classifyMetadataOnly} from '../apps/api/src/news-source-qualification.ts';
import {shadowEvidence} from '../apps/api/src/news/shadow-store.ts';
import {assess,RULESET,trustedIdentity} from '../apps/api/src/news/semantic-taxonomy.mjs';
const [mode,capture,audit,historical,target]=process.argv.slice(2);
assert.ok(['prepare','verify'].includes(mode)&&capture&&audit&&historical&&target,'See usage in file header');
const bytes=readFileSync(capture),auditBytes=readFileSync(audit),raw=auditBytes[0]===255&&auditBytes[1]===254?auditBytes.toString('utf16le').replace(/^\uFEFF/,''):auditBytes.toString('utf8');
const hist=JSON.parse(readFileSync(historical)),auditRows=raw.split(/\r?\n/).filter(l=>l.startsWith('TAXONOMY_ROW ')).map(l=>JSON.parse(l.slice(13)));
assert.equal(auditRows.length,635,'Original development audit required');
assert.equal(createHash('sha256').update(auditBytes).digest('hex'),'5adf73d1e2ebac8e690412939e5c046f4a89a69b82dd2563c9d396211d7a0095','Development audit bytes changed');
assert.equal(hist.samples.length,489,'Original historical capture required');
assert.equal(hist.meta.capturedAt,'2026-12-13T17:21:32.693Z');
const used=[...fixture.samples,...hist.samples,...auditRows],oldTitles=new Set(used.map(x=>x.title.trim().toLowerCase())),oldUrls=new Set(used.map(x=>canonicalUrl(x.url??'')).filter(Boolean));
const captured=JSON.parse(bytes);
for(const x of captured.samples)if(oldUrls.has(canonicalUrl(x.url)))oldTitles.add(x.title.trim().toLowerCase());
if(mode==='prepare'){
 const pack=makeReviewPack(bytes,oldTitles,RULESET);
 writeFileSync(target,JSON.stringify(pack,null,2)+'\n');
 console.log(JSON.stringify({status:pack.samples.length>=300?'UNLABELLED_REVIEW_INPUT_READY':'INSUFFICIENT_UNSEEN_INPUT',count:pack.samples.length,excluded:pack.meta.excluded,scope:'no model decisions or fabricated human labels'}));
 if(pack.samples.length<300)process.exitCode=1;
}else{
 const data=JSON.parse(readFileSync(target)),now=Date.parse(data.meta.evaluationAt);
 assert.ok(Number.isFinite(now)&&now<=Date.now());
 assert.ok(data.samples.length>=300,'At least 300 independent unseen rows');
 assert.ok(typeof data.meta.reviewProtocol==='string'&&data.meta.reviewProtocol.trim().length>=30&&!/^PENDING/i.test(data.meta.reviewProtocol));
 const captureSha256=verifyReviewCapture(data,bytes,oldTitles,RULESET);
 const registry=new Map([...RSS_SOURCES,...NEWS4_TEXT_CANDIDATES,...SCD23_CANDIDATE_FEEDS,...SCD30_SITE_FEEDS].map(s=>[s.key,s]));
 const hostSplits=new Map(),seen=new Set(),evaluated=[];
 for(const x of data.samples){
  const s=registry.get(x.publisher_key);assert.ok(s&&!isScd21RightsHeld(s.key),'Unqualified/held source');
  const url=canonicalUrl(x.url),publishedAt=new Date(x.publishedAt);
  assert.ok(url&&url===x.url&&!oldUrls.has(url)&&!oldTitles.has(x.title.trim().toLowerCase())&&!seen.has(url));
  assert.equal(x.id,createHash('sha256').update(url).digest('hex'));seen.add(url);
  assert.ok(['dev','holdout'].includes(x.split));const host=publisherDomain(s.url);
  assert.ok(host&&(!hostSplits.has(host)||hostSplits.get(host)===x.split),'Publisher cohort leakage');hostSplits.set(host,x.split);
  assert.equal(x.feed_url,s.url);assert.equal(x.publishedAccuracy,'published');assert.ok(Number.isFinite(+publishedAt)&&+publishedAt<=now);
  assert.ok(['F','E','X','N','I','A'].includes(x.human_label));
  assert.ok(typeof x.reviewed_by==='string'&&x.reviewed_by.trim()&&typeof x.label_reason==='string'&&x.label_reason.length>=10,'Independent provenance required');
  const relevant=['F','E'].includes(x.human_label);
  if(relevant){assert.ok(TOPICS.includes(x.topic_label)&&['news','evergreen','event'].includes(x.temporal_label));if(x.topic_labels!=null)assert.ok(Array.isArray(x.topic_labels)&&x.topic_labels.includes(x.topic_label)&&x.topic_labels.every(t=>TOPICS.includes(t)));}
  const archiveOnly=x.feed_page>1,metadataOnly=isScd21Feed(s.key),item={url,title:x.title,publishedAt,publishedAccuracy:'published',source:s.name,language:x.language??'unknown',description:x.description??undefined,categories:x.categories??[],hint:s.hint,archiveOnly,allowSnippet:s.allowSnippet&&!archiveOnly,allowEvergreenArchive:isBalancedFeed(s.key),smartDiscovery:true,curatedSource:true};
  const v2=shadowEvidence(item,{sourceKey:archiveOnly?'scd-archive:'+s.key+':'+x.feed_page:s.key,feedUrl:s.url,hint:s.hint,allowSnippet:item.allowSnippet,archiveOnly,metadataOnly,isGdelt:false},new Date(now));assert.ok(v2);
  const old=metadataOnly?classifyMetadataOnly(item,s.url,now):classifyWithReason(item,now);
  const v=v2.verdict,input={source_key:s.key,source_topic:s.hint,url,feed_url:s.url,title:x.title,categories:v2.row.categories,description:v2.row.editorialDescription,published_at:v2.row.publishedAt.toISOString(),published_accuracy:v2.row.publishedAccuracy,shadow_decision:v.decision,shadow_topic:v.topic,shadow_kind:v.contentKind,shadow_valid_until:v.validUntilDay,shadow_evidence:v.evidence,editorial_veto:editorialDecision(x.title,v2.row.editorialDescription??'')};
  assert.ok(trustedIdentity(input),'Unconfirmed publisher identity');
  const v3=assess(input,now);
  evaluated.push({sourceTopic:s.hint,split:x.split,human_label:x.human_label,in_metrics:x.human_label!=='A',relevant:x.human_label==='A'?null:relevant,legacy:old.article?'accept':'reject',v2:v.decision,v3:v3.decision,topicCorrect:!relevant||(x.topic_labels??[x.topic_label]).includes(v3.topic),temporalCorrect:!relevant||v3.kind===x.temporal_label});
 }
 const holdout=evaluated.filter(x=>x.split==='holdout');
 const metrics=rs=>({legacy:score(rs,'legacy'),v2:score(rs,'v2'),v3:score(rs,'v3')});
 const groups={all:metrics(evaluated),holdout:metrics(holdout),...Object.fromEntries(TOPICS.map(t=>[t,metrics(holdout.filter(x=>x.sourceTopic===t))]))};
 const correct=holdout.filter(x=>x.relevant&&x.v3==='accept'),topicAccuracy=correct.length?correct.filter(x=>x.topicCorrect).length/correct.length:0,temporalAccuracy=correct.length?correct.filter(x=>x.temporalCorrect).length/correct.length:0;
 const pass=m=>m.precision>=.95&&m.recall>=.90&&!m.expiredAccepted&&!m.ambiguousAccepted;
 const ok=holdout.length>=150&&groups.holdout.v3.TP+groups.holdout.v3.FN>=40&&groups.holdout.v3.TN+groups.holdout.v3.FP>=20&&pass(groups.all.v3)&&pass(groups.holdout.v3)&&topicAccuracy>=.90&&temporalAccuracy>=.95&&TOPICS.every(t=>groups[t].v3.TP+groups[t].v3.FN>=5&&groups[t].v3.TN+groups[t].v3.FP>=3&&!groups[t].v3.expiredAccepted&&!groups[t].v3.ambiguousAccepted);
 console.log(JSON.stringify({status:ok?'RC1_TEXT_METRIC_GATE_PASS':'RC1_TEXT_METRIC_GATE_BLOCKED',captureSha256,topicAccuracy,temporalAccuracy,groups,scope:'independent metadata-only gate; verify reviewer provenance externally; paragraph, production and activation gates separate'},null,2));if(!ok)process.exitCode=1;
}
