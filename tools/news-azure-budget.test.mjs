import test from 'node:test';
import assert from 'node:assert/strict';
import {azureNewsMonthlyCharLimit,utcTranslationPeriod,reserveAzureNewsCharacters,NewsTranslationBudgetExceeded,NewsTranslationPaceExceeded,utcNewsAccruedCharCeiling}
 from '../apps/api/src/news-translation-budget.ts';
import {enrichPendingNews} from '../apps/api/src/news-editorial.ts';

function mockMeter(){
 const rows=new Map();
 return {rows,newsTranslationUsage:{
  upsert:async ({where,create})=>{
   if(!rows.has(where.period))rows.set(where.period,{...create});
   return rows.get(where.period);
  },
  updateMany:async ({where,data})=>{
   const row=rows.get(where.period);
   if(!row||row.characters>where.characters.lte)return {count:0};
   row.characters+=data.characters.increment;
   return {count:1};
  }
 }};
}

test('F0-safe default, strict operator range and UTC month rollover',()=>{
 assert.equal(azureNewsMonthlyCharLimit({}),100000);
 assert.equal(azureNewsMonthlyCharLimit({NEWS_AZURE_MONTHLY_CHAR_LIMIT:'150000'}),150000);
 assert.throws(()=>azureNewsMonthlyCharLimit({NEWS_AZURE_MONTHLY_CHAR_LIMIT:'2000000'}),/between/);
 assert.throws(()=>azureNewsMonthlyCharLimit({NEWS_AZURE_MONTHLY_CHAR_LIMIT:'abc'}),/integer/);
 assert.equal(utcTranslationPeriod(new Date('2026-10-31T23:59:59Z')),'2026-10');
 assert.equal(utcTranslationPeriod(new Date('2026-11-01T00:00:00Z')),'2026-11');
});

test('Azure usage reservation persists and atomically blocks before threshold',async()=>{
 const db=mockMeter(),now=new Date('2026-10-30T10:10:00Z');
 const env={NEWS_AZURE_MONTHLY_CHAR_LIMIT:'10',NEWS_AZURE_PACING_ENABLED:'0'};
 await reserveAzureNewsCharacters(db,6,now,env);
 await reserveAzureNewsCharacters(db,4,now,env);
 assert.equal(db.rows.get('2026-10').characters,10);
 await assert.rejects(()=>reserveAzureNewsCharacters(db,1,now,env),NewsTranslationBudgetExceeded);
 await reserveAzureNewsCharacters(db,8,new Date('2026-11-01T00:00:00Z'),env);
 assert.equal(db.rows.get('2026-11').characters,8);
});

test('Azure budget blocks news ingest before API traffic and article mutations',async()=>{
 const keys=['NEWS_TRANSLATION_ENABLED','NEWS_TRANSLATION_PROVIDER','NEWS_TRANSLATION_QUALITY_APPROVED',
  'AZURE_TRANSLATOR_KEY','AZURE_TRANSLATOR_REGION','NEWS_AZURE_MONTHLY_CHAR_LIMIT','NEWS_TRANSLATION_CONTENT_SCOPE'];
 const previous=keys.map(k=>process.env[k]);
 const entries=[{id:'one',title:'Mercury enters Scorpio in 2026',
  titleUk:null,summaryUk:null,feedDescription:null,summary:null,
  summaryKind:'no_context',editorialAttempts:0,language:'en'}];
 let network=0,writes=0;
 const db={
  ...mockMeter(),
  newsArticle:{
   findMany:async()=>entries,
   updateMany:async()=>{writes++;return {count:1}}
  }
 };
 try{
  Object.assign(process.env,{
   NEWS_TRANSLATION_ENABLED:'1',NEWS_TRANSLATION_PROVIDER:'azure',
   NEWS_TRANSLATION_QUALITY_APPROVED:'1',NEWS_TRANSLATION_CONTENT_SCOPE:'full',
   AZURE_TRANSLATOR_KEY:'fake-test-key',AZURE_TRANSLATOR_REGION:'westeurope',
   NEWS_AZURE_MONTHLY_CHAR_LIMIT:'2'
  });
  const out=await enrichPendingNews(db,async()=>{network++;throw Error('should not reach provider')});
  assert.equal(out.reason,'azure_monthly_budget_exhausted');
  assert.equal(network,0);
  assert.equal(writes,0);
 }finally{
  keys.forEach((k,i)=>previous[i]===undefined?delete process.env[k]:process.env[k]=previous[i]);
 }
});

