import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {CHANNELS,SLOTS,allowedRows,alsoToday,askDesk,article,attend,choose,duty,eventDays,fetchDay,moonCover,morning,run,special,telegram} from './social/post.mjs';
import {SPECIAL} from './social/special.mjs';
import {STARS,WEEKDAYS,dayNumber,dayText,extra,starAt} from './social/day.mjs';
import {NAKSHATRA_GUIDES} from '../apps/web/lib/nakshatra-guides.ts';
import {shiftDate} from '../apps/web/lib/sky/day-sky.ts';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const F=JSON.parse(read('tools/fixtures/panchanga-today-kyiv-2026-11-13.json'));
const NOW=Date.parse('2026-12-30T16:20:00Z');
const row=(id,topic,en,lead='A lead.',publishedAt='2026-12-29T10:00:00.000Z')=>({id,kind:'rubric',topic,rubric:null,publishedAt,status:'live',indexable:true,uk:{title:'Назва '+id,lead:'Вступ.'},en:{title:en,lead}});
const full=r=>({...r,sources:[],links:[],uk:{...r.uk,sections:[{heading:'Розділ',paragraphs:['Перший <абзац> & далі.']}]},en:{...r.en,sections:[{heading:'Part',paragraphs:['The first paragraph.']}]}});
const state=(...posted)=>({posted,sent:{}});
const [MORNING,MIDDAY,EVENING]=SLOTS,TERMS=/панчанг|накшатр|тітхі|раху-|панчанґ|мухурт|екадаш|джйотіш|panchang|nakshatra|tithi|rahu|muhurt|ekadashi|jyotish/i;
const plain=t=>t.replace(/<[^>]+>/g,'');

