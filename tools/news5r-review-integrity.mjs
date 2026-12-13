/** Immutable source metadata; independent labels may be added, never source facts changed. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const fields=['id','url','publisher_key','topic_hint','split','language','title','publishedAt','publishedAccuracy','feed_page','feed_url','categories','description'];
const metadata=row=>Object.fromEntries(fields.map(k=>[k,row[k]??null]));
export function makeReviewPack(raw,oldTitles,ruleset){
 const data=JSON.parse(raw),seen=new Set(),rows=[];
 for(const s of data.samples){
  if(oldTitles.has(s.title.trim().toLowerCase())||seen.has(s.id)||s.publishedAccuracy!=='published')continue;
  seen.add(s.id);
  rows.push({...metadata(s),human_label:null,topic_label:null,topic_labels:null,temporal_label:null,reviewed_by:null,label_reason:null});
 }
 return {meta:{evaluationAt:data.meta.capturedAt,ruleset,captureSha256:hash(raw),count:rows.length,excluded:data.samples.length-rows.length,reviewProtocol:'PENDING: independent reviewer must document review process; no classifier outputs provided.'},samples:rows};
}
export function verifyReviewCapture(labelled,raw,oldTitles,ruleset){
 const expected=makeReviewPack(raw,oldTitles,ruleset);
 for(const key of ['evaluationAt','ruleset','captureSha256','count','excluded'])assert.equal(labelled.meta?.[key],expected.meta[key],'Frozen capture metadata mismatch: '+key);
 assert.equal(labelled.samples.length,expected.samples.length,'Frozen review cohort size changed');
 const originals=new Map(expected.samples.map(row=>[row.id,row]));
 const seen=new Set();
 for(const row of labelled.samples){
  assert.ok(originals.has(row.id)&&!seen.has(row.id),'Unknown or duplicate frozen ID');
  seen.add(row.id);
  assert.deepEqual(metadata(row),metadata(originals.get(row.id)),'Frozen source metadata changed: '+row.id);
 }
 return expected.meta.captureSha256;
}
