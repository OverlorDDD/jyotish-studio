import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DeskError,bodyOf,complete,decide,documentOf,effective,freezeAddress,may,publicArticle,publicRow,sectionsOf,validateDocument} from '../apps/api/src/news-desk-domain.ts';
import {autoPath,deskItems,inLocale,mergeDesk,validArticle,validRow} from '../apps/web/lib/auto-news.ts';
import {deskError,kyivFields,kyivMoment} from '../apps/web/lib/news-desk.ts';
import {storyCover} from '../apps/web/lib/news-cover.ts';
const NOW=Date.parse('2027-01-01T12:00:00Z'),at=h=>new Date(NOW+h*3600e3);
const head=(title,lead='Вступ.')=>({title,lead});
const branch=(x={})=>({id:'aaaaaaaa',kind:'news',topic:'tarot',rubric:null,publishedAt:at(-5).toISOString(),status:'live',indexable:false,key:'approved:cards',uk:head('Стара назва'),en:head('Old title','Lead.'),...x});
const article=(x={})=>{const b=branch(x);return {...b,uk:{...b.uk,sections:[{heading:'Розділ',paragraphs:['Один.','Два.']}]},en:{...b.en,sections:[{heading:'Part',paragraphs:['One.']}]},sources:[{title:'A',url:'https://a.test/1',publisher:'A'},{title:'B',url:'https://b.test/2',publisher:'B'}],links:[]};};
const row=(x={})=>({id:'aaaaaaaa',origin:'branch',status:null,publishAt:null,indexable:null,telegram:null,document:null,base:article(),address:null,revision:1,creatorId:'u1',updatedAt:at(0),...x});
const text={topic:'tarot',texts:{uk:{title:'Моя колода',lead:'Вступ.',body:'## Чого бракувало\n\nКарти було **77**.\n\n- одна\n- друга'}},sources:[{title:'',url:'https://www.example.org/x'}]};
const code=c=>e=>e instanceof DeskError&&e.code===c;
test('a text: one language is enough, a draft needs a title, sources are https only',()=>{
 const d=validateDocument(text);
 assert.deepEqual(Object.keys(d.texts),['uk']);assert.equal(d.sources[0].publisher,'example.org');assert.equal(d.sources[0].title,'example.org');assert.equal(d.ai,false);
 assert.throws(()=>complete(validateDocument({topic:'yoga',texts:{uk:{title:'Назва'}}})),code('validation'));
 for(const bad of [{...text,topic:'politics'},{...text,texts:{}},{...text,texts:{uk:{title:' '}}},{...text,sources:[{title:'x',url:'http://a.test'}]},{...text,cover:'../x'},{...text,html:'<b>'},{...text,texts:{uk:{title:'а'.repeat(131)}}}])assert.throws(()=>validateDocument(bad),code('validation'));
});
test('the decision on the site stands above the branch, whatever the robot writes there',()=>{
 assert.equal(effective(branch(),undefined,NOW).tab,'site');assert.equal(effective(branch({status:'preview'}),undefined,NOW).tab,'drafts');assert.equal(effective(branch({status:'hidden'}),undefined,NOW).tab,'off');
 const planned=effective(branch({publishedAt:at(3).toISOString()}),undefined,NOW);assert.equal(planned.tab,'planned');assert.equal(planned.openAt,at(2).getTime(),'branch articles open an hour before their time');
 const hidden=row({status:'HIDDEN'});
 for(const again of [branch(),branch({status:'live',uk:head('Нова назва робота')}),undefined])assert.equal(effective(again,hidden,NOW).tab,'off');
 const fixed=effective(branch(),row({document:validateDocument({...documentOf(article()),texts:{uk:{title:'Виправлено',lead:'Л',body:'Т'},en:{title:'Fixed',lead:'L',body:'B'}}}),indexable:true}),NOW);
 assert.equal(fixed.texts.uk.title,'Виправлено');assert.ok(fixed.edited&&fixed.ai&&fixed.indexable&&fixed.telegram);
 assert.equal(effective(undefined,row({status:'LIVE'}),NOW).texts.uk.title,'Стара назва','the kept copy serves when the branch lets the article go');
 assert.equal(effective(branch(),row({publishAt:at(1)}),NOW).visible,false,'a date set on the site is exact');
});
test('actions: dates, return, and no step from a wrong state',()=>{
 const live=effective(branch(),undefined,NOW),draft=effective(undefined,row({origin:'site',base:null,status:'DRAFT',document:validateDocument(text)}),NOW);
 assert.deepEqual(decide('hide',live,NOW),{status:'HIDDEN'});assert.throws(()=>decide('publish',live,NOW),code('conflict'));
 assert.equal(decide('publish',draft,NOW).publishAt.getTime(),NOW);assert.equal(decide('schedule',draft,NOW,at(5).toISOString()).publishAt.getTime(),at(5).getTime());
 for(const bad of [undefined,'x',at(-1).toISOString(),at(24*400).toISOString()])assert.throws(()=>decide('schedule',draft,NOW,bad),code('validation'));
 assert.equal(decide('restore',effective(branch(),row({status:'HIDDEN'}),NOW),NOW).status,'LIVE');
 assert.equal(decide('restore',effective(undefined,row({origin:'site',base:null,status:'HIDDEN',document:validateDocument(text)}),NOW),NOW).status,'DRAFT');
 assert.throws(()=>decide('original',draft,NOW),code('conflict'));
});
test('an editor sees and sends own drafts only; the rest is the administrator’s',()=>{
 const own={origin:'site',status:'DRAFT',creatorId:'u1'};
 may('EDITOR','u1',own,'edit');may('EDITOR','u1',own,'submit');
 for(const a of ['publish','schedule','hide','restore','google-on','telegram-on','return'])assert.throws(()=>may('EDITOR','u1',own,a),code('permission'));
 assert.throws(()=>may('EDITOR','u1',{...own,status:'REVIEW'},'edit'),code('permission'));
 for(const x of [{...own,creatorId:'u2'},{...own,origin:'branch'}])assert.throws(()=>may('EDITOR','u1',x,'read'),code('missing'));
 may('ADMIN','u9',{...own,origin:'branch',status:'LIVE'},'hide');
});
test('readers get only what is open, and the address survives a new title',()=>{
 const doc=validateDocument(text),site=x=>effective(undefined,row({id:'bbbbbbbb',origin:'site',base:null,status:'LIVE',publishAt:at(-1),document:doc,...x}),NOW);
 assert.deepEqual(publicRow(site({publishAt:at(2)})),{id:'bbbbbbbb',show:false});assert.deepEqual(publicRow(site({status:'DRAFT'})),{id:'bbbbbbbb',show:false});
 const open=publicRow(site({})),a=publicArticle(site({}),doc,[]);
 assert.ok(validRow(open.row,NOW)&&validArticle(a,NOW));assert.equal(a.ai,false);assert.deepEqual(open.row.languages,['uk']);assert.equal(open.telegram,false);
 const before=autoPath(open.row,'uk'),address=freezeAddress(null,doc),renamed={...doc,texts:{uk:{...doc.texts.uk,title:'Зовсім інша назва'}}};
 assert.equal(autoPath(publicRow(site({document:renamed,address})).row,'uk'),before);
 const old=autoPath(branch(),'uk'),fix={...documentOf(article()),topic:'tarot'};fix.texts={...fix.texts,uk:{...fix.texts.uk,title:'Виправлена назва'}};
 assert.equal(autoPath(publicRow(effective(branch(),row({document:fix,address:freezeAddress(null,fix,article())}),NOW)).row,'uk'),old);
});
test('the site puts both sources into one feed',()=>{
 const other=branch({id:'cccccccc',publishedAt:at(-9).toISOString()}),mine=publicRow(effective(undefined,row({id:'bbbbbbbb',origin:'site',base:null,status:'LIVE',publishAt:at(-1),document:validateDocument(text)}),NOW));
 const list=mergeDesk([branch(),other],deskItems({v:1,items:[{id:'aaaaaaaa',show:false},mine]}));
 assert.deepEqual(list.map(r=>r.id),['bbbbbbbb','cccccccc']);assert.deepEqual(inLocale(list,'en').map(r=>r.id),['cccccccc']);
 assert.throws(()=>deskItems({message:'error'}));
 assert.equal(storyCover({id:'x',topic:'tarot',titleEn:'x',cover:'f'.repeat(64)}).own,true);
});
test('text and sections, Kyiv clock, plain words',()=>{
 assert.equal(bodyOf([{heading:'А',paragraphs:['1','2']}]),'## А\n\n1\n\n2');
 assert.deepEqual(sectionsOf('Без заголовка.\n\n## Далі\n\n**Так** і [сюди](https://a.test).','Назва'),[{heading:'Назва',paragraphs:['Без заголовка.']},{heading:'Далі',paragraphs:['Так і сюди.']}]);
 assert.equal(new Date(kyivMoment('2027-01-02','18:00')).toISOString(),'2027-01-02T16:00:00.000Z');assert.equal(new Date(kyivMoment('2027-07-02','18:00')).toISOString(),'2027-07-02T15:00:00.000Z');
 assert.equal(kyivMoment('2027-03-28','03:30'),null,'an hour that does not exist');assert.equal(kyivMoment('',''),null);
 assert.deepEqual(kyivFields(Date.parse('2027-01-01T22:30:00Z')),{date:'2027-01-02',time:'00:30'});
 assert.match(deskError(new Error('API HTTP 409: The story was changed in another window'),true),/іншому вікні/);
});
test('no GitHub key and no way for editors or guests around the rules',()=>{
 const api=readFileSync(new URL('../apps/api/src/news-desk.ts',import.meta.url),'utf8'),feed=readFileSync(new URL('../apps/api/src/news-branch.ts',import.meta.url),'utf8');
 assert.doesNotMatch(api+feed,/GITHUB_TOKEN|GH_TOKEN|Authorization/);
 for(const m of ['create','edit','act','upload'])assert.match(api,new RegExp('async '+m+'\\([^{]+\\{\\n\\s+(?:const user=)?await this\\.staff\\(req,true\\)'));
});
