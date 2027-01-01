import test from 'node:test';
import assert from 'node:assert/strict';
import {validateEditorial,mayEdit,transitionPolicy,canWrite,EditorialError,EDITORIAL_TOPICS,EDITORIAL_RESERVED_SLUGS} from '../apps/api/src/editorial-policy.ts';
import {readFileSync} from 'node:fs';
import {parseQuizChoices,quizChoiceCountMessage} from '../apps/web/lib/editorial-quiz.ts';
const src=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const both=(uk,en)=>({uk,en});
const article={
 title:both('Вступ до традиції','An introduction to tradition'),
 summary:both('Вивчай традиції обережно, без перебільшень.','Learn about traditions without exaggeration.'),
 body:both('Це освітній матеріал українською мовою. '.repeat(8),'This is an educational article about historical approaches and their important boundaries. '.repeat(4)),
 quiz:{question:both('Яка основна мета цього матеріалу?','What is the main purpose of this material?'),
  choices:[both('Навчання','Learning'),both('Діагноз','Diagnosis'),both('Пророцтво','Prophecy')],correct:0,
  explanation:both('Тут вивчають історичний і культурний контекст.','This educational reading focuses on historical and cultural context.')}
};
test('A6 document contract: bilingual required, normalized slug, topic allowlist and optional quiz',()=>{
 const valid=validateEditorial('ACADEMY','new-jyotish-topic','jyotish',article);
 assert.equal(valid.document.quiz.correct,0);
 assert.throws(()=>validateEditorial('ACADEMY','UPPER','jyotish',article),EditorialError);
 assert.throws(()=>validateEditorial('ACADEMY','x','medicine',article),EditorialError);
 assert.equal(validateEditorial('ACADEMY','new-topic','jyotish',{...article,quiz:undefined}).document.quiz,undefined);
 assert.throws(()=>validateEditorial('ACADEMY','new-topic','jyotish',{...article,unexpected:'ignored'}),EditorialError);
 assert.throws(()=>validateEditorial('ACADEMY','nakshatras','jyotish',article),EditorialError);
});
test('A6 yoga safety optional and custom breathing timing excluded',()=>{
 const yoga={title:both('М’яка розминка','Gentle mobility'),summary:both('Зручні рухи у своєму темпі без болю.','Comfortable movement at a pace of your choosing.'),
  body:both('Обери зручну позу. '.repeat(7),'Choose a comfortable starting posture. '.repeat(4)),
  safety:both('При болю або дискомфорті припини вправу, звернися до фахівця за потреби.','Stop if movement is painful or uncomfortable and ask a professional if appropriate.')};
 assert.equal(validateEditorial('YOGA','gentle-moving','mobility',yoga).topic,'mobility');
 assert.equal(validateEditorial('YOGA','breath-test','breathing',yoga).topic,'breathing');
 const without=validateEditorial('YOGA','new-moving','mobility',{title:yoga.title,summary:yoga.summary,body:yoga.body});
 assert.equal(without.document.safety,undefined);
 assert.equal(validateEditorial('YOGA','other-moving','mobility',yoga).document.safety.uk,yoga.safety.uk);
 assert.throws(()=>validateEditorial('YOGA','gentle-breath','mobility',yoga),EditorialError);
});
test('A6 roles and transitions enforce editorial approval',()=>{
 assert.equal(canWrite('SUPPORT'),true);assert.equal(canWrite('MEMBER'),false);
 assert.equal(transitionPolicy('submit','DRAFT','SUPPORT'),'IN_REVIEW');
 assert.throws(()=>transitionPolicy('approve','IN_REVIEW','SUPPORT'),EditorialError);
 assert.equal(transitionPolicy('approve','IN_REVIEW','ADMIN'),'APPROVED');
 assert.equal(transitionPolicy('publish','APPROVED','ADMIN'),'PUBLISHED');
 assert.equal(transitionPolicy('archive','PUBLISHED','ADMIN'),'ARCHIVED');
 assert.equal(transitionPolicy('reopen','ARCHIVED','ADMIN'),'DRAFT');
 assert.throws(()=>transitionPolicy('publish','DRAFT','ADMIN'),EditorialError);
 assert.throws(()=>mayEdit('SUPPORT','PUBLISHED'),EditorialError);
 assert.doesNotThrow(()=>mayEdit('ADMIN','PUBLISHED'));
 assert.equal(transitionPolicy('publish-direct','DRAFT','ADMIN'),'PUBLISHED');
 assert.throws(()=>transitionPolicy('publish-direct','DRAFT','SUPPORT'),EditorialError);
 assert.doesNotThrow(()=>mayEdit('SUPPORT','DRAFT'));
});
test('A6 routes, ownership and public read boundary',()=>{
 assert.ok(src('apps/api/src/editorial-prisma.ts').includes('updateMany({where:{id,revision,status:'));
 assert.ok(src('apps/api/src/editorial.ts').includes('sameOrigin(req)'));
 assert.ok(src('apps/api/src/editorial.ts').includes("status:'PUBLISHED'"));
 assert.ok(src('apps/web/app/[locale]/learn/[slug]/page.tsx').includes("publishedDetail('ACADEMY'"));
 assert.ok(src('apps/web/app/[locale]/yoga/[slug]/page.tsx').includes("publishedDetail('YOGA'"));
 assert.ok(src('apps/web/app/sitemap.ts').includes('publishedList'));
 assert.ok(!src('apps/web/lib/editorial-public.ts').includes('@prisma/client'));
});

