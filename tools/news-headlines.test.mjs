import test from 'node:test';
import assert from 'node:assert/strict';
import {newsTranslationScope,newsScopeApproved,translateNewsText} from '../apps/api/src/news-translation.ts';
import {enrichPendingNews} from '../apps/api/src/news-editorial.ts';
// Fixtures use a fixed UTC date; successful translations must not depend on
// the real month boundary or inherited deployment settings.
test.beforeEach(t=>{t.mock.timers.enable({apis:['Date'],now:new Date('2026-12-15T12:00:00Z')});});

function envSet(next,fn){
 const prev=Object.fromEntries(Object.keys(next).map(k=>[k,process.env[k]]));
 Object.entries(next).forEach(([k,v])=>v===null?delete process.env[k]:process.env[k]=String(v));
 return Promise.resolve().then(fn).finally(()=>{
  Object.entries(prev).forEach(([k,v])=>v===undefined?delete process.env[k]:process.env[k]=v);
 });
}
test('headlines are the safe default; general summary signoff cannot authorize headlines',()=>{
 assert.equal(newsTranslationScope({}), 'headlines');
 assert.equal(newsTranslationScope({NEWS_TRANSLATION_CONTENT_SCOPE:'full'}),'full');
 assert.throws(()=>newsTranslationScope({NEWS_TRANSLATION_CONTENT_SCOPE:'all'}),/CONTENT_SCOPE/);
 assert.equal(newsScopeApproved({NEWS_TRANSLATION_QUALITY_APPROVED:'1'}),false);
 assert.equal(newsScopeApproved({NEWS_TRANSLATION_HEADLINES_APPROVED:'1'}),true);
 assert.equal(newsScopeApproved({NEWS_TRANSLATION_CONTENT_SCOPE:'full',NEWS_TRANSLATION_HEADLINES_APPROVED:'1'}),false);
});

test('source-grounded terminology repairs fix reported Azure failures without changing brands',async()=>{
 const env={NEWS_TRANSLATION_PROVIDER:'azure',AZURE_TRANSLATOR_KEY:'fake-ci-key',
  AZURE_TRANSLATOR_REGION:'eastus'};
 const examples=[
  ['Three Tarot spreads for daily reflection','Три розвороти Таро для щоденних роздумів',/Три розклади Таро/],
  ['Mercury entered Scorpio in 2026','Mercury увійшов у Скорпіон у 2026 році',/Меркурій увійшов/],
  ['A yoga instructor explains gentle morning breathing exercises','Інструктор йога пояснює ніжні ранкові дихальні вправи',/Інструктор із йоги пояснює м’які/]
 ];
 for(const [source,rough,expected] of examples){
  const fake=async()=>new Response(JSON.stringify([{translations:[{to:'uk',text:rough}]}]),{status:200});
  const translated=await translateNewsText(source,fake,env);
  assert.match(translated,expected);
 }
 const brand=await translateNewsText('Mercury Records announces a new album',
  async()=>new Response(JSON.stringify([{translations:[{to:'uk',text:'Mercury Records оголошує новий альбом'}]}])),env);
 assert.match(brand,/^Mercury Records/);
});

