import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkHistoricalInRangeEquivalence,CURRENT_RULES_BLOB} from './n4-varga-source-provenance.mjs';
test('historical fixed-input evidence accepts only the exact reviewed negative normalization delta',()=>{
 const source=readFileSync(new URL('../packages/jyotish-core/src/vargas.ts',import.meta.url),'utf8');
 assert.equal(checkHistoricalInRangeEquivalence(source),CURRENT_RULES_BLOB);
 assert.throws(()=>checkHistoricalInRangeEquivalence(source+'\n'),/Unreviewed varga source delta/);
 assert.throws(()=>checkHistoricalInRangeEquivalence(source.replace('if (remainder > 0) return remainder;','if (remainder > 0) return 0;')),/Unreviewed varga source delta/);
});