test('A6 writing: long articles, long choices and short valid answers',()=>{
 const long={...article,
  title:{uk:'Назва',en:'Title'},
  summary:{uk:'Опис',en:'Desc'},
  body:{uk:'Текст '.repeat(9000),en:'Text '.repeat(9000)},
  quiz:{...article.quiz,question:{uk:'Чому?',en:'Why?'},
   choices:[{uk:'А',en:'A'},{uk:'Б',en:'B'},{uk:'В',en:'C'}],
   explanation:{uk:'Так!',en:'Yes!'}}};
 const valid=validateEditorial('ACADEMY','long-article','jyotish',long);
 assert.equal(valid.document.body.uk,long.body.uk.trim());
 assert.equal(valid.document.quiz.choices[1].uk,'Б');
 assert.equal(valid.document.quiz.explanation.uk,'Так!');
 assert.throws(()=>validateEditorial('ACADEMY','overly-long-article','jyotish',
  {...long,body:{uk:'а'.repeat(120001),en:long.body.en}}),EditorialError);
});

test('A6 textarea quiz parser: blank spacers, Windows newlines, trim and extra answers',()=>{
 assert.deepEqual(parseQuizChoices('один\n\n два \n\nтри\n'),['один','два','три']);
 assert.deepEqual(parseQuizChoices('one\r\n\r\n two\r\n three\r\n'),['one','two','three']);
 assert.deepEqual(parseQuizChoices('one\n \n two\nthree\nFOUR'),['one','two','three','FOUR']);
 assert.match(quizChoiceCountMessage('one\n\ntwo\nthree',false),/3 of 3/);
 assert.match(quizChoiceCountMessage('один\n\nдва',true),/2 з 3/);
});

