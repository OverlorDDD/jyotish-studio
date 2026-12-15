/** Separate review input from classifier outputs. Original capture is retained. */
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {fixture} from './news5r-benchmark.mjs';
import {NEWS5R_RULESET} from '../apps/api/src/news/selection.ts';
import {makeReviewPack} from './news5r-review-integrity.mjs';
const input=process.argv[2],output=process.argv[3];assert.ok(input&&output);
const old=new Set(fixture.samples.map(s=>s.title.trim().toLowerCase()));
const pack=makeReviewPack(readFileSync(input),old,NEWS5R_RULESET);
writeFileSync(output,JSON.stringify(pack,null,2)+'\n');
console.log('NEWS5R_REVIEW_PACK '+JSON.stringify({count:pack.samples.length,excluded:pack.meta.excluded}));
