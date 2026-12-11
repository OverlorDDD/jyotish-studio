/** Historical fixed-input varga evidence is valid on [0,360), not a new
 * external replay. Only the reviewed negative-wrap change can carry it forward.
 * Both exact blob hashes AND the reversible source delta must match. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
export const HISTORICAL_RULES_BLOB='ebdef4337f307dd322625c15a0db13b976d523e5';
export const CURRENT_RULES_BLOB='b1649bf0073e1576efe0821d8bc173f592e1476d';
const SRC=new URL('../packages/jyotish-core/src/vargas.ts',import.meta.url);
const BEFORE=' return Math.min(360 + remainder, LAST_LONGITUDE);';
const AFTER=[
 ' const wrapped = 360 + remainder;',
 ' // FastTwoSum: 360 >= abs(remainder). If the rounded sum is above the',
 ' // exact residue, select its predecessor, preserving every representable edge.',
 ' const roundoff = remainder - (wrapped - 360);',
 ' return roundoff < 0 ? previousPositive(wrapped) : Math.min(wrapped, LAST_LONGITUDE);'
].join('\n');
function blobHash(source){
 const bytes=Buffer.from(source,'utf8');
 return createHash('sha1').update(Buffer.from('blob '+bytes.length+'\0')).update(bytes).digest('hex');
}
export function checkHistoricalInRangeEquivalence(source=readFileSync(SRC,'utf8')){
 const text=source.replace(/\r\n/g,'\n');
 const blob=blobHash(text);
 if(blob===HISTORICAL_RULES_BLOB)return blob;
 if(blob!==CURRENT_RULES_BLOB||!text.includes(AFTER)||
   blobHash(text.replace(AFTER,BEFORE))!==HISTORICAL_RULES_BLOB)
  throw Error('Unreviewed varga source delta; rerun external certification');
 return blob;
}
