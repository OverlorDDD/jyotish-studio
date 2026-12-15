import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {assess,RULESET,TOPICS} from '../apps/api/src/news/semantic-taxonomy.mjs';
const path=process.argv[2],out=process.argv[3];assert.ok(path&&out,'input report, output JSON required');
const bytes=readFileSync(path),raw=bytes[0]===255&&bytes[1]===254?bytes.toString('utf16le').replace(/^\uFEFF/,''):bytes.toString('utf8');
const lines=raw.split(/\r?\n/),cohort=JSON.parse(lines.find(l=>l.startsWith('TAXONOMY_COHORT ')).slice(16));
const rows=lines.filter(l=>l.startsWith('TAXONOMY_ROW ')).map(l=>JSON.parse(l.slice(13)));
assert.equal(rows.length,cohort.source_url_rows);assert.equal(cohort.truncated,false);assert.equal(new Set(rows.map(r=>r.url_hash)).size,cohort.distinct_urls);assert.equal(rows.length,cohort.distinct_urls);
const now=Date.parse(cohort.snapshot_utc);assert.ok(Number.isFinite(now));
const results=rows.map(r=>({url:r.url,title:r.title,source_key:r.source_key,source_topic:r.source_topic,published_at:r.published_at,fresh24:r.fresh24,stored_status:r.stored_status,legacy:r.legacy_same_hash_decision??'unknown',v2:r.shadow_decision,v2topic:r.shadow_topic,v3:assess(r,now)}));
const count=(rs,p)=>rs.filter(p).length;
function summarize(rs){const v2=r=>r.v2==='accept',v3=r=>r.v3.decision==='accept',old=r=>r.legacy==='accept';return {n:rs.length,legacy:count(rs,old),v2:count(rs,v2),v3:count(rs,v3),legacyFresh:count(rs,r=>r.fresh24&&old(r)),v2Fresh:count(rs,r=>r.fresh24&&v2(r)),v3Fresh:count(rs,r=>r.fresh24&&v3(r)),v2Missing:count(rs,r=>!r.stored_status&&v2(r)),v3Missing:count(rs,r=>!r.stored_status&&v3(r)),v3FreshMissing:count(rs,r=>r.fresh24&&!r.stored_status&&v3(r)),gained:count(rs,r=>!v2(r)&&v3(r)),lost:count(rs,r=>v2(r)&&!v3(r)),unresolved:count(rs,r=>!r.v3.topic),needsParagraph:count(rs,r=>r.v3.needsParagraph&&r.v3.decision!=='reject')};}
const report={ruleset:RULESET,scope:'same-cohort metadata-only candidate replay; not human labels or publication',inputSha256:createHash('sha256').update(bytes).digest('hex'),cohort,summary:summarize(results),bySourceTopic:Object.fromEntries(TOPICS.map(t=>[t,summarize(results.filter(r=>r.source_topic===t))])),acceptedByRoutedTopic:Object.fromEntries(TOPICS.map(t=>[t,count(results,r=>r.v3.decision==='accept'&&r.v3.topic===t)])),recoveryPreview:results.filter(r=>!r.stored_status&&r.v3.decision==='accept').sort((a,b)=>Number(b.fresh24)-Number(a.fresh24)||b.published_at.localeCompare(a.published_at)).map(r=>({url:r.url,title:r.title,topic:r.v3.topic,kind:r.v3.kind,fresh24:r.fresh24,reason:r.v3.reason})),results};
writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({summary:report.summary,acceptedByRoutedTopic:report.acceptedByRoutedTopic},null,2));