test('Without human quality sign-off no Azure reservation is created',async()=>{
 const keys=['NEWS_TRANSLATION_ENABLED','NEWS_TRANSLATION_PROVIDER','NEWS_TRANSLATION_QUALITY_APPROVED'];
 const previous=keys.map(k=>process.env[k]),db=mockMeter();
 try{
  Object.assign(process.env,{NEWS_TRANSLATION_ENABLED:'1',NEWS_TRANSLATION_PROVIDER:'azure',
   NEWS_TRANSLATION_QUALITY_APPROVED:'0'});
  const out=await enrichPendingNews(db,async()=>{throw Error('network request not allowed')});
  assert.equal(out.reason,'translation_quality_not_approved');
  assert.equal(db.rows.size,0);
 }finally{keys.forEach((k,i)=>previous[i]===undefined?delete process.env[k]:process.env[k]=previous[i]);}
});

test('Approved Azure batch reserves the actual headline length, then stores its Ukrainian translation',async(t)=>{
 // Reproduce the 2026-12-01 Oracle release failure; never depend on the wall clock.
 t.mock.timers.enable({apis:['Date'],now:new Date('2026-12-01T10:10:00Z')});
 const keys=['NEWS_TRANSLATION_ENABLED','NEWS_TRANSLATION_PROVIDER','NEWS_TRANSLATION_QUALITY_APPROVED',
  'AZURE_TRANSLATOR_KEY','AZURE_TRANSLATOR_REGION','NEWS_AZURE_MONTHLY_CHAR_LIMIT','NEWS_TRANSLATION_CONTENT_SCOPE','NEWS_AZURE_PACING_ENABLED','NEWS_TRANSLATION_TOPIC_BALANCE'];
 const previous=keys.map(k=>process.env[k]);
 const headline='Mercury enters Scorpio in 2026';
 const row={id:'azure-one',title:headline,titleUk:null,summaryUk:null,
  feedDescription:null,summary:null,summaryKind:'no_context',editorialAttempts:0,language:'en'};
 const meter=mockMeter(),writes=[];
 const db={...meter,newsArticle:{
  findMany:async query=>{
   assert.deepEqual(query.orderBy,[{discoveredAt:'desc'},{id:'desc'}]);
   return [row];
  },
  updateMany:async args=>{writes.push(args);return {count:1}}
 }};
 let calls=0;
 const fetcher=async (url,options)=>{
  calls++;
  assert.equal(url,'https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&to=uk');
  assert.equal(options.headers['Ocp-Apim-Subscription-Key'],'fake-test-key');
  assert.equal(JSON.parse(options.body)[0].text,headline);
  return new Response(JSON.stringify([{translations:[{to:'uk',text:'Меркурій увійшов у Скорпіон у 2026 році'}]}]),{status:200});
 };
 try{
  Object.assign(process.env,{NEWS_TRANSLATION_ENABLED:'1',NEWS_TRANSLATION_PROVIDER:'azure',
   NEWS_TRANSLATION_QUALITY_APPROVED:'1',NEWS_TRANSLATION_CONTENT_SCOPE:'full',AZURE_TRANSLATOR_KEY:'fake-test-key',
   AZURE_TRANSLATOR_REGION:'westeurope',NEWS_AZURE_MONTHLY_CHAR_LIMIT:'1000',NEWS_AZURE_PACING_ENABLED:'1',NEWS_TRANSLATION_TOPIC_BALANCE:'0'});
  assert.ok(utcNewsAccruedCharCeiling(new Date(),1000)<headline.length);
  const deferred=await enrichPendingNews(db,fetcher);
  assert.equal(deferred.processed,0);
  assert.equal(deferred.reason,'azure_budget_paced_until_later_utc');
  assert.equal(calls,0);assert.equal(writes.length,0);
  assert.equal(meter.rows.size,0);
  // Advance the test clock only. Production pacing remains enabled.
  t.mock.timers.setTime(Date.parse('2026-12-02T10:10:00Z'));
  const out=await enrichPendingNews(db,fetcher);
  assert.equal(out.processed,1);
  assert.equal(out.engine,'azure_nmt_only');
  assert.equal(calls,1);
  assert.equal(writes.length,1);
  assert.match(writes[0].data.titleUk,/Скорпіон/);
  assert.equal(meter.rows.get(utcTranslationPeriod()).characters,headline.length);
 }finally{
  keys.forEach((k,i)=>previous[i]===undefined?delete process.env[k]:process.env[k]=previous[i]);
 }
});

