import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {CHANNELS,choose,evening,eventDays,moonCover,morning,run,telegram} from './social/post.mjs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const F=JSON.parse(read('tools/fixtures/panchanga-today-kyiv-2026-11-13.json'));
const NOW=Date.parse('2026-12-30T16:20:00Z');
const row=(id,topic,en,lead='A lead.',publishedAt='2026-12-29T10:00:00.000Z')=>({id,kind:'rubric',topic,rubric:null,publishedAt,status:'live',indexable:true,uk:{title:'Назва '+id,lead:'Вступ.'},en:{title:en,lead}});
const full=r=>({...r,sources:[],links:[],uk:{...r.uk,sections:[{heading:'Розділ',paragraphs:['Перший <абзац> & далі.']}]},en:{...r.en,sections:[{heading:'Part',paragraphs:['The first paragraph.']}]}});
const state=(...posted)=>({posted,sent:{}});

test('morning post: verified values, both languages, fits a caption',()=>{
 for(const lang of ['uk','en']){
  const p=morning(F.tomorrow,lang);
  assert.ok(p.text.length<1024);assert.doesNotMatch(p.text,/undefined|NaN|null/);
  assert.match(p.text,/utm_campaign=panchanga/);assert.match(p.image,/\/moon-/);
 }
 assert.match(morning(F.tomorrow,'uk').text,/Добрі години для починань: /);
 assert.doesNotMatch(morning(F.today,'uk').text,/Добрі години/,'a day without good daylight hours promises none');
});
test('moon pictures follow the tithi',()=>{
 assert.deepEqual([1,8,15,22,30].map(moonCover),['moon-new','moon-first','moon-full','moon-last','moon-new']);
});
test('days are read from the article itself',()=>{
 assert.deepEqual(eventDays(row('00000001','astrology','Mars turns back on 10 January')),['2027-01-10']);
 assert.deepEqual(eventDays(row('00000002','astronomy','The solar eclipse of 2 August 2027')),['2027-08-02']);
});
test('near events first, past ones never, no repeats, topics take turns',()=>{
 const rows=[row('0000000a','yoga','A yoga calendar for 2027'),row('0000000b','astrology','Mars turns back on 10 January'),row('0000000c','tarot','The card of 2027')];
 assert.equal(choose(rows,state(),Date.parse('2027-01-08T16:20:00Z')).id,'0000000b');
 assert.equal(choose(rows,state({id:'0000000a',topic:'yoga'}),Date.parse('2027-01-10T16:20:00Z')).id,'0000000c');
 assert.equal(choose([rows[0]],state({id:'0000000a',topic:'yoga'}),NOW),null);
 assert.equal(choose([{...rows[0],status:'preview'}],state(),NOW),null,'previews stay private');
 const eve=row('0000000d','meditation','Rewind the year: a meditation for the last evening of December');
 assert.equal(choose([rows[0],eve],state(),NOW).id,'0000000a');
 assert.equal(choose([rows[0],eve],state(),Date.parse('2026-12-31T16:20:00Z')).id,'0000000d');
 assert.equal(choose([eve],state(),Date.parse('2027-01-01T16:20:00Z')),null);
});
test('a column without a reason is not posted: 108 beads, the cat and the cow',()=>{
 const beads={...row('0000000a','meditation','Why a string of prayer beads has 108 of them'),key:'column:why-108'},cat={...row('0000000b','yoga','Cat and cow: the spine wakes up one bone at a time'),key:'column:cat-cow'};
 assert.equal(choose([beads,cat],state(),NOW),null);
 const moon={...row('0000000c','jyotish','The New Moon among the waters'),key:'jyotish:lunation:2027-01-07'};
 assert.deepEqual(eventDays(moon),['2027-01-07']);
 assert.equal(choose([beads,cat,moon],state(),NOW).id,'0000000c');
 assert.equal(choose([moon],state(),Date.parse('2027-01-08T16:20:00Z')),null,'the event has passed');
 assert.equal(choose([{...beads,key:'approved:beads'}],state(),NOW).id,'0000000a','the owner has approved the topic');
 assert.equal(choose([{...beads,kind:'news'}],state(),NOW).id,'0000000a','a report needs no date');
});
test('evening post escapes markup and links to the article',()=>{
 const p=evening(full(row('0000000a','tarot','Death in a spread')),'uk');
 assert.match(p.text,/Перший &lt;абзац&gt; &amp; далі\./);assert.match(p.text,/galaxiora\.com\/uk\/news\/nazva-0000000a-0000000a\?utm_source=telegram/);
 assert.match(p.card,/major-death\.webp$/);
});
test('a second run adds nothing, and one failed channel is repeated alone',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'s-')),news=mkdtempSync(join(tmpdir(),'n-')),a=full(row('0000000a','yoga','Yoga in 2027'));
 mkdirSync(join(news,'articles'));writeFileSync(join(news,'index.json'),JSON.stringify({items:[a]}));writeFileSync(join(news,'articles','0000000a.json'),JSON.stringify(a));
 const calls=[];let broken=true;
 const send=async chat=>{calls.push(chat);if(chat===CHANNELS.en.chat&&broken)throw Error('Telegram: down');return 7;};
 const go=()=>run({dir,news,slot:'evening',now:NOW,send,render:()=>Buffer.from('x'),log(){}});
 assert.equal(await go(),1);broken=false;assert.equal(await go(),0);assert.equal(await go(),0);
 assert.deepEqual(calls,['@galaxiora_ua','@galaxiora_en','@galaxiora_en']);
});
test('the token never reaches an error message',async()=>{
 const send=telegram('SECRET',async()=>({status:401,json:async()=>({ok:false,description:'bad SECRET'})}));
 await assert.rejects(send('@x',{text:'t'},Buffer.from('x')),e=>!e.message.includes('SECRET'));
});
test('the workflow can be stopped and runs only from main',()=>{
 const y=read('.github/workflows/telegram-posts.yml');
 assert.match(y,/refs\/heads\/main' && vars\.TELEGRAM_POSTS != 'off'/);assert.doesNotMatch(y,/pull_request/);
});
