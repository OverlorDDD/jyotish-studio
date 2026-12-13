import test from 'node:test';
import assert from 'node:assert/strict';
import {headlineScriptSegments,headlineEditorialWarnings,hasDevanagari,isLocalizedNewsTitle,publicTitleForLocale} from '../apps/api/src/news-localization.ts';
import {translateLocalizedHeadline} from '../apps/api/src/news-translation.ts';
import {enrichPendingNews} from '../apps/api/src/news-editorial.ts';
// Fixtures use a fixed UTC date; successful translations must not depend on
// the real month boundary or inherited deployment settings.
test.beforeEach(t=>{t.mock.timers.enable({apis:['Date'],now:new Date('2026-12-15T12:00:00Z')});});
const source='Kal Ka Rashifal 26 अक्टूबर: कल इन 5 राशियों के दिन रहेंगे रोमांचक';

test('mixed English/Hindi headline is never considered localized in either feed',()=>{
 assert.equal(hasDevanagari(source),true);
 const segments=headlineScriptSegments(source);
 assert.ok(segments.length>=2);
 assert.equal(segments.join(' ').includes('अक्टूबर'),true);
 assert.equal(isLocalizedNewsTitle('Астрологія Шарад Пурніма: कल इन 5 राशियों','uk'),false);
 assert.equal(isLocalizedNewsTitle('Kal Ka Rashifal 26 жовтня 2026 року','uk'),false);
 assert.equal(publicTitleForLocale({title:source,titleUk:source},'en'),null);
 assert.equal(publicTitleForLocale({title:source,titleUk:source},'uk'),null);
 assert.equal(publicTitleForLocale({title:'Yoga breathing for beginners'},'en'),'Yoga breathing for beginners');
});
test('Azure automatically identifies mixed script portions for both target languages',async()=>{
 const env={NEWS_TRANSLATION_PROVIDER:'azure',AZURE_TRANSLATOR_KEY:'not-real',AZURE_TRANSLATOR_REGION:'eastus'};
 const calls=[];
 const fake=async (url,options)=>{
  const target=new URL(url).searchParams.get('to');
  const params=new URL(url).searchParams;
  assert.ok([null,'en','hi'].includes(params.get('from')));
  if(hasDevanagari(JSON.parse(options.body)[0].text))assert.equal(params.get('from'),'hi');
  const body=JSON.parse(options.body)[0].text;
  calls.push({target,body});
  const isHindi=hasDevanagari(body);
  const text=target==='uk'?(isHindi?'жовтня: п’ять знаків матимуть захопливий день':'Гороскоп на завтра, 26'):
   (isHindi?'October: five zodiac signs will have an exciting day':'Tomorrow horoscope for 26');
  return new Response(JSON.stringify([{detectedLanguage:{language:isHindi?'hi':'en',score:0.9},
   translations:[{to:target,text}]}]),{status:200});
 };
 const original='Kal Ka Rashifal 26 अक्टूबर: कल इन 5 राशियों के दिन रहेंगे रोमांचक';
 // This sample has both numeric 26 and 5; retain all numeric facts in each target.
 const localized=async(target)=>{
  let n=0;
  const preserving=async (url,options)=>{
   const lang=new URL(url).searchParams.get('to');
   const input=JSON.parse(options.body)[0].text;
   const hindi=hasDevanagari(input);
   const output=lang==='uk'?hindi?'жовтня: 5 знаків матимуть захопливий день':'Гороскоп на завтра 26':
    hindi?'October: 5 signs will have an exciting day':'Tomorrow horoscope 26';
   n++;
   return new Response(JSON.stringify([{translations:[{to:lang,text:output}]}]),{status:200});
  };
  const title=await translateLocalizedHeadline(original,target,preserving,env);
  assert.equal(hasDevanagari(title),false);
  assert.match(title,target==='uk'?/знаків/:/signs/);
  assert.match(title,/26/);assert.match(title,/5/);
  assert.ok(n>=2);
 };
 await localized('uk');
 await localized('en');
});
test('publication guard rejects partial Devanagari even when Azure says successful',async()=>{
 const env={NEWS_TRANSLATION_PROVIDER:'azure',AZURE_TRANSLATOR_KEY:'not-real',AZURE_TRANSLATOR_REGION:'eastus'};
 await assert.rejects(
  ()=>translateLocalizedHeadline('कल राशिफल','en',
   async()=>new Response(JSON.stringify([{translations:[{to:'en',text:'Horoscope कल'}]}])),env),
  /Untranslated (?:script|Devanagari)/);
});
test('mixed-language old title is reprocessed and does not overwrite existing source',async()=>{
 const keys=['NEWS_TRANSLATION_ENABLED','NEWS_TRANSLATION_CONTENT_SCOPE','NEWS_TRANSLATION_HEADLINES_APPROVED',
 'NEWS_TRANSLATION_PROVIDER','AZURE_TRANSLATOR_KEY','AZURE_TRANSLATOR_REGION','NEWS_AZURE_MONTHLY_CHAR_LIMIT','NEWS_AZURE_PACING_ENABLED','NEWS_TRANSLATION_TOPIC_BALANCE'];
 const prev=keys.map(k=>process.env[k]);
 const record={id:'hindi-1',title:'कल राशिफल',titleUk:'Гороскоп कल',
  titleEn:null,language:'hi',feedDescription:null,summary:null,summaryUk:null,
  summaryKind:'no_context',editorialAttempts:1};
 const updates=[];
 const db={newsArticle:{findMany:async()=>[record],updateMany:async x=>{updates.push(x);return {count:1}}},
  newsTranslationUsage:{upsert:async()=>({}),updateMany:async()=>({count:1})}};
 try{
  Object.assign(process.env,{NEWS_TRANSLATION_ENABLED:'1',NEWS_TRANSLATION_CONTENT_SCOPE:'headlines',
   NEWS_TRANSLATION_HEADLINES_APPROVED:'1',NEWS_TRANSLATION_PROVIDER:'azure',
   AZURE_TRANSLATOR_KEY:'not-real',AZURE_TRANSLATOR_REGION:'eastus',NEWS_AZURE_MONTHLY_CHAR_LIMIT:'100000',NEWS_AZURE_PACING_ENABLED:'1',NEWS_TRANSLATION_TOPIC_BALANCE:'0'});
  const fake=async (url,opts)=>{
   const lang=new URL(url).searchParams.get('to');
   return new Response(JSON.stringify([{translations:[{to:lang,
    text:lang==='uk'?'Гороскоп на завтра':'Tomorrow horoscope'}]}]),{status:200});
  };
  const out=await enrichPendingNews(db,fake);
  assert.equal(out.processed,1);
  assert.equal(updates.length,1);
  assert.equal(updates[0].data.titleUk,'Гороскоп на завтра');
  assert.equal(updates[0].data.titleEn,'Tomorrow horoscope');
  assert.equal(updates[0].data.summaryUk,undefined);
  assert.equal(updates[0].data.title,undefined);
 }finally{keys.forEach((k,i)=>prev[i]===undefined?delete process.env[k]:process.env[k]=prev[i]);}
});