test('UTC pacing never borrows next-day capacity and accumulates unused allowance',async()=>{
 const env={NEWS_AZURE_MONTHLY_CHAR_LIMIT:'3100'};
 const db=mockMeter();
 const start=new Date('2026-12-01T00:00:00.000Z');
 const noon=new Date('2026-12-01T12:00:00.000Z');
 assert.equal(utcNewsAccruedCharCeiling(start,3100),0);
 assert.equal(utcNewsAccruedCharCeiling(noon,3100),50);
 await assert.rejects(()=>reserveAzureNewsCharacters(db,1,start,env),NewsTranslationPaceExceeded);
 await reserveAzureNewsCharacters(db,30,noon,env);
 await reserveAzureNewsCharacters(db,20,noon,env);
 assert.equal(db.rows.get('2026-12').characters,50);
 await assert.rejects(()=>reserveAzureNewsCharacters(db,1,noon,env),NewsTranslationPaceExceeded);
 await reserveAzureNewsCharacters(db,150,new Date('2026-12-03T00:00:00.000Z'),env);
 assert.equal(db.rows.get('2026-12').characters,200);
 assert.equal(utcNewsAccruedCharCeiling(new Date('2026-12-31T23:59:59.999Z'),3100),3099);
 assert.equal(utcNewsAccruedCharCeiling(new Date('2027-01-01T00:00:00.000Z'),3100),0);
});

test('UTC pacing handles calendar length and operator opt-out while hard monthly cap stays',async()=>{
 assert.equal(utcNewsAccruedCharCeiling(new Date('2028-02-15T12:00:00Z'),2900),1450);
 assert.equal(utcNewsAccruedCharCeiling(new Date('2027-02-15T00:00:00Z'),2800),1400);
 assert.throws(()=>utcNewsAccruedCharCeiling(new Date('invalid'),1000),/Invalid UTC/);
 const db=mockMeter(),now=new Date('2026-12-01T00:00:00Z');
 const env={NEWS_AZURE_MONTHLY_CHAR_LIMIT:'10',NEWS_AZURE_PACING_ENABLED:'0'};
 await reserveAzureNewsCharacters(db,10,now,env);
 await assert.rejects(()=>reserveAzureNewsCharacters(db,1,now,env),NewsTranslationBudgetExceeded);
});

test('Pacing rejects a whole translation batch before any network or article writes',async(t)=>{
 t.mock.timers.enable({apis:['Date'],now:new Date('2026-12-01T10:10:00Z')});
 const keys=['NEWS_TRANSLATION_ENABLED','NEWS_TRANSLATION_PROVIDER','NEWS_TRANSLATION_HEADLINES_APPROVED',
  'AZURE_TRANSLATOR_KEY','AZURE_TRANSLATOR_REGION','NEWS_AZURE_MONTHLY_CHAR_LIMIT','NEWS_TRANSLATION_CONTENT_SCOPE','NEWS_AZURE_PACING_ENABLED'];
 const previous=keys.map(k=>process.env[k]);
 const meter=mockMeter();
 const period=utcTranslationPeriod(),filled=utcNewsAccruedCharCeiling(new Date(),10000);
 meter.rows.set(period,{period,characters:filled});
 const db={...meter,newsArticle:{
  findMany:async()=>[{id:'new',title:'A verified new astronomy headline',titleUk:null,titleEn:null,
   summaryUk:null,summaryEn:null,feedDescription:null,summary:null,summaryKind:'no_context',
   editorialAttempts:0,language:'en'}],
  updateMany:async()=>{throw Error('unexpected write');}
 }};
 let calls=0;
 try{
  Object.assign(process.env,{
   NEWS_TRANSLATION_ENABLED:'1',NEWS_TRANSLATION_PROVIDER:'azure',
   NEWS_TRANSLATION_HEADLINES_APPROVED:'1',NEWS_TRANSLATION_CONTENT_SCOPE:'headlines',
   AZURE_TRANSLATOR_KEY:'test-key',AZURE_TRANSLATOR_REGION:'eastus',
   NEWS_AZURE_MONTHLY_CHAR_LIMIT:'10000',NEWS_AZURE_PACING_ENABLED:'1'
  });
  // The accrued allowance is already reserved, so the entire batch is deferred.
  const result=await enrichPendingNews(db,async()=>{calls++;throw Error('unexpected request');});
  assert.equal(result.reason,'azure_budget_paced_until_later_utc');
  assert.equal(calls,0);
  assert.equal(db.rows.get(period).characters,filled);
 }finally{
  keys.forEach((k,i)=>previous[i]===undefined?delete process.env[k]:process.env[k]=previous[i]);
 }
});