test('morning post: whole, short, and no word a newcomer does not know',()=>{
 for(const lang of ['uk','en'])for(const d of [F.today,F.tomorrow]){
  const p=morning(d,lang);
  assert.ok(plain(p.text).length<800);assert.doesNotMatch(p.text,/undefined|NaN|null/);
  assert.doesNotMatch(plain(p.text),TERMS);assert.match(p.text,/horoscope\?utm_source=telegram&amp;utm_medium=social&amp;utm_campaign=day/);assert.match(p.image,/\/moon-/);
 }
 assert.match(morning(F.tomorrow,'uk').text,/Добрий час почати нове: з \d\d:\d[05] до \d\d:\d[05]/);
 assert.match(morning(F.today,'uk').text,/Нове сьогодні краще не починати/,'a day without good daylight hours promises none');
 assert.doesNotMatch(morning(F.tomorrow,'uk',Date.parse(F.tomorrow.sunsetUtc)).text,/Добрий час|нічого не починають/,'hours that have passed are not offered');
});
test('every star has its own text, and a star met twice gives way to the weekday',()=>{
 assert.equal(STARS.length,NAKSHATRA_GUIDES.length);assert.equal(new Set(STARS.map(s=>s[0])).size,27);assert.equal(WEEKDAYS.length,7);
 for(const s of [...STARS,...WEEKDAYS]){assert.equal(s.length,4);for(const t of s){assert.ok(t.length<260,t);assert.doesNotMatch(t,TERMS);assert.doesNotMatch(t,/[—!]/);}}
 const at=Date.parse(F.today.sunriseUtc)+4*3600000,{again,number}=starAt(F.today,at);
 assert.equal(dayText(F.today,'uk',CHANNELS.uk.city,at).head,again?WEEKDAYS[5][0]:STARS[number-1][0]);
});
test('New Year, the Full Moon and an eclipse change the headline',()=>{
 const on=(date,lang='uk')=>dayText({...F.tomorrow,date},lang,CHANNELS[lang].city,Date.parse(F.tomorrow.sunriseUtc));
 assert.match(on('2027-01-01').head,/^З Новим роком! /);assert.match(on('2027-01-01','en').head,/^Happy New Year! /);
 assert.match(on('2027-01-07').body,/О 22:24 починається новий Місяць/);assert.match(on('2027-01-22').head,/^Повня/);assert.match(on('2027-01-22').body,/о 14:17/);
 const e=on('2027-02-06');assert.match(e.head,/сонячне затемнення/);assert.equal(e.when,null);assert.equal(e.image,'eclipse-solar');
});
test('the small thing changes daily and every kind is filled in',()=>{
 for(const lang of ['uk','en']){const seen=[];
  for(let i=0;i<40;i++){const date=shiftDate('2027-01-01',i),x=extra(date,lang,()=>'12:00',CHANNELS[lang].city.timeZone);assert.doesNotMatch(x.text,/undefined|NaN/);assert.doesNotMatch(x.text,TERMS);seen.push(x.kind);assert.ok(x.kind===['card','signs','question','moon'][dayNumber(date)%4]||x.kind==='signs');}
  assert.equal(new Set(seen).size,4);}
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
test("midday opens with the owner's fresh topic, the evening with the nearest event",()=>{
 const now=Date.parse('2027-01-03T11:00:00Z'),own={...row('0000000a','tarot','Why the same card returns','A lead.','2027-01-03T07:55:00.000Z'),key:'approved:same-card'},shower=row('0000000b','astronomy','The meteor shower of 4 January');
 assert.equal(choose([shower,own],state(),now,{events:false}).id,'0000000a');assert.equal(choose([shower,own],state(),now).id,'0000000b');
 assert.equal(choose([own],state(),Date.parse('2027-01-03T07:00:00Z')),null,'not before the site has opened it');
 const topics=state({id:'1',topic:'astronomy'});
 assert.equal(choose([shower,own],topics,now).id,'0000000b','tomorrow’s event does not wait for its category');
 assert.equal(choose([shower,own],topics,now-864e5*1)?.id,'0000000b','the only one left');
});
test('the evening post lists other articles of the day, one from a category, never twice',()=>{
 const at='2027-01-03T08:00:00.000Z',now=Date.parse('2027-01-03T17:00:00Z'),own=(id,topic)=>({...row(id,topic,'Title '+id,'A lead.',at),key:'own:'+id});
 const rows=[own('0000000a','tarot'),own('0000000b','yoga'),own('0000000c','yoga'),own('0000000d','vedic'),own('0000000e','tarot')];
 assert.deepEqual(alsoToday(rows,{posted:[],listed:['0000000d']},now,'0000000a').map(r=>r.id),['0000000b']);
 assert.equal(choose([rows[3]],{posted:[],listed:['0000000d']},now),null);
});
test('article post escapes markup, links to the article and leaves jargon on the site',()=>{
 const a=full(row('0000000a','tarot','Death in a spread')),p=article(a,'uk',[row('0000000b','yoga','Yoga')]);
 assert.match(p.text,/Перший &lt;абзац&gt; &amp; далі\./);assert.match(p.text,/galaxiora\.com\/uk\/news\/nazva-0000000a-0000000a\?utm_source=telegram/);
 assert.match(p.text,/Ще сьогодні на сайті:\n• <a href=/);assert.match(p.card,/major-death\.webp$/);
 a.uk.sections[0].paragraphs=['Починається уттараяна.'];a.links=[{path:'panchanga',label:{uk:'Панчанга дня',en:'Panchanga of the day'}}];
 assert.doesNotMatch(plain(article(a,'uk').text),/уттараяна|Панчанга/);
});
const folder=(...rows)=>{const dir=mkdtempSync(join(tmpdir(),'s-')),news=mkdtempSync(join(tmpdir(),'n-'));mkdirSync(join(news,'articles'));writeFileSync(join(news,'index.json'),JSON.stringify({items:rows}));for(const a of rows)writeFileSync(join(news,'articles',a.id+'.json'),JSON.stringify(a));return {dir,news};};
test('a second run adds nothing, and one failed channel is repeated alone',async()=>{
 const o=folder(full(row('0000000a','yoga','Yoga in 2027'))),calls=[];let broken=true,saves=0;
 const send=async chat=>{calls.push(chat);if(chat===CHANNELS.en.chat&&broken)throw Error('Telegram: down');return 7;};
 const go=()=>run({...o,desk:async()=>[],slot:EVENING,now:NOW,send,render:()=>Buffer.from('x'),log(){},saved(){saves++;}});
 assert.equal(await go(),1);broken=false;assert.equal(await go(),0);assert.equal(await go(),0);
 assert.deepEqual(calls,['@galaxiora_ua','@galaxiora_en','@galaxiora_en']);assert.equal(saves,2,'each post is remembered at once');
});
test('a late run posts what is due, skips what is too late and never posts at night',()=>{
 const at=t=>duty({},Date.parse('2027-01-02T'+t+':00+02:00')).due.map(s=>s.at);
 assert.deepEqual(at('01:46'),[]);assert.deepEqual(at('08:59'),[]);assert.deepEqual(at('09:00'),['09:00']);assert.deepEqual(at('12:29'),['09:00']);assert.deepEqual(at('14:00'),['13:00']);assert.deepEqual(at('18:00'),[]);assert.deepEqual(at('23:40'),[]);
 assert.equal(new Date(duty({},Date.parse('2027-01-02T23:40:00+02:00')).next).toISOString(),'2027-01-03T07:00:00.000Z');
 assert.equal(new Date(duty({},Date.parse('2027-07-02T08:00:00+03:00')).next).toISOString(),'2027-07-02T06:00:00.000Z','summer time');
 assert.deepEqual(duty({'2027-01-02 09:00 uk':1},Date.parse('2027-01-02T09:30:00+02:00')).due.map(s=>s.at),['09:00'],'one channel is still without its post');
 assert.deepEqual(duty({'2027-01-02 evening uk':1,'2027-01-02 evening en':1},Date.parse('2027-01-02T19:01:00+02:00')).due.map(s=>s.at),['19:00'],'records of the old schedule do not count');
});
test('a run on duty waits for the next post and leaves when it is too far',async()=>{
 const rows=['yoga','tarot','vedic'].map((t,i)=>full(row('0000000'+i,t,'Subject '+i+' in 2027'))),o=folder(...rows),sent=[];let t=Date.parse('2027-01-02T10:00:00+02:00'),refreshed=0;
 const go=()=>attend({...o,desk:async()=>[],clock:()=>t,sleep:async ms=>{t+=ms;},send:async(chat,post)=>{sent.push(new Date(t).toISOString().slice(11,16)+chat.slice(-3));return 1;},day:async city=>({...F.tomorrow,date:'2027-01-02',location:city}),render:()=>Buffer.from('x'),refresh(){refreshed++;},log(){}});
 assert.equal(await go(),0);assert.deepEqual(sent,['08:00_ua','08:00_en','11:00_ua','11:00_en']);assert.equal(refreshed,2);
 t=Date.parse('2027-01-02T15:00:00+02:00');assert.equal(await go(),0);assert.deepEqual(sent.slice(4),['17:00_ua','17:00_en']);
 t=Date.parse('2027-01-02T20:00:00+02:00');await go();assert.equal(sent.length,6);
});
test('a post that fails is tried once in a run, and the run goes on',async()=>{
 const o=folder();let t=Date.parse('2027-01-02T10:00:00+02:00'),tries=0;
 assert.equal(await attend({...o,desk:async()=>[],clock:()=>t,sleep:async ms=>{t+=ms;},send:async()=>1,day:async()=>{tries++;throw Error('down');},render:()=>Buffer.from('x'),log(){}}),1);assert.equal(tries,2);
});
test('the token never reaches an error message',async()=>{
 const send=telegram('SECRET',async()=>({status:401,json:async()=>({ok:false,description:'bad SECRET'})}));
 await assert.rejects(send('@x',{text:'t'},Buffer.from('x')),e=>!e.message.includes('SECRET'));
});
test('the workflow can be stopped and runs only from main',()=>{
 const y=read('.github/workflows/telegram-posts.yml');
 assert.match(y,/inputs\.dry \|\| \(github\.ref == 'refs\/heads\/main' && vars\.TELEGRAM_POSTS != 'off'\)/);assert.doesNotMatch(y,/pull_request/);
 assert.match(y,/TELEGRAM_BOT_TOKEN: \$\{\{ !inputs\.dry && secrets/,'a preview never sees the token');assert.match(y,/timeout-minutes: 330/);
});
test('a post written by hand takes the slot in both channels',async()=>{
 for(const [when,x] of Object.entries(SPECIAL)){const [date,at]=when.split(' ');assert.ok(SLOTS.some(s=>s.at===at));assert.ok(Number.isFinite(Date.parse(date)));
  for(const lang of ['uk','en']){const p=special(date,at,lang);assert.ok(plain(p.text).length<=1024);assert.match(p.text,new RegExp('galaxiora\\.com/'+lang+'/'+x.path+'\\?utm_source=telegram'));assert.ok(readFileSync(p.file).length>1000);}}
 const o=folder(full(row('0000000a','astronomy','Look south at midnight on 31 December'))),texts=[];
 const go=()=>run({...o,desk:async()=>[],slot:EVENING,now:Date.parse('2026-12-31T19:00:00+02:00'),send:async(chat,post)=>{texts.push(post.text);return 1;},render:()=>Buffer.from('x'),log(){}});
 assert.equal(await go(),0);await go();assert.equal(texts.length,2);assert.match(texts[0],/Що зараз робить кожен знак/);assert.match(texts[1],/What each sign is doing/);
 assert.equal(special('2027-01-02','19:00','uk'),null);
});
test('on a holiday the evening follows the holiday, not the nearest or newest sky',()=>{
 const sky=row('0000000a','astronomy','At midnight on 31 December look south','Sirius is there.','2026-12-30T15:00:00.000Z'),vow=row('0000000b','self-development','New Year promises: five days, not twelve months');
 const at=Date.parse('2026-12-31T17:00:00Z');
 assert.equal(choose([sky,vow],state(),at).id,'0000000b');assert.equal(choose([sky,vow],state({id:'1',topic:'self-development'}),at).id,'0000000b');
 assert.equal(choose([sky],state(),at).id,'0000000a','without a holiday article the usual order stays');
});

test('the site decides what may be posted: taken down, barred, corrected, one language, no answer',async()=>{
 const base=[row('0000000a','yoga','Yoga in 2027'),row('0000000b','tarot','Tarot in 2027'),row('0000000c','vedic','Temples in 2027')];
 const own={...row('0000000d','tarot','Моя колода','Вступ.','2026-12-30T12:00:00.000Z'),key:'site:0000000d',languages:['uk'],uk:{title:'Моя колода',lead:'Вступ.'},ai:false};
 const desk=[{id:'0000000a',show:false},{id:'0000000b',show:true,telegram:false,row:base[1]},{id:'0000000c',show:true,telegram:true,row:{...base[2],uk:{title:'Виправлено',lead:'Вступ.'}}},{id:'0000000d',show:true,telegram:true,row:own}];
 assert.deepEqual(allowedRows(base,desk).map(r=>r.id).sort(),['0000000c','0000000d']);
 assert.deepEqual(await askDesk(async()=>({status:404})),[]);
 await assert.rejects(askDesk(async()=>{throw Error('offline');},async()=>{}),/none is posted/);
 const o=folder(...base.map(full)),texts={};
 const fromSite=async id=>({...full(desk.find(x=>x.id===id).row),languages:id==='0000000d'?['uk']:undefined});
 const go=extra=>run({...o,slot:MIDDAY,now:NOW,desk:async()=>desk,fromSite,send:async(chat,post)=>{texts[chat]=post.text;return 1;},render:()=>Buffer.from('x'),log(){},...extra});
 assert.equal(await go(),0);
 assert.match(texts['@galaxiora_ua'],/Моя колода|Виправлено/);assert.match(texts['@galaxiora_en'],/Temples in 2027/,'a text in Ukrainian only never goes to the English channel');
 const none=folder(...base.map(full));let sent=0;
 await assert.rejects(run({...none,slot:MIDDAY,now:NOW,desk:async()=>{throw Error('no answer');},send:async()=>{sent++;},render:()=>Buffer.from('x'),log(){}}));assert.equal(sent,0);
});
test('a lost connection is tried again, an unclear answer is not, so nothing is posted twice',async()=>{
 const lost=code=>Object.assign(new TypeError('fetch failed'),{cause:Object.assign(Error('x'),{code})}),fine={json:async()=>({ok:true,result:{message_id:5}})};
 const go=async(...answers)=>{const waits=[];let n=0;const send=telegram('SECRET',async()=>{const a=answers[Math.min(n++,answers.length-1)];if(a instanceof Error)throw a;return a;},async ms=>{waits.push(ms);});
  const out=await send('@x',{text:'t'},Buffer.from('x')).catch(e=>e.message);return {out,n,waits};};
 assert.deepEqual(await go(lost('EAI_AGAIN'),lost('UND_ERR_CONNECT_TIMEOUT'),fine),{out:5,n:3,waits:[5000,20000]});
 assert.deepEqual(await go(lost('ECONNRESET')),{out:'Telegram: TypeError ECONNRESET',n:1,waits:[]});
 assert.equal((await go(lost('ENOTFOUND'))).n,4);
 assert.deepEqual(await go({json:async()=>({ok:false,error_code:429,parameters:{retry_after:7}})},fine),{out:5,n:2,waits:[7000]});
 assert.equal((await go({status:400,json:async()=>({ok:false,error_code:400,description:'Bad Request'})})).n,1);
 const city=CHANNELS.uk.city;let n=0;const day={...F.tomorrow};
 const got=await fetchDay(city,Date.parse(day.date+'T07:00:00Z'),async()=>{if(!n++)throw lost('ECONNRESET');return {ok:true,json:async()=>day};},async()=>{});
 assert.equal(got.date,day.date);assert.equal(n,2);
});