test('wrong month case corrected from verifiable date, unverified literal lunar phrases still fail closed',async()=>{
 const badUk='Гороскоп завтрашнього дня 26 Жовтень: захопливий день для 5 знаків';
 const badMoonUk='Астрологія Шарад Пурніма: повний плід місяця';
 const badMoonEn='Astrology Sharad Purnima: the full fruit of the moon';
 assert.ok(headlineEditorialWarnings(badUk,'uk').length);
 assert.ok(headlineEditorialWarnings(badMoonUk,'uk').length);
 assert.ok(headlineEditorialWarnings(badMoonEn,'en').length);
 assert.equal(isLocalizedNewsTitle(badUk,'uk'),false);
 assert.equal(isLocalizedNewsTitle(badMoonUk,'uk'),false);
 assert.equal(isLocalizedNewsTitle(badMoonEn,'en'),false);
 assert.equal(publicTitleForLocale({title:'कल राशिफल',titleUk:badUk},'uk'),null);
 assert.equal(publicTitleForLocale({title:'कल राशिफल',titleEn:badMoonEn},'en'),null);
 assert.equal(isLocalizedNewsTitle('Гороскоп на 26 жовтня: 5 знаків','uk'),true);
 assert.equal(isLocalizedNewsTitle('October 26 horoscope: five zodiac signs','en'),true);
 const env={NEWS_TRANSLATION_PROVIDER:'azure',AZURE_TRANSLATOR_KEY:'not-real',AZURE_TRANSLATOR_REGION:'eastus'};
 const repaired=await translateLocalizedHeadline('Horoscope for October 26, 2026','uk',
   async()=>new Response(JSON.stringify([{translations:[{
    to:'uk',text:'Гороскоп 26 Жовтень 2026'
   }]}]),{status:200}),env);
 assert.equal(repaired,'Гороскоп 26 жовтня 2026');
});

test('NEWS4 declared foreign Latin-script title is not an English public translation',async()=>{
 const {publicTitleForLocale}=await import('../apps/api/src/news-localization.ts');
 assert.equal(publicTitleForLocale({title:'Práctica de meditación para principiantes',language:'es'},'en'),null);
 assert.equal(publicTitleForLocale({title:'Práctica de meditación para principiantes',language:'es',titleEn:'Meditation practice for beginners'},'en'),'Meditation practice for beginners');
 assert.equal(publicTitleForLocale({title:'Yoga breathing for beginners',language:'en-US'},'en'),'Yoga breathing for beginners');
});

test('NEWS4 mixed English/Telugu and Ukrainian/Telugu headlines require real localization',()=>{
 const source='Temple procession begins _ సూర్యప్రభ వాహనంపై';
 assert.equal(publicTitleForLocale({title:source,language:'en'},'en'),null);
 assert.equal(publicTitleForLocale({title:source,titleUk:'Храмова процесія సూర్యప్రభ'},'uk'),null);
 assert.equal(publicTitleForLocale({title:source,titleEn:'Temple procession begins'},'en'),'Temple procession begins');
 assert.equal(isLocalizedNewsTitle('Медитація та Yoga Nidra','uk'),true);
});

test('NEWS4 all eight non-localized scripts are rejected without breaking valid UK/EN',()=>{
 for(const sample of ['తెలుగు','தமிழ்','ಕನ್ನಡ','മലയാളം','বাংলা','ગુજરાતી','ਪੰਜਾਬੀ','ଓଡ଼ିଆ']){
  assert.equal(isLocalizedNewsTitle('Yoga practice '+sample,'en'),false);
  assert.equal(isLocalizedNewsTitle('Практика йоги '+sample,'uk'),false);
 }
 assert.equal(isLocalizedNewsTitle('Yoga practice for beginners','en'),true);
 assert.equal(isLocalizedNewsTitle('Практика йоги для початківців','uk'),true);
});