import {editorialInline,editorialBlocks,safeEditorialHref} from '../apps/web/lib/editorial-format.ts';
import {PEDIA_CATEGORIES,PEDIA_ARTICLES} from '../apps/web/lib/pedia-content.ts';
import {ACADEMY_LESSONS} from '../apps/web/lib/academy-content.ts';
import {YOGA_PRACTICES} from '../apps/web/lib/yoga-content.ts';
import {publishedList} from '../apps/web/lib/editorial-public.ts';
test('ED2 all live topics and static slugs are protected',()=>{
 assert.deepEqual([...EDITORIAL_TOPICS.ACADEMY].sort(),PEDIA_CATEGORIES.map(x=>x.id).sort());
 assert.deepEqual([...EDITORIAL_TOPICS.YOGA].sort(),[...new Set(YOGA_PRACTICES.map(x=>x.category))].sort());
 for(const entry of [...PEDIA_ARTICLES,...ACADEMY_LESSONS])assert.ok(EDITORIAL_RESERVED_SLUGS.ACADEMY.includes(entry.slug),entry.slug);
 for(const topic of EDITORIAL_TOPICS.ACADEMY)assert.equal(validateEditorial('ACADEMY','new-entry',topic,article).topic,topic);
});
test('ED2 cover is optional and strictly typed, including two accessible alt labels',()=>{
 const cover={id:'a'.repeat(64),alt:both('Обкладинка','Cover'),credit:'Author'};
 assert.deepEqual(validateEditorial('ACADEMY','cover-test','astronomy',{...article,cover}).document.cover,cover);
 for(const bad of [{...cover,id:'../image'},{...cover,alt:{uk:'',en:'Cover'}},{...cover,url:'https://example.org'},{...cover,id:'a'.repeat(65)}])
  assert.throws(()=>validateEditorial('ACADEMY','cover-test','astronomy',{...article,cover:bad}),EditorialError);
});
test('ED2 safe inline formatting, actual clickable URL and punctuation',()=>{
 const url='https://oraclastra.com/blog/en/zodiac-signs-vs-constellations.html#zodiac-infographic';
 assert.deepEqual(editorialInline('[ORACLASTRA]('+url+')'),[{kind:'link',text:'ORACLASTRA',href:url}]);
 assert.deepEqual(editorialInline(url+'.'),[{kind:'link',text:url,href:url},{kind:'text',text:'.'}]);
 assert.equal(editorialInline('[Tool](/uk/panchanga)')[0].href,'/uk/panchanga');
 assert.equal(editorialInline('**bold** *italic*')[0].kind,'bold');
 for(const x of ['javascript:alert(1)','data:text/html,a','//evil.test','/\\evil.test','https://user:pass@evil.test','https://evil.test\n'])assert.equal(safeEditorialHref(x),null);
 assert.ok(!editorialInline('[bad](javascript:alert)').some(p=>p.kind==='link'));
 assert.equal(editorialInline('<script>alert(1)</script>')[0].kind,'text');
 assert.deepEqual(editorialBlocks('## Title\n\n- One\n- Two\n\n> Quote\n\nText').map(b=>b.kind),['h2','ul','quote','paragraph']);
});
test('ED2 catalogue reads more than 100 records and terminates on legacy API repetition',async()=>{
 const original=globalThis.fetch;
 const rows=Array.from({length:105},(_,i)=>({kind:'ACADEMY',slug:'item-'+i,topic:'astronomy',publishedAt:'2026-12-01',document:{title:both('Назва','Title'),summary:both('Опис','Description')}}));
 try{
  globalThis.fetch=async url=>new Response(JSON.stringify(rows.slice(Number(new URL(url).searchParams.get('page'))*100,Number(new URL(url).searchParams.get('page'))*100+100)));
  assert.equal((await publishedList('ACADEMY')).length,105);
  globalThis.fetch=async()=>new Response(JSON.stringify(rows.slice(0,100)));
  assert.equal((await publishedList('ACADEMY')).length,100);
 }finally{globalThis.fetch=original;}
});

