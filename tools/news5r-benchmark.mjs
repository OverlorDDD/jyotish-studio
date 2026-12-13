import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
export const fixture=JSON.parse(readFileSync(new URL('./fixtures/news5r/galaxinews-benchmark.json',import.meta.url),'utf8'));
export function validate(samples,field){
 assert.equal(samples.length,206);
 assert.equal(new Set(samples.map(s=>s.id)).size,206);
 const originals=new Map(fixture.samples.map(s=>[s.id,s]));
 for(const s of samples){
  assert.ok(Number.isInteger(s.id)&&s.id>=1&&s.id<=206);
  const original=originals.get(s.id);
  for(const [key,value] of Object.entries(original))assert.deepEqual(s[key],value,'Original fixture mutated: '+s.id+' '+key);
  assert.ok(['F','E','X','N','I','A'].includes(s.human_label));
  assert.equal(s.in_metrics,s.human_label!=='A');
  assert.equal(s.relevant,s.human_label==='A'?null:['F','E'].includes(s.human_label));
  assert.ok(['dev','holdout'].includes(s.split));
  assert.ok(['accept','reject','review'].includes(s[field]),'Missing/invalid '+field+' at '+s.id);
 }
}
export function score(rows,field){
 const m={TP:0,FP:0,FN:0,TN:0,review:0,ambiguousAccepted:0,expiredAccepted:0};
 for(const s of rows){const d=s[field];if(d==='review')m.review++;if(!s.in_metrics){if(d==='accept')m.ambiguousAccepted++;continue;}const p=s.relevant,a=d==='accept';m[p?(a?'TP':'FN'):(a?'FP':'TN')]++;if(s.human_label==='X'&&a)m.expiredAccepted++;}
 return {...m,precision:m.TP+m.FP?m.TP/(m.TP+m.FP):null,recall:m.TP+m.FN?m.TP/(m.TP+m.FN):null};
}
export function evaluate(samples,field){
 validate(samples,field);
 const group=k=>Object.fromEntries([...new Set(samples.map(s=>s[k]))].map(v=>[v,score(samples.filter(s=>s[k]===v),field)]));
 return {all:score(samples,field),bySplit:group('split'),byPublisher:group('publisher_key'),bySourceTopic:group('topic_hint'),byLabel:group('human_label')};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const samples=process.argv[2]?JSON.parse(readFileSync(process.argv[2],'utf8')).samples:fixture.samples;
 const fields=process.argv[3]?[process.argv[3]]:['baseline_decision','prototype_decision'];
 console.log(JSON.stringify(Object.fromEntries(fields.map(f=>[f,evaluate(samples,f)])),null,2));
}
