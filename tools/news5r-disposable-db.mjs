import assert from 'node:assert/strict';
import {PrismaClient} from '@prisma/client';
import {captureShadowBatch,appendLegacyVerdict,shadowPoolSnapshot} from '../apps/api/src/news/shadow-store.ts';
import {promoteEditorialPool,storedVerdictVisible,loadEditorialPromotionPool} from '../apps/api/src/news/publication.ts';
import {NEWS5R_RULESET} from '../apps/api/src/news/selection.ts';
import {selectedNewsSources} from '../apps/api/src/news-sources.ts';
if(process.env.CI!=='true'||process.env.NEWS_INGESTION_ENABLED!=='0'||new URL(process.env.DATABASE_URL||'').pathname!=='/news4_acceptance')throw Error('disposable CI DB required');
const db=new PrismaClient(),now=new Date(),source=selectedNewsSources().rss.find(s=>s.key==='hinduism-today');
assert.ok(source);
const url='https://www.hinduismtoday.com/news5r-disposable-ci-fixture';
const ctx={sourceKey:source.key,feedUrl:source.url,hint:source.hint,allowSnippet:false,isGdelt:false};
const item={url,title:'The role of ethics in ordinary life',source:source.name,language:'en',publishedAt:new Date('2010-01-01T00:00:00Z'),publishedAccuracy:'published',categories:['Philosophy']};
try{
 await captureShadowBatch(db,[item],ctx,now);
 await captureShadowBatch(db,[item],ctx,new Date(+now+1000));
 const row=await db.newsCandidateEvidence.findFirstOrThrow({where:{url}});
 assert.equal(await db.newsCandidateVerdict.count({where:{sourceKey:row.sourceKey,urlHash:row.urlHash}}),1);
 await appendLegacyVerdict(db,row.sourceKey,row.urlHash,'date_old_non_evergreen');
 await appendLegacyVerdict(db,row.sourceKey,row.urlHash,'date_old_non_evergreen');
 assert.equal(await db.newsCandidateVerdict.count({where:{sourceKey:row.sourceKey,urlHash:row.urlHash}}),2);
 assert.equal(await db.newsArticle.count({where:{url}}),0);
 const shadowEnv={...process.env,NEWS5R_SELECTION_MODE:'shadow'};
 const stats=await shadowPoolSnapshot(db,now,shadowEnv);assert.equal(stats.counts.accept,1);assert.equal(stats.byKind.evergreen,1);assert.equal(stats.bySource[source.key].unique,1);assert.equal(stats.publication.stored,0);
 assert.equal(await promoteEditorialPool(db,now,()=>4,shadowEnv),0);
 const activeEnv={...process.env,NEWS5R_SELECTION_MODE:'active',NEWS5R_ACCEPTED_RULESET:NEWS5R_RULESET,NEWS5R_APPROVED_TEXT_KEYS:source.key};
 assert.equal(await promoteEditorialPool(db,now,()=>4,activeEnv),1);
 assert.equal(await promoteEditorialPool(db,now,()=>4,activeEnv),0);
 const article=await db.newsArticle.findFirstOrThrow({where:{url}});
 assert.equal(article.publishedAt.toISOString(),item.publishedAt.toISOString());assert.equal(article.editorialKind,'evergreen');assert.equal(article.summary,null);
 assert.equal(storedVerdictVisible(article,+now,activeEnv),true);assert.equal(storedVerdictVisible(article,+now,shadowEnv),false);
 // A published URL and a rejected candidate cannot consume a bounded pool.
 const next={...item,url:url+'-next',title:'A guide to spiritual wisdom'};
 const reject={...item,url:url+'-offer',title:'Buy now: limited-time offer'};
 await captureShadowBatch(db,[next,reject],ctx,new Date(+now+2000));
 const pool=await loadEditorialPromotionPool(db,[source.key],new Date(+now+2000),1);
 assert.equal(pool.length,1);assert.equal(pool[0].url,next.url);
 console.log('PASS: NEWS5R_POOL_EXCLUDES_PUBLISHED_AND_REJECTED_BEFORE_LIMIT');
 await db.newsArticle.updateMany({where:{editorialRuleset:NEWS5R_RULESET,url},data:{status:'HIDDEN'}});
 assert.equal(await db.newsArticle.count({where:{url,status:'PUBLISHED'}}),0);
 console.log('PASS: NEWS5R_POSTGRES_POOL_SHADOW_PROMOTION_ROLLBACK');
}finally{
 await db.newsArticle.deleteMany({where:{url}});
 await db.newsCandidateEvidence.deleteMany({where:{url:{in:[url,url+'-next',url+'-offer']}}});
 await db.$disconnect();
}