import {slugFromTitle} from '../apps/web/lib/editorial-slug.ts';
import {fillLanguages,entryBase,entryAlternates,libraryItems,blogItems} from '../apps/web/lib/editorial-public.ts';
import {authorShape} from '../apps/api/src/editorial-policy.ts';
import {EditorialUseCases} from '../apps/api/src/editorial-application.ts';
const oneLanguage={title:{uk:'Місяць у Раку'},summary:{uk:'Опис'},body:{uk:'Текст'},author:{name:'Олена Коваль'}};
test('Authors: one language is enough, and every text follows the languages of the title',()=>{
 const doc=validateEditorial('ACADEMY','misiats-u-raku','jyotish',oneLanguage).document;
 assert.deepEqual(doc.title,{uk:'Місяць у Раку'});assert.deepEqual(doc.author,{name:'Олена Коваль'});
 assert.deepEqual(validateEditorial('ACADEMY','only-english','jyotish',{title:{uk:' ',en:'T'},summary:{en:'S'},body:{en:'B'}}).document.title,{en:'T'});
 for(const bad of [{...oneLanguage,title:{}},{...oneLanguage,title:{uk:'Н',en:'T'}},{...oneLanguage,body:{uk:'Текст',en:'Text'}},{...oneLanguage,author:{name:'О'}},{...oneLanguage,author:{name:'Олена',url:'https://a.test'}}])
  assert.throws(()=>validateEditorial('ACADEMY','misiats-u-raku','jyotish',bad),EditorialError);
});
test('Authors: signed articles only, first one through the administrator, no editorial powers',()=>{
 assert.throws(()=>authorShape(validateEditorial('ACADEMY','a-b','jyotish',{...oneLanguage,author:undefined})),EditorialError);
 assert.throws(()=>authorShape(validateEditorial('YOGA','a-b','mobility',{title:{uk:'Н'},summary:{uk:'О'},body:{uk:'Т'}})),EditorialError);
 assert.equal(transitionPolicy('submit','DRAFT','AUTHOR'),'IN_REVIEW');
 assert.throws(()=>transitionPolicy('publish-direct','DRAFT','AUTHOR'),EditorialError);
 assert.equal(transitionPolicy('publish-direct','DRAFT','AUTHOR',true),'PUBLISHED');
 assert.throws(()=>transitionPolicy('publish-direct','IN_REVIEW','AUTHOR',true),EditorialError);
 for(const [action,from] of [['approve','IN_REVIEW'],['reject','IN_REVIEW'],['publish','APPROVED']])assert.throws(()=>transitionPolicy(action,from,'AUTHOR',true),EditorialError);
 assert.equal(transitionPolicy('archive','PUBLISHED','AUTHOR'),'ARCHIVED');
 assert.throws(()=>mayEdit('AUTHOR','IN_REVIEW'),EditorialError);assert.doesNotThrow(()=>mayEdit('AUTHOR','PUBLISHED'));
});
test('Authors: lists and history are limited to the owner, and new drafts have a daily limit',async()=>{
 const seen=[];let made=0;
 const cases=new EditorialUseCases({list:(...a)=>{seen.push(a);return Promise.resolve([]);},history:(...a)=>{seen.push(a);return Promise.resolve([]);},createdSince:async()=>made,create:async()=>'ok',trusted:async()=>false});
 await cases.list('u1','AUTHOR',0,undefined);await cases.history('u1','AUTHOR','e1');await cases.list('u2','ADMIN',0,undefined);
 assert.deepEqual(seen,[[0,undefined,'u1'],['e1','u1'],[0,undefined,undefined]]);
 assert.equal(await cases.create('u1','AUTHOR','ACADEMY','new-one','jyotish',oneLanguage),'ok');
 made=10;await assert.rejects(async()=>cases.create('u1','AUTHOR','ACADEMY','new-two','jyotish',oneLanguage),EditorialError);
 assert.deepEqual(await cases.me('u1','AUTHOR'),{role:'AUTHOR',trusted:false});
});
test('Authors: the right is a separate grant and never opens a paid part',()=>{
 const authors=src('apps/api/src/authors.ts');
 assert.match(authors,/AUTHOR_KEY='role:author',NEWS_EDITOR_KEY='role:news-editor',AUTHOR_SOURCE='ROLE'/);
 assert.doesNotMatch(src('apps/api/src/book-access.ts'),/role:(author|news-editor)/);
 assert.match(src('apps/api/src/admin.ts'),/@Patch\('users\/:id\/author'\)[\s\S]{0,260}sameOrigin\(req\)[\s\S]{0,160}requireAdmin\(req\)/);
});
test('Authors: address from the title, language lists and hreflang name only what exists',()=>{
 assert.equal(slugFromTitle('Що таке накшатра? Просто про 27 «місячних домів»'),'shcho-take-nakshatra-prosto-pro-27-misiachnykh-domiv');
 assert.equal(slugFromTitle('Згадка про п’ять'),'zghadka-pro-piat');assert.equal(slugFromTitle('!!!'),'');
 assert.ok(slugFromTitle('дуже довга назва '.repeat(12)).length<=70);
 assert.deepEqual(fillLanguages({title:{uk:'А'},choices:[{en:'B'}],n:1}),{title:{uk:'А',en:''},choices:[{uk:'',en:'B'}],n:1});
 const post={kind:'ACADEMY',slug:'x',topic:'jyotish',publishedAt:'2026-12-30',languages:['uk'],document:oneLanguage},guide={...post,slug:'y',languages:['uk','en'],document:{...oneLanguage,author:undefined}};
 assert.equal(entryBase(post),'blog');assert.equal(entryBase(guide),'pedia');
 assert.deepEqual(entryAlternates(post,'uk'),{canonical:'/uk/blog/x',languages:{uk:'/uk/blog/x'}});
 assert.equal(entryAlternates(guide,'en').languages['x-default'],'/en/pedia/y');
 assert.deepEqual(blogItems([post,guide],'uk').map(x=>x.slug),['x']);assert.equal(blogItems([post],'en').length,0);
 assert.deepEqual(libraryItems([post,guide],'en').map(x=>x.slug),['y']);
});
