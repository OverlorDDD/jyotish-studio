import assert from 'node:assert/strict';
import {PrismaClient} from '@prisma/client';
import {captureShadowBatch} from '../apps/api/src/news/shadow-store.ts';
import {promoteEditorialPool,storedVerdictVisible} from '../apps/api/src/news/publication.ts';
import {NEWS5R_RULESET,acceptedSourceKeys} from '../apps/api/src/news/selection.ts';
import {RULESET} from '../apps/api/src/news/semantic-taxonomy.mjs';
import {selectedNewsSources} from '../apps/api/src/news-sources.ts';
if(process.env.CI!=='true'||process.env.NEWS_INGESTION_ENABLED!=='0'||new URL(process.env.DATABASE_URL||'').pathname!=='/news4_acceptance')throw Error('disposable CI DB required');
const db=new PrismaClient(),source=selectedNewsSources().rss.find(s=>s.key==='universe-today'),now=new Date();
assert.ok(source);
const url='https://www.universetoday.com/articles/news5r-semantic-disposable-fixture';
const item={url,title:'The JWST Spots Exomoons and Other Oddities in Orion',source:source.name,language:'en',publishedAt:new Date(+now-3600000),publishedAccuracy:'published',categories:[]};
const ctx={sourceKey:source.key,feedUrl:source.url,hint:source.hint,allowSnippet:false,isGdelt:false};
const keys=['NEWS5R_SELECTION_MODE','NEWS5R_V3_PARALLEL_ENABLED','NEWS5R_V3_PAGE_SOURCE_KEYS'],saved=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
try{
 process.env.NEWS5R_SELECTION_MODE='shadow';delete process.env.NEWS5R_V3_PAGE_SOURCE_KEYS;delete process.env.NEWS5R_V3_PARALLEL_ENABLED;
 await captureShadowBatch(db,[item],ctx,now);
 let row=await db.newsCandidateEvidence.findFirstOrThrow({where:{url}});
 const where={sourceKey:row.sourceKey,urlHash:row.urlHash,metadataHash:row.metadataHash};
 const baseline=await db.newsCandidateVerdict.findMany({where:{...where,rulesetVersion:NEWS5R_RULESET}});
 assert.equal(baseline.length,1);
 assert.equal(await db.newsCandidateVerdict.count({where:{...where,rulesetVersion:RULESET}}),0);
 process.env.NEWS5R_V3_PARALLEL_ENABLED='1';
 await captureShadowBatch(db,[item],ctx,now);
 await captureShadowBatch(db,[item],ctx,now);
 assert.deepEqual(await db.newsCandidateVerdict.findMany({where:{...where,rulesetVersion:NEWS5R_RULESET}}),baseline);
 const verdict=await db.newsCandidateVerdict.findMany({where:{...where,rulesetVersion:RULESET}});
 assert.equal(verdict.length,1);assert.equal(verdict[0].decision,'accept');assert.equal(verdict[0].topic,'astronomy');
 assert.equal(await db.newsArticle.count({where:{url}}),0);
 const bad={...process.env,NEWS5R_SELECTION_MODE:'active',NEWS5R_ACCEPTED_RULESET:RULESET,NEWS5R_APPROVED_TEXT_KEYS:source.key};
 assert.equal(acceptedSourceKeys(bad).size,0);assert.equal(await promoteEditorialPool(db,now,()=>4,bad),0);
 assert.equal(storedVerdictVisible({editorialRuleset:RULESET,editorialSourceKey:source.key,editorialKind:'news',publishedAt:item.publishedAt,publishedAccuracy:'published'},+now,bad),false);
 await captureShadowBatch(db,[{...item,title:'Buy now: limited-time offer'}],ctx,now);
 row=await db.newsCandidateEvidence.findFirstOrThrow({where:{url}});
 assert.notEqual(row.metadataHash,where.metadataHash);
 const changed=await db.newsCandidateVerdict.findMany({where:{sourceKey:row.sourceKey,urlHash:row.urlHash,metadataHash:row.metadataHash,rulesetVersion:RULESET}});
 assert.equal(changed.length,1);assert.equal(changed[0].decision,'reject');assert.equal(await db.newsArticle.count({where:{url}}),0);
 console.log('PASS: RC1_PARALLEL_DB_BASELINE_UNCHANGED_HASH_REBIND_NO_PUBLICATION');
}finally{
 await db.newsCandidateEvidence.deleteMany({where:{url}});
 await db.$disconnect();for(const k of keys){if(saved[k]===undefined)delete process.env[k];else process.env[k]=saved[k];}
}