test('explicit headline approval publishes only title, charges title characters, never touches teaser',async()=>{
 await envSet({
  NEWS_TRANSLATION_ENABLED:'1',NEWS_TRANSLATION_CONTENT_SCOPE:'headlines',
  NEWS_TRANSLATION_HEADLINES_APPROVED:'1',NEWS_TRANSLATION_QUALITY_APPROVED:'0',
  NEWS_TRANSLATION_PROVIDER:'azure',AZURE_TRANSLATOR_KEY:'fake-ci-key',
  AZURE_TRANSLATOR_REGION:'eastus',NEWS_AZURE_MONTHLY_CHAR_LIMIT:'1000',NEWS_AZURE_PACING_ENABLED:'1',NEWS_TRANSLATION_TOPIC_BALANCE:'0'
 },async()=>{
  const title='Mercury entered Scorpio in 2026';
  const row={id:'a',title,titleUk:null,summaryUk:null,
   feedDescription:'The original source explains the astrological transit and its position in zodiac signs.',
   summary:null,summaryKind:'needs_editorial',editorialAttempts:0,language:'en'};
  let totalCalls=0;const writes=[],meter={characters:0};
  const db={
   newsArticle:{findMany:async x=>{assert.equal(x.where.status,'PUBLISHED');return [row]},
    updateMany:async x=>{writes.push(x);return {count:1}}},
   newsTranslationUsage:{
    upsert:async()=>({}),
    updateMany:async x=>{meter.characters+=x.data.characters.increment;return {count:1}}
   }
  };
  const fake=async (url,opt)=>{
   totalCalls++;
   assert.match(url,/cognitive\.microsofttranslator\.com/);
   assert.equal(JSON.parse(opt.body)[0].text,title);
   return new Response(JSON.stringify([{translations:[{to:'uk',text:'Mercury увійшов у Скорпіон у 2026 році'}]}]),{status:200});
  };
  const out=await enrichPendingNews(db,fake);
  assert.equal(out.scope,'headlines');
  assert.equal(out.processed,1);
  assert.equal(totalCalls,1);
  assert.equal(meter.characters,title.length);
  assert.equal(writes.length,1);
  assert.equal(writes[0].data.titleUk,'Меркурій увійшов у Скорпіон у 2026 році');
  assert.equal(writes[0].data.tags.push,'scd:headline-nmt-v1:2026-12-15T12:00:00.000Z');
  assert.equal(writes[0].data.summaryUk,undefined);
  assert.equal(writes[0].data.summaryKind,undefined);
 });
});
test('headline approval disabled means zero network, zero DB and zero budget',async()=>{
 await envSet({
  NEWS_TRANSLATION_ENABLED:'1',NEWS_TRANSLATION_CONTENT_SCOPE:'headlines',
  NEWS_TRANSLATION_HEADLINES_APPROVED:'0',NEWS_TRANSLATION_QUALITY_APPROVED:'1'
 },async()=>{
  const no=async()=>{throw Error('Forbidden operation');};
  const result=await enrichPendingNews({newsArticle:{findMany:no},newsTranslationUsage:{upsert:no}},no);
  assert.equal(result.reason,'translation_quality_not_approved');
  assert.equal(result.scope,'headlines');
 });
});

test('Panchanga title repairs tithi and nakshatra from matched English context',async()=>{
 const env={NEWS_TRANSLATION_PROVIDER:'azure',AZURE_TRANSLATOR_KEY:'fake-ci-key',AZURE_TRANSLATOR_REGION:'eastus'};
 const result=await translateNewsText('What is Panchanga? Tithi and Nakshatra explained',
  async()=>new Response(JSON.stringify([{translations:[{
   to:'uk',text:'Що таке Панчанга? Пояснення Тіті та накшатра'
  }]}]),{status:200}),env);
 assert.match(result,/тітхі та накшатри/);
 assert.doesNotMatch(result,/Тіті|накшатра$/);
});
test('limited news readiness still keeps missing factual teasers visible as editorial debt',async()=>{
 const {readFileSync}=await import('node:fs');
 const source=readFileSync(new URL('../tools/news-release-gate.mjs',import.meta.url),'utf8');
 assert.match(source,/HEADLINES_READY_WITH_EDITORIAL_DEBT/);
 assert.match(source,/unlocalizedTeasersDeferred/);
 assert.match(source,/counts\.translation_pending&&!headlinesOnly/);
 assert.match(source,/Explicit headline-only gate requires approved headlines scope/);
});


test('NEWS5 failed Ukrainian translation does not discard independent English localization',async()=>{
 const {generateNewsMicrocopy,headlineFailureClass}=await import('../apps/api/src/news-editorial.ts');
 await envSet({NEWS_TRANSLATION_ENABLED:'1',NEWS_TRANSLATION_PROVIDER:'azure',AZURE_TRANSLATOR_KEY:'fake-ci-key',AZURE_TRANSLATOR_REGION:'eastus'},async()=>{
  const calls=[],failures=[];
  const row={id:'mixed',title:'Pratique du yoga pour débutants',titleUk:null,titleEn:null,summaryUk:null,summaryEn:null,feedDescription:null,summary:null,summaryKind:'no_context',language:'fr'};
  const fake=async url=>{
   const target=new URL(url).searchParams.get('to');calls.push(target);
   if(target==='uk')return new Response('',{status:503});
   return new Response(JSON.stringify([{translations:[{to:'en',text:'Yoga practice for beginners'}]}]),{status:200});
  };
  const out=await generateNewsMicrocopy([row],fake,'headlines',(locale,kind)=>failures.push([locale,kind]));
  assert.deepEqual(calls,['uk','en']);assert.deepEqual(failures,[['uk','http_503']]);assert.equal(out[0].titleEn,'Yoga practice for beginners');assert.equal(out[0].titleUk,'');
  assert.equal(headlineFailureClass(Error('Incomplete uk localization of mixed-language headline')),'incomplete_localization');
  assert.equal(headlineFailureClass(Error('secret response body should never be exposed')),'provider_or_validation_error');
 });
});
