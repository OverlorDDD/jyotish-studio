import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compareHistory} from './news-migration-history-audit.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const a='20261211210000_news_continuous_evidence',b='20261211210500_news_reference_visibility';
const file=Buffer.from('SELECT 1;\n');
const row=(name,checksum=hash(file),extra={})=>({migration_name:name,checksum,finished_at:'2026-12-12T12:00:00Z',rolled_back_at:null,...extra});
test('reports pending separately and identifies exact changed migration',()=>{
 const files=new Map([[a,file],[b,file]]);
 const ok=compareHistory([row(a)],files);assert.equal(ok.rawChecksumsMatch,true);assert.deepEqual(ok.pending,[b]);
 const bad=compareHistory([row(a,hash('different'))],files);assert.equal(bad.rawChecksumsMatch,false);assert.equal(bad.issues[0].name,a);assert.equal(bad.issues[0].kind,'checksum_mismatch');
});
test('line endings are evidence only, never silently accepted',()=>{
 const r=compareHistory([row(a,hash('SELECT 1;\r\n'))],new Map([[a,file]]));assert.equal(r.rawChecksumsMatch,false);assert.equal(r.issues[0].kind,'line_ending_difference');
});
test('unfinished, duplicate, missing and rolled-back history remain distinct',()=>{
 const r=compareHistory([row(a),row(a),row(b,hash(file),{finished_at:null}),row('20261201000000_missing'),row('20261201000001_reverted',hash(file),{rolled_back_at:'2026-12-12'})],new Map([[a,file],[b,file]]));
 assert.deepEqual(r.issues.map(i=>i.kind),['duplicate_applied_migration','unfinished_migration','applied_file_missing']);assert.equal(r.rolledBack.length,1);
});
