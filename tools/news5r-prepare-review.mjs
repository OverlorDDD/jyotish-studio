/** Separate review input from classifier outputs. Original capture is retained. */
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fixture} from './news5r-benchmark.mjs';
import {NEWS5R_RULESET} from '../apps/api/src/news/selection.ts';
const input=process.argv[2],output=process.argv[3];assert.ok(input&&output);
const raw=readFileSync(input),data=JSON.parse(raw),old=new Set(fixture.samples.map(s=>s.title.trim().toLowerCase()));
const seen=new Set(),rows=[];
for(const s of data.samples){if(old.has(s.title.trim().toLowerCase())||seen.has(s.id)||s.publishedAccuracy!=='published')continue;seen.add(s.id);
 // Never copy any classifier decision, metric, or label from an input file.
 const {id,url,publisher_key,topic_hint,split,language,title,publishedAt,publishedAccuracy,feed_page,feed_url,categories,description}=s;
 rows.push({id,url,publisher_key,topic_hint,split,language,title,publishedAt,publishedAccuracy,feed_page,feed_url,categories,description,human_label:null,topic_label:null,topic_labels:null,temporal_label:null,reviewed_by:null,label_reason:null});
}
const pack={meta:{evaluationAt:data.meta.capturedAt,ruleset:NEWS5R_RULESET,captureSha256:createHash('sha256').update(raw).digest('hex'),count:rows.length,excluded:data.samples.length-rows.length,reviewProtocol:'PENDING: independent reviewer must document review process; no classifier outputs provided.'},samples:rows};
writeFileSync(output,JSON.stringify(pack,null,2)+'\n');console.log('NEWS5R_REVIEW_PACK '+JSON.stringify({count:rows.length,excluded:pack.meta.excluded}));