test('Balanced Azure queue rotates eight topics, uses older eligible rows, fills spare slots and never duplicates',async()=>{
 const {balancedNewsQueue}=await import('../apps/api/src/news-editorial.ts');
 const {TOPICS}=await import('../apps/api/src/news-domain.ts');
 const start=new Date('2026-12-01T00:00:00Z');
 const calls=[];
 const page=async(topic,cursor)=>{
  calls.push({topic,cursor});
  if(topic==='tarot'&&!cursor)return Array.from({length:200},(_,i)=>({id:'done'+i,topic,ready:true}));
  if(topic==='tarot')return [{id:'older-tarot',topic,ready:false}];
  return Array.from({length:12},(_,i)=>({id:topic+i,topic,ready:false}));
 };
 const eligible=x=>!x.ready;
 const rows=await balancedNewsQueue(12,start,page,eligible);
 assert.equal(rows.length,12);
 assert.equal(new Set(rows.map(x=>x.id)).size,12);
 assert.deepEqual(new Set(rows.slice(0,8).map(x=>x.topic)),new Set(TOPICS));
 assert.ok(rows.some(x=>x.id==='older-tarot'));
 assert.ok(calls.some(c=>c.topic==='tarot'&&c.cursor==='done199'));
 const first=await balancedNewsQueue(1,start,page,eligible);
 const next=await balancedNewsQueue(1,new Date(start.getTime()+300000),page,eligible);
 assert.notEqual(first[0].topic,next[0].topic);
 const sparse=await balancedNewsQueue(12,start,async(topic)=>topic==='yoga'?
  [{id:'y1',topic},{id:'y2',topic}]:[],()=>true);
 assert.deepEqual(sparse.map(x=>x.id),['y1','y2']);
});

test('Balanced Azure rollout falls back to a smaller batch without spending over accrued quota',async(t)=>{
 t.mock.timers.enable({apis:['Date'],now:new Date('2026-12-01T12:00:00Z')});
 const {TOPICS}=await import('../apps/api/src/news-domain.ts');
 const keys=['NEWS_TRANSLATION_ENABLED','NEWS_TRANSLATION_PROVIDER','NEWS_TRANSLATION_HEADLINES_APPROVED',
 'NEWS_TRANSLATION_CONTENT_SCOPE','NEWS_TRANSLATION_TOPIC_BALANCE','NEWS_AZURE_PACING_ENABLED',
 'NEWS_AZURE_MONTHLY_CHAR_LIMIT','NEWS_TRANSLATION_BATCH_LIMIT','AZURE_TRANSLATOR_KEY','AZURE_TRANSLATOR_REGION'];
 const prior=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 const title='A new astrology headline';
 // Cover both the hard monthly limit and the accrued first-day allowance.
 for(const paced of ['0','1']){
 const meter=mockMeter(),writes=[];
 const db={...meter,newsArticle:{
  findMany:async({where})=>[{id:where.topic,topic:where.topic,publishedAt:new Date(),title,titleUk:null,titleEn:null,
   summaryUk:null,summaryEn:null,feedDescription:null,summary:null,summaryKind:'no_context',editorialAttempts:0,language:'en'}],
  updateMany:async x=>{writes.push(x);return {count:1}}
 }};
 try{
  Object.assign(process.env,{NEWS_TRANSLATION_ENABLED:'1',NEWS_TRANSLATION_PROVIDER:'azure',
   NEWS_TRANSLATION_HEADLINES_APPROVED:'1',NEWS_TRANSLATION_CONTENT_SCOPE:'headlines',
   NEWS_TRANSLATION_TOPIC_BALANCE:'1',NEWS_AZURE_PACING_ENABLED:paced,
   NEWS_AZURE_MONTHLY_CHAR_LIMIT:String(title.length*2*(paced==='1'?62:1)),NEWS_TRANSLATION_BATCH_LIMIT:'8',
   AZURE_TRANSLATOR_KEY:'fixture',AZURE_TRANSLATOR_REGION:'eastus'});
  let calls=0;
  const out=await enrichPendingNews(db,async()=>{
   calls++;return new Response(JSON.stringify([{translations:[{to:'uk',text:'Новий астрологічний заголовок'}]}]),{status:200});
  });
  assert.equal(out.processed,2);assert.equal(calls,2);assert.equal(writes.length,2);
  assert.ok(writes.every(w=>TOPICS.includes(w.where.id)));
  assert.equal(meter.rows.get(utcTranslationPeriod()).characters,title.length*2);
 }finally{for(const k of keys)if(prior[k]===undefined)delete process.env[k];else process.env[k]=prior[k];}
 }
});
