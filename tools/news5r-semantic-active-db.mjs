import assert from 'node:assert/strict';
import {PrismaClient} from '@prisma/client';
import {captureShadowBatch} from '../apps/api/src/news/shadow-store.ts';
import {acceptedSemanticSourceKeys,acceptedSourceKeys} from '../apps/api/src/news/selection.ts';
import {promoteEditorialPool,storedVerdictVisible,publicVerdictVisible} from '../apps/api/src/news/publication.ts';
import {chooseSemanticPublications,SEMANTIC_PENDING_LIMIT,semanticPublicationBudget,semanticPromotionPreview} from '../apps/api/src/news/semantic-publication.ts';
import {translationVerdictEligible} from '../apps/api/src/news-editorial.ts';
import {portalEligible,loadFreshVisibility} from '../apps/api/src/news-portal-policy.ts';
import {newsFunnelSnapshot} from '../apps/api/src/news/funnel.ts';
import {RULESET} from '../apps/api/src/news/semantic-taxonomy.mjs';
import {selectedNewsSources} from '../apps/api/src/news-sources.ts';
if(process.env.CI!=='true'||process.env.NEWS_INGESTION_ENABLED!=='0'||new URL(process.env.DATABASE_URL||'').pathname!=='/news4_acceptance')throw Error('disposable CI DB required');
const db=new PrismaClient(),now=new Date(),source=selectedNewsSources().rss.find(x=>x.key==='universe-today');
assert.ok(source);
const env={...process.env,NEWS5R_SELECTION_MODE:'active',NEWS5R_ACCEPTED_RULESET:RULESET,NEWS5R_V3_PARALLEL_ENABLED:'1',NEWS5R_V3_PUBLICATION_APPROVED:'1',NEWS5R_APPROVED_TEXT_KEYS:source.key,NEWS_TRANSLATION_PROVIDER:'azure',NEWS_TRANSLATION_CONTENT_SCOPE:'headlines',NEWS_TRANSLATION_HEADLINES_APPROVED:'1',NEWS_TRANSLATION_ENABLED:'1',NEWS_AZURE_MONTHLY_CHAR_LIMIT:'100000',NEWS_AZURE_PACING_ENABLED:'0',NEWS5R_V3_PAGE_SOURCE_KEYS:''};
const scanToken='news6-funnel-ci-'+now.getTime();
const period=now.toISOString().slice(0,7),base='https://www.universetoday.com/articles/news5r-active-ci-';
const item=(suffix,title,at=now)=>({url:base+suffix,title,source:source.name,language:'en',publishedAt:at,publishedAccuracy:'published',categories:[]});
const fresh=item('fresh','The JWST Spots Exomoons and Other Oddities in Orion',new Date(+now-3600000)),archive=item('archive','How to use a telescope for astronomy',new Date('2021-01-01T00:00:00Z')),ad=item('ad','Buy now: limited-time offer'),expired=item('expired','Daily Horoscope today',new Date(+now-10*86400000)),hidden=item('hidden','The JWST studies exoplanets',new Date(+now-3600000)),changed=item('changed','The JWST studies binary stars',new Date(+now-3600000));
const ctx={sourceKey:source.key,feedUrl:source.url,hint:source.hint,allowSnippet:false,isGdelt:false};
const saved=Object.fromEntries(Object.keys(env).filter(k=>k.startsWith('NEWS')).map(k=>[k,process.env[k]]));
const meter=await db.newsTranslationUsage.findUnique({where:{period}});
const policy=await db.newsDiscoveredSource.findUnique({where:{domain:'universetoday.com'}});
try{
 Object.assign(process.env,env);
 assert.equal(acceptedSourceKeys(env).size,0);assert.equal(acceptedSemanticSourceKeys(env).size,1);
 for(const key of ['NEWS5R_V3_PUBLICATION_APPROVED','NEWS5R_V3_PARALLEL_ENABLED'])assert.equal(acceptedSemanticSourceKeys({...env,[key]:'0'}).size,0,key);
 await captureShadowBatch(db,[fresh,archive,ad,expired,hidden,changed],ctx,now);
 // Existing hidden URL must never be restored or recategorized.
 const h=await db.newsCandidateEvidence.findFirstOrThrow({where:{url:hidden.url}});
 await db.newsArticle.create({data:{urlHash:h.urlHash,url:h.url,title:h.title,source:source.name,language:'en',topic:'astronomy',publishedAt:h.publishedAt,status:'HIDDEN'}});
 await captureShadowBatch(db,[{...changed,title:'Buy now: limited-time offer'}],ctx,now);
 await db.newsTranslationUsage.upsert({where:{period},create:{period,characters:100000},update:{characters:100000}});
 const exhausted=await semanticPromotionPreview(db,now,env);
 assert.equal(exhausted.distinctEligibleFresh,1,'exact replay counts only eligible unstored fresh');
 assert.equal(exhausted.selectableFreshThisCycle,0,'meter pressure must not masquerade as missing supply');
 assert.equal(await promoteEditorialPool(db,now,()=>4,env),0);
 await db.newsTranslationUsage.update({where:{period},data:{characters:0}});
 await db.newsDiscoveredSource.upsert({where:{domain:'universetoday.com'},create:{domain:'universetoday.com',status:'BLOCKED'},update:{status:'BLOCKED'}});
 assert.equal(await promoteEditorialPool(db,now,()=>4,env),0);
 await db.newsDiscoveredSource.update({where:{domain:'universetoday.com'},data:{status:'TRUSTED'}});
 assert.equal(await promoteEditorialPool(db,now,()=>4,{...env,NEWS5R_V3_PUBLICATION_APPROVED:'0'}),0);
 assert.equal(await promoteEditorialPool(db,now,()=>4,{...env,NEWS_TRANSLATION_HEADLINES_APPROVED:'0'}),0);
 const full={...env,NEWS_TRANSLATION_CONTENT_SCOPE:'full',NEWS_TRANSLATION_QUALITY_APPROVED:'1',NEWS_TRANSLATION_HEADLINES_APPROVED:'0'};
 assert.equal(await promoteEditorialPool(db,now,()=>4,{...full,NEWS_TRANSLATION_QUALITY_APPROVED:'0'}),0);
 assert.equal(await promoteEditorialPool(db,now,()=>4,full),2);
 const capacityAfter=await semanticPublicationBudget(db,now,env);
 assert.equal(capacityAfter.dayUsed,2);assert.equal(capacityAfter.olderDayUsed,1);assert.equal(capacityAfter.olderThreeHoursUsed,1);
 assert.equal(capacityAfter.olderCapacity,1);
 assert.equal(await promoteEditorialPool(db,now,()=>4,env),0);
 const stored=await db.newsArticle.findMany({where:{url:{startsWith:base}},orderBy:{publishedAt:'desc'}});
 assert.equal(stored.length,3);assert.equal(stored.filter(x=>x.editorialRuleset===RULESET).length,2);
 const row=stored.find(x=>x.url===fresh.url);assert.equal(row.publishedAt.toISOString(),fresh.publishedAt.toISOString());assert.equal(row.title,fresh.title);assert.equal(row.titleEn,fresh.title);assert.equal(row.titleUk,null);
 assert.equal(storedVerdictVisible(row,+now,env),true);
 assert.equal(translationVerdictEligible(row,+now,env),true);
 assert.equal(publicVerdictVisible(row,+now,env),false);
 const ready=await db.newsArticle.update({where:{id:row.id},data:{titleUk:'Телескоп Джеймса Вебба виявив екзосупутники в Оріоні'}});
 assert.equal(publicVerdictVisible(ready,+now,env),true);
 // Test on-demand historical SQL and current visibility with the actual fixture.
 // All rows are disposable. Two source keys for one URL must not multiply global totals.
 await db.newsCandidateEvidence.updateMany({where:{url:fresh.url},data:{firstSeenAt:new Date(+now-10*60000)}});
 const firstEvidence=await db.newsCandidateEvidence.findFirstOrThrow({where:{url:fresh.url}});
 await db.newsCandidateEvidence.create({data:{sourceKey:'scd-archive:'+source.key+':2',urlHash:firstEvidence.urlHash,url:firstEvidence.url,title:firstEvidence.title,
  topicHint:firstEvidence.topicHint,publishedAt:firstEvidence.publishedAt,publishedAccuracy:'published',lastSeenAt:now,firstSeenAt:new Date(+now-5*60000)}});
 await db.newsVisibilityObservation.createMany({data:['uk','en'].map(locale=>({articleId:ready.id,locale,topic:'astronomy',publisherDate:ready.publishedAt,firstObservedAt:now})),skipDuplicates:true});
 await db.newsSourceScan.createMany({data:[{sourceKey:source.key,scanToken,createdAt:new Date(+now-3600000),status:'ok',candidates:3,accepted:1,duplicates:1,rejected:1},
  {sourceKey:'scd-archive:'+source.key+':2',scanToken,createdAt:new Date(+now-10*86400000),status:'error',errors:1}]});
 const snapshot=await newsFunnelSnapshot(db,new Date(+now+5000),env);
 const day=snapshot.windows.find(w=>w.label==='24h'),week=snapshot.windows.find(w=>w.label==='7d'),month=snapshot.windows.find(w=>w.label==='28d');
 assert.ok(day&&week&&month&&!snapshot.truncated);
 assert.equal(snapshot.current.bilingual,(await loadFreshVisibility(db,new Date(+now+5000))).bilingual);
 const sourceDay=day.sources.find(s=>s.key===source.key),sourceWeek=week.sources.find(s=>s.key===source.key),sourceMonth=month.sources.find(s=>s.key===source.key);
 assert.ok(sourceDay&&sourceWeek&&sourceMonth);
 assert.ok(sourceDay.scans.successful>=1&&sourceMonth.scans.failed>=sourceWeek.scans.failed+1);
 assert.equal(sourceDay.observedBoth,1,'same URL from normal+archive key counts once');
 assert.ok(day.articles.observedBoth>=1&&day.articles.within30m>=1);
 assert.ok(day.topics.find(t=>t.topic==='astronomy').articles.observedBoth>=1);
 assert.equal(snapshot.promotion.distinctEligibleFresh,0,'already inserted articles never enter exact promotion preview');
 assert.ok(!JSON.stringify(snapshot).includes('scanToken'),'no private lease/scan token returned');

 assert.equal(publicVerdictVisible(ready,+now,{...env,NEWS_TRANSLATION_ENABLED:'0'}),true,'pausing translation cannot hide already localized articles');
 assert.equal(publicVerdictVisible(ready,+now+8*86400000,env),false);
 const rollback={...env,NEWS5R_SELECTION_MODE:'shadow',NEWS5R_V3_PUBLICATION_APPROVED:'0'};
 assert.equal(publicVerdictVisible(ready,+now,rollback),false);assert.equal(translationVerdictEligible(ready,+now,rollback),false);
 assert.equal(publicVerdictVisible({...ready,editorialRuleset:null},+now,rollback),true);
 assert.equal((await db.newsTranslationUsage.findUnique({where:{period}})).characters,0,'promotion must not reserve or call translator');
 assert.equal(stored.find(x=>x.url===hidden.url).status,'HIDDEN');
 assert.equal(stored.find(x=>x.url===archive.url).publishedAt.toISOString(),archive.publishedAt.toISOString());
 // Pending queue backpressure, including older evergreen items.
 await captureShadowBatch(db,[item('debt-candidate','New astronomy observations from the JWST')],ctx,now);
 for(let i=0;i<SEMANTIC_PENDING_LIMIT;i++)await db.newsArticle.create({data:{urlHash:'semantic-ci-debt-'+i,url:base+'debt-'+i,title:'Astronomy guide for observing stars',source:source.name,language:'en',topic:'astronomy',publishedAt:new Date('2020-01-01T00:00:00Z'),discoveredAt:new Date(+now-8*86400000),editorialRuleset:RULESET,editorialSourceKey:source.key,editorialKind:'evergreen'}});
 assert.equal(await promoteEditorialPool(db,now,()=>4,env),0);
 const debtBudget=await semanticPublicationBudget(db,now,env);
 assert.equal(debtBudget.capacity,0);assert.equal(debtBudget.reason,'pending_cap');
 console.log('PASS: V3_ACTIVE_INSERT_DUPLICATE_BLOCK_DATE_BUDGET_BILINGUAL_ROLLBACK_QUEUE_CAP_NEWS6_ROLLING');
 }finally{
 const fixtureArticles=await db.newsArticle.findMany({where:{url:{startsWith:base}},select:{id:true}});
 await db.newsVisibilityObservation.deleteMany({where:{articleId:{in:fixtureArticles.map(r=>r.id)}}});
 await db.newsSourceScan.deleteMany({where:{scanToken}});
 await db.newsArticle.deleteMany({where:{url:{startsWith:base}}});
 await db.newsCandidateEvidence.deleteMany({where:{url:{startsWith:base}}});
 if(meter)await db.newsTranslationUsage.update({where:{period},data:{characters:meter.characters}});else await db.newsTranslationUsage.deleteMany({where:{period}});
 if(policy)await db.newsDiscoveredSource.update({where:{domain:'universetoday.com'},data:{status:policy.status}});else await db.newsDiscoveredSource.deleteMany({where:{domain:'universetoday.com'}});
 for(const [k,v] of Object.entries(saved))if(v===undefined)delete process.env[k];else process.env[k]=v;
 await db.$disconnect();
}
