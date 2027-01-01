import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {TOPICS,cleanUrl,normalize,cluster,pick,theme,publisher,feedRows} from './news-writer/leads.mjs';
import {deflateRawSync} from 'node:zlib';
import {worldIndex,indexRows,unzip,SUBJECT} from './news-writer/world.mjs';
import {allowed,extract} from './news-writer/facts.mjs';
import {rubricBrief,visible} from './news-writer/rubrics.mjs';
import {check,checkOne,numbers,longestRun} from './news-writer/gate.mjs';
import {lint,morphology,echoes} from './news-writer/lint.mjs';
import {SAMPLES,SAMPLE_EN,samplesFor} from './news-writer/samples.mjs';
import {COLUMNS} from './news-writer/columns.mjs';
import {dull as weak,occasions,covered} from './news-writer/topics.mjs';
import {PICTURE} from './news-writer/cards.mjs';
import {TAROT_LIBRARY} from '../apps/web/lib/tarot-meanings.ts';
import {produce,passes,strict,FIT} from './news-writer/desk.mjs';
import {applyPatches,metric,orphans,dedupe} from './news-writer/patch.mjs';
import {ask,prompts,verdict,grounded,QuotaError} from './news-writer/gemini.mjs';
import {run,MAX_CALLS,SPARE_MODEL,PER_DAY,DAY} from './news-writer/run.mjs';
import {packs,free,riddle,same,rate,idea,headline} from './news-writer/ideas.mjs';
import {trim} from './news-writer/store.mjs';
import {valid as approvedOk} from './news-writer/approved.mjs';
import {suggest} from './news-writer/suggest.mjs';
import {review} from './news-writer/review.mjs';
import {timely,validArticle,validRow,autoPath} from '../apps/web/lib/auto-news.ts';
import {shiftDate} from '../apps/web/lib/sky/day-sky.ts';
const ROUTES=new Set(['horoscope','horoscope/vedic','nakshatra','panchanga','tarot','tarot/cards','yoga','astrology/jyotish']);
const now=Date.parse('2026-12-26T12:23:00Z'),temp=t=>{const d=mkdtempSync(join(tmpdir(),'news-'));t.after(()=>rmSync(d,{recursive:true,force:true}));return d;};
const UK='Це спокійна думка про небо, яку легко прочитати без поспіху й перевірити на власному дні. ',EN='This is a calm thought about the sky, worth reading slowly and testing against your own day. ';
let serial=0;
const good=()=>{const n='abcdefghijklmnopqrstuvwxyz',tag=[...String(++serial)].map(c=>n[+c]+n[+c+10]).join('');
 const make=(s,title,lead,h)=>({title,lead,sections:[1,2,3].map(i=>({heading:h+' '+'абв'[i-1],paragraphs:[s.repeat(5).trim()]}))});
 const uk=make(UK,'Тихий захід над містом '+'абвгдежзик'[serial%10].repeat(1+serial%5),'Короткий вступ до статті, який пояснює, що видно над головою. Якщо щось болить, зупиніться.','Розділ');
 const en=make(EN,'Quiet evening '+tag+' sky','A short lead that explains what can be seen overhead and why.','Part');en.sections.forEach((s,i)=>s.heading='Part '+n[i]);
 return {uk,en};};
const lead=(title,host,h=1)=>({url:`https://${host}/a/${title.length}`,title,publishedAt:new Date(now-h*36e5).toISOString()});
test('leads: two publishers with their own words make a story, a reprint does not',()=>{
 const rows=[lead('Webb telescope finds water vapour on nearby exoplanet','a.com'),lead('Water vapour spotted on nearby exoplanet by Webb telescope team','b.org',2),
  lead('Geminid meteor shower dazzles observers across Spain tonight','c.com'),lead('Geminid meteor shower dazzles observers across Spain tonight','d.com')];
 const g=cluster(normalize(rows,'astronomy',now));
 assert.equal(g.length,1);assert.deepEqual(g[0].items.map(i=>i.publisher).sort(),['a.com','b.org']);
 assert.equal(pick(g,[{title:'Other',urls:[g[0].items[0].url]}],now).length,0,'already covered');
});
test('leads: closed subjects, old, foreign and unsafe addresses are dropped',()=>{
 const bad=['Yoga teacher arrested after studio dispute in city','Your daily horoscope for Friday and the weekend','Meditation cures anxiety, says new wellness brand'].map((t,i)=>lead(t,`x${i}.com`));
 assert.equal(normalize([...bad,lead('A perfectly normal yoga festival opens in Lisbon','ok.com',100)],'yoga',now).length,0);
 for(const u of ['javascript:alert(1)','http://127.0.0.1/a','https://user:pw@a.com/','https://a.com:8443/x','file:///etc/passwd','http://localhost/'])assert.equal(cleanUrl(u),null,u);
 assert.equal(cleanUrl('http://a.com/x?utm_source=q&id=2#z'),'https://a.com/x?id=2');
 assert.equal(publisher('https://www.news.bbc.co.uk/a'),'bbc.co.uk');
});
test('leads: one event told in other words is one story, a covered event does not return',()=>{
 const g=cluster(normalize([lead('First Direct Radio Signal From an Exoplanet Detected 64 Light-Years Away','a.com'),lead('Astronomers Have Detected Radio Signals Coming Directly From an Exoplanet','b.org',2)],'astronomy',now));
 assert.equal(g.length,1);const towns=['Christmas Eve supermoon is the closest of the decade','Supermoon on Christmas Eve raises tides in Wales','Rare Christmas Eve supermoon explained by astronomers'].map((t,i)=>lead(t,`t${i}.com`,i+1));
 const moon=cluster(normalize(towns,'astronomy',now));assert.ok(moon.length&&theme(moon[0]).includes('supermoon'));
 assert.equal(pick(moon,[{title:'The Christmas Eve supermoon was the closest of 2026',urls:[]}],now).length,0);assert.equal(pick(g,[{title:'The Christmas supermoon',urls:[]}],now).length,1);
});
test('world index: files are unpacked, only our subjects are kept, a missing file is not a failure of the run',async()=>{
 const row=(url,title)=>['20261227T1-1','20261227101500','1','x',url,...Array(21).fill(''),'<PAGE_TITLE>'+title+'</PAGE_TITLE>'].join('\t');
 const tsv=[row('https://a.com/1','Hubble sees a comet break apart &amp; fade | Daily News'),row('https://b.com/2','CM Yogi Adityanath opens yoga day'),row('https://c.com/3','Local bakery wins a prize for bread'),row('https://d.com/4','Tarot horoscope reading for each zodiac sign'),row('https://nerdist.com/5','Everything we know about Supernova so far'),row('https://e.com/6','Everything we know about Godzilla x Kong: Supernova'),'broken'].join('\n');
 const rows=indexRows(tsv);assert.deepEqual(rows,[{url:'https://a.com/1',title:'Hubble sees a comet break apart & fade',publishedAt:'2026-12-27T10:15:00Z'}]);assert.ok(SUBJECT.astronomy.test(rows[0].title));
 const name=Buffer.from('f.csv'),body=deflateRawSync(Buffer.from(tsv)),local=Buffer.alloc(30),dir=Buffer.alloc(46),end=Buffer.alloc(22);
 local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(name.length,26);dir.writeUInt32LE(0x02014b50,0);dir.writeUInt32LE(body.length,20);dir.writeUInt16LE(name.length,28);
 end.writeUInt32LE(0x06054b50,0);end.writeUInt32LE(30+name.length+body.length,16);const zip=Buffer.concat([local,name,body,dir,name,end]);
 assert.equal(unzip(zip).toString(),tsv);assert.throws(()=>unzip(Buffer.from('x'.repeat(60))));
 let n=0;const seen=await worldIndex(now,{hours:1,log:()=>{},fetcher:async u=>{assert.match(u,/^https:.*\/\d{14}\.gkg\.csv\.zip$/);return n++===1?{ok:false,status:404}:{ok:true,arrayBuffer:async()=>zip};}});
 assert.equal(n,4);assert.equal(seen.length,3);
});
test('facts: robots.txt is obeyed and only readable paragraphs are taken',()=>{
 const r='User-agent: *\nDisallow: /private\nAllow: /private/open\n\nUser-agent: OtherBot\nDisallow: /';
 assert.equal(allowed(r,'/news/a'),true);assert.equal(allowed(r,'/private/a'),false);assert.equal(allowed(r,'/private/open/a'),true);
 assert.equal(allowed('User-agent: GalaxioraNewsBot\nDisallow: /','/a'),false);assert.equal(allowed('','/a'),true);
 const text=extract('<nav><p>'+'menu '.repeat(20)+'</p></nav><article><p>'+'Fact &amp; detail. '.repeat(6)+'</p><script>bad()</script><p>Subscribe to our newsletter for more of these long updates every single week</p></article>');
 assert.match(text,/Fact & detail/);assert.doesNotMatch(text,/menu|Subscribe|bad\(/);
});
test('rubrics: 60 days of briefs exist for every topic, differ twice a day and stay small',()=>{
 for(let i=0;i<60;i++){const d=shiftDate('2026-12-26',i);
  for(const t of TOPICS){const [a,b]=[rubricBrief(t,d,0),rubricBrief(t,d,1)];
   assert.notEqual(a.facts,b.facts,t+d);assert.notEqual(a.key,b.key);
   for(const x of [a,b]){assert.ok(x.facts.length>150&&x.facts.length<5200,t+' '+x.facts.length);assert.doesNotMatch(x.facts,/undefined|NaN|\[object/);assert.ok(x.links.every(l=>/^[a-z0-9/-]+$/.test(l.path)));}}}
 assert.equal(visible('2026-12-26').find(p=>p.body==='Venus').when,'morning');
});
test('gate: a clean draft passes; invented numbers, copying, promises and Russian do not',()=>{
 const brief={kind:'news',topic:'astronomy',facts:'In 2027 the comet passes at 1.300 km',sourceTexts:[]};
 assert.deepEqual(check(good(),brief),[]);
 const change=f=>{const d=good();f(d);return check(d,brief,[]).join('|');};
 assert.match(change(d=>d.en.sections[0].paragraphs[0]+=' It weighs 845 tons.'),/numbers absent.*845/);
 assert.equal(change(d=>d.en.sections[0].paragraphs[0]+=' In 2027 it passes at 1,300 km.'),'');
 assert.match(change(d=>d.uk.sections[0].paragraphs[0]+=' Это точно станется, мы.'),/Russian/);
 assert.match(change(d=>d.uk.sections[0].paragraphs[0]+=' Чи знаєш ти це?'),/ви/);
 assert.match(change(d=>d.en.lead+=' We guarantee love.'),/promise/);
 assert.match(change(d=>d.en.lead+=' See https://x.com'),/link/);
 assert.match(change(d=>d.en.sections[1].paragraphs[0]+=' Then Marcus Aurelius met Jane Goodall there.'),/names absent/);
 assert.match(change(d=>{d.en.sections=[];}),/structure/);assert.deepEqual(check(null,brief),['uk: wrong structure','en: wrong structure']);
 const d=good();assert.match(check(d,{...brief,sourceTexts:['x '+d.en.sections[0].paragraphs[0]]}).join(),/repeat a source/);
 assert.match(check(d,brief,[{title:d.en.title}]).join(),/title repeats/);
 assert.equal(longestRun('a b c d e','z b c d y'),3);assert.deepEqual(numbers('13,42 і 1 300, 07 та 5'),['1342','1300','7']);
});
test('leads: feeds are read as data and one publisher is not yet a story',()=>{
 const at=new Date(now-36e5).toUTCString(),xml=`<rss><channel><item><title><![CDATA[Hubble captures a new planet&#039;s nebula in &amp; around Orion]]></title><link>https://www.nasa.gov/a</link><pubDate>${at}</pubDate></item><item><title>Agency opens a new office building for its staff</title><link>https://www.nasa.gov/b</link><pubDate>${at}</pubDate></item></channel></rss>`;
 const rows=feedRows(xml);assert.deepEqual(rows.map(r=>[r.url,r.title]),[['https://www.nasa.gov/a','Hubble captures a new planet’s nebula in & around Orion']]);
 assert.equal(cluster(normalize(rows,'astronomy',now)).length,0);
 assert.equal(cluster(normalize([...rows,lead('New nebula around a planet in Orion seen by Hubble team','phys.org')],'astronomy',now)).length,1);
});
test('desk: the owner’s good texts pass, the drafts he disliked do not',()=>{
 // The common CI has no Ukrainian dictionary: there the broken cases go unnoticed and the sum is lower.
 const dictionary=!!morphology('у неділя','')?.length;
 for(const [k,a] of Object.entries(SAMPLES)){const r=lint(a,'uk');assert.ok(r.cost<=2,k+': '+r.notes.join('; '));}
 assert.ok(lint(SAMPLE_EN,'en').cost<=2);
 for(const d of JSON.parse(readFileSync(new URL('./news-writer/rejected-drafts.json',import.meta.url),'utf8')))assert.ok(lint(d.uk,'uk').cost>(dictionary?4:2),d.id);
});
test('desk: machine habits are named with a quotation',()=>{
 const with_=(k,line)=>{const a=structuredClone(k==='uk'?SAMPLES.yoga:SAMPLE_EN);a.sections[0].paragraphs[0]+=' '+line;return lint(a,k,{words:()=>[],day:{uk:'26 грудня',en:'26 December'}}).notes.join('|');};
 for(const [line,re] of [['Це не просто поза, а розмова з тілом.',/«не просто поза, а»/],['Варто пам’ятати про подих.',/повчання/],['Поруч стоїть чашка чаю.',/декорація/],['Планету знайшли у дві тисячі дев’ятнадцятому році.',/цифрами/],['Сьогодні спробуйте ще.',/26 грудня/],['Ця поза відкриває нові грані життя.',/роздування/]])assert.match(with_('uk',line),re);
 assert.match(with_('en','It’s not a photo, it’s a journey.'),/say Y/);
 const candle=structuredClone(SAMPLES.yoga);candle.lead+=' Поставте свічку.';assert.equal(lint(candle,'uk',{words:()=>[],facts:'Погляд на свічку'}).notes.some(n=>/декорація/.test(n)),false,'words from the facts are allowed');
 assert.match(echoes(SAMPLES.yoga,'uk',[SAMPLES.yoga]).map(x=>x.note).join('|'),/так само починається[\s\S]*вже були/);
});
test('desk: Ukrainian cases and agreement',t=>{
 const found=morphology('День припадає на неділя. Наступний крокі прості. Планета у тісному обіймах зорі. Користь оточуючим.','');
 if(!found){assert.ok(!process.env.REQUIRE_DICTIONARY,'dictionary is required here');return t.skip('pymorphy3 is not installed');}
 assert.deepEqual(found.map(x=>x.kind+':'+x.quote),['case:на неділя','agreement:Наступний крокі','agreement:тісному обіймах','nonstandard:оточуючим'].sort((a,b)=>found.findIndex(x=>a.endsWith(x.quote))-found.findIndex(x=>b.endsWith(x.quote))));
 for(const a of Object.values(SAMPLES))assert.deepEqual(morphology([a.title,a.lead,...a.sections.flatMap(s=>[s.heading,...s.paragraphs])].join('\n'),''),[]);
});
/** Meaningless but well-behaved text: new words every time, sentences of different length. */
let seed=1;const rnd=n=>{seed=(seed*48271)%2147483647;return seed%n;};
const text=(k,n)=>{const v=k==='uk'?['ба','ку','ли','мо','не','по','ру','со','та','жи']:['ba','cu','li','mo','ne','po','ru','so','ta','zi'],w=()=>Array.from({length:3},()=>v[rnd(10)]).join('');return Array.from({length:n},()=>{const s=Array.from({length:3+rnd(15)},w).join(' ');return s[0].toUpperCase()+s.slice(1)+'.';}).join(' ');};
const piece=k=>({title:text(k,1).slice(0,60).padEnd(20,k==='uk'?'о':'o'),lead:text(k,3).slice(0,200).padEnd(60,k==='uk'?'о':'o')+(k==='uk'?' Болить, зупиніться.':''),sections:[2,1,1].map(n=>({heading:text(k,1).slice(0,24).padEnd(8,k==='uk'?'о':'o'),paragraphs:Array.from({length:n},()=>text(k,7))}))});
/** An obedient author: the headline of an event names it. */
const named=(a,k,brief)=>{const w=brief?.name&&'Венера Меркурій Марс Юпітер Сатурн Повня Молодик Екадаші Venus Mercury Mars Jupiter Saturn Ekadashi'.split(' ').concat('Full Moon','New Moon').find(x=>brief.name[k].test(x));return w?{...a,title:w+': '+a.title}:a;};
const praise={claims:[],weak:[],concrete:8,useful:8,natural:8,fresh:8};
const reader={open:args=>({marks:args[0].map((_,i)=>({n:i+1,clear:9,open:8}))}),honest:args=>({marks:args[1].map((_,i)=>({n:i+1,honest:9}))}),titles:()=>({titles:[]}),ideas:args=>({ideas:args[1].map((_,i)=>({pack:i+1,title:text('uk',1).slice(0,60).padEnd(20,'о'),angle:'Поясніть.'}))})};
const roles=(over={})=>async(role,args)=>{const f=over[role]||reader[role];return {value:f?await f(args):role==='judge'?praise:role.startsWith('patch')?{changes:[]}:named(piece(role==='english'?'en':'uk'),role==='english'?'en':'uk',args[0]),tokens:100};};
const desk=(over,brief=rubricBrief('tarot','2026-12-26'))=>{const log=[],r=roles(over);return produce(brief,{call:async(role,args)=>{log.push(role);return (await r(role,args)).value;},words:()=>[],samples:samplesFor('tarot',1)}).then(out=>({...out,log}));};
const junk='Енергія, гармонія, баланс, унікальна глибина внутрішнього простору і справжній сенс.',dull=()=>{const a=piece('uk');a.sections[0].paragraphs[1]+=' '+junk;return a;};
test('desk: sentences are mended in place and nothing else moves',()=>{
 const a=structuredClone(SAMPLES.yoga),r=applyPatches(a,[{quote:"Долоні з'єднайте перед грудьми.",text:'Складіть долоні.'},{quote:'Заболіло коліно чи щиколотка',text:''},{quote:'такого речення тут немає',text:'x'},{quote:'Як вийти',text:'Вихід із пози'},null]);
 assert.equal(r.done,3);assert.match(r.article.sections[0].paragraphs[1],/^Складіть долоні\. Погляд/);assert.doesNotMatch(r.article.sections[1].paragraphs[1],/Заболіло|зупиніться/);assert.match(r.article.sections[1].paragraphs[1],/^Якщо паморочиться голова.*підлоги\.$/);
 assert.equal(r.article.sections[2].heading,'Вихід із пози');assert.deepEqual(a,SAMPLES.yoga,'the original stays');
 assert.equal(applyPatches(a,[{quote:a.sections[2].paragraphs[0],text:''}]).article.sections.length,2);
 assert.equal(applyPatches(a,'nonsense').done,0);
});
test('facts: American units come with metric ones',()=>{
 const m=metric('It climbed 3 miles with a 7-foot arm and travelled 1.5 million miles at 32°F.');
 assert.match(m,/3 miles = 4,8 км \(4\.8 km\)/);assert.match(m,/7-foot = 2,1 м/);assert.match(m,/= 2,4 млн км/);assert.match(m,/= 0 °C/);assert.equal(metric('no units here'),'');
});
test('desk: the best of several drafts goes on, weak sentences are replaced, hopeless texts are dropped',async()=>{
 const ok=await desk({});assert.ok(ok.draft,ok.problems.join());assert.deepEqual(ok.log.slice(-2),['judge','english']);
 let n=0;const second=await desk({write:()=>n++?piece('uk'):dull()});assert.ok(second.draft);assert.ok(!second.log.includes('patch'),'the clean second draft wins');
 const fixed=await desk({write:dull,patch:()=>({changes:[{quote:junk,text:''}]})});assert.ok(fixed.draft,fixed.problems.join());assert.equal(fixed.log.filter(x=>x==='write').length,3);assert.equal(fixed.log.filter(x=>x==='patch').length,1);
 const never=await desk({write:dull});assert.equal(never.draft,null);assert.ok(!never.log.includes('judge'));assert.match(never.problems.join(),/порожнє слово/);assert.ok(never.rejected);
});
test('desk: false claims are cut out by code, advice stays, invented quotations are ignored',async()=>{
 let shown;const lie=args=>{shown=args[1].sections[0].paragraphs[0].split('. ')[0];return {...praise,claims:[{quote:shown,kind:'fact',text:''}]};};
 const cut=await desk({judge:lie});assert.ok(cut.draft,cut.problems.join());assert.ok(!JSON.stringify(cut.draft.uk).includes(shown));assert.equal(cut.log.filter(x=>x==='judge').length,1);
 const advice=await desk({judge:args=>({...praise,claims:[{quote:args[1].lead.slice(0,40),kind:'advice',text:''}]})});assert.ok(advice.draft);
 const ghost=await desk({judge:()=>({...praise,claims:[{quote:'цього речення в тексті немає',kind:'fact',text:''}]})});assert.ok(ghost.draft);
 const low=await desk({judge:()=>({...praise,natural:4})});assert.equal(low.draft,null);assert.match(low.problems.join(),/critic 8\/8\/4\/8/);
 assert.equal((await desk({judge:()=>null})).draft,null);assert.equal(verdict(null,piece('uk')),null);assert.ok(passes([6,6,6,5]));assert.ok(!passes([9,9,9,4]));assert.ok(!passes([6,6,5,5]));
});
test('desk: the same thing said twice is said once',()=>{
 const a={title:'t',lead:'l',sections:[{heading:'h',paragraphs:['Рука може бігти попереду голосу. Якщо рука біжить попереду голосу, сповільніть рух пальців. Коло триває десять хвилин.','У професійних справах це навчання, сертифікація та служба у великій організації. У роботі це навчання, сертифікація та робота у великій організації.']}]};
 const b=dedupe(a).sections[0].paragraphs;assert.ok(!b[0].startsWith('Рука може'));assert.match(b[0],/десять хвилин/);assert.equal(b[1].split('. ').length,1);
 for(const x of COLUMNS)for(const k of ['uk','en'])assert.deepEqual(dedupe(x[k]),x[k],x.id+' '+k);
});
test('desk: a cut leaves no orphan, true details are not called inventions, «ти» is noticed',t=>{
 const a={title:'',lead:'',sections:[{heading:'',paragraphs:['Оріон сходить на південному сході. Пояс із трьох зірок допомагає впізнати це сузір’я. Нижче сяє Сіріус.']}]},b=structuredClone(a);
 b.sections[0].paragraphs[0]=b.sections[0].paragraphs[0].split('. ').slice(1).join('. ');
 assert.equal(orphans(a,b).length,1);assert.match(orphans(a,b)[0].left,/це сузір/);assert.equal(orphans(a,a).length,0);
 const facts=rubricBrief('tarot','2026-12-26').facts;assert.ok(grounded('Чотири палиці прикрашено гірляндою квітів, двоє підносять букети.',facts));
 assert.ok(!grounded('Це сталося 1743 року, коли двоє підносять букети квітів.',facts));assert.ok(!grounded('Стародавні єгиптяни малювали таку браму на стінах гробниць.',facts));
 for(let i=0;i<30;i++){const d=shiftDate('2026-12-26',i);assert.doesNotMatch(rubricBrief('vedic',d).facts,/Nakshatra/);}
 const m=morphology('Якщо незручно, обери режим без пауз.','');if(!m)return process.env.REQUIRE_DICTIONARY?assert.fail('no dictionary'):t.skip();
 assert.deepEqual(m,[{kind:'informal',quote:'обери'}]);assert.deepEqual(morphology('Оберіть режим і зробіть паузу. Мета проста, вода тепла.',''),[]);
});
test('model: rules, sample and forms reach the model, the key does not reach the body',async()=>{
 const brief=rubricBrief('tarot','2026-12-26'),samples=samplesFor('tarot',3);let seen;
 const reply=(status,body)=>async(u,o)=>{seen={u,o};return {status,ok:status===200,json:async()=>body};};
 const out=await ask('write',[brief,{form:'FORM-X',titles:['Old title'],samples}],{key:'TEST-KEY',model:'m',fetcher:reply(200,{candidates:[{content:{parts:[{text:'{"title":"x"}'}]}}],usageMetadata:{totalTokenCount:4100}})});
 assert.deepEqual(out,{value:{title:'x'},tokens:4100});assert.doesNotMatch(seen.u+seen.o.body,/TEST-KEY/);assert.equal(seen.o.headers['x-goog-api-key'],'TEST-KEY');
 for(const re of [/Правила редакції/,/FORM-X/,/Old title/,/ЗРАЗКИ ТОНУ/,/ФАКТИ/])assert.match(seen.o.body,re);
 for(const topic of TOPICS)for(let i=0;i<9;i++){const two=samplesFor(topic,i);assert.equal(new Set(two).size,2);assert.ok(two.every(x=>x&&x!==SAMPLES[topic]));}
 await assert.rejects(ask('write',[brief,{}],{key:'k',model:'m',fetcher:reply(429,{})}),QuotaError);
 assert.match(prompts.patch(brief,piece('uk'),['зауваження-1']),/зауваження-1/);
 for(const f of ['run','gemini','store','desk'])assert.doesNotMatch(readFileSync(new URL('./news-writer/'+f+'.mjs',import.meta.url),'utf8'),/log\([^)]*(\$\{key|\bkey[,)])/);
});
const facts='The Moon crosses one star a day. '.repeat(8);
const topicOf=(topic,i=0,more={})=>({id:topic+'-'+i,topic,title:'An approved topic about '+topic,facts,...more});
/** The owner's list as it lies in the news-data branch. */
const listed=(dir,items,more={})=>{writeFileSync(join(dir,'approved.json'),JSON.stringify({v:1,...more,items}));return dir;};
const everyday=TOPICS.map(t=>topicOf(t));
const report=topicOf('astronomy',1,{facts:undefined,sources:['a.com','b.org'].map(h=>({title:'Water vapour found on a nearby exoplanet',publisher:h,url:'https://'+h+'/a',publishedAt:'2026-12-25T10:00:00Z'}))});
const fake={read:async u=>'Report from '+u+'. '+'The team described the result in a public note. '.repeat(8),asker:roles(),words:()=>[],pause:0,log:()=>{},leads:async()=>[]};
test('topics: a report needs substance; forecasts, town notices, galleries and guides for elsewhere do not pass',()=>{
 const no={astrology:['Free Will Astrology: Week of Dec. 30','The Last Word in Astrology: TUESDAY, DECEMBER 29, 2026'],yoga:['Free Yoga Classes Start January 7th at St. Cloud COP House','Free yoga classes start Jan. 10 at Lake Eola Park','Yoga brings calm to the new year'],
  tarot:['January 2027 Tarot Horoscope: Love, Career, Finance & Health Predictions for All Zodiac Signs','2027 Forecast Tarot Reading'],
  astronomy:['Stunning supermoon lights up Christmas Eve sky','Quadrantid meteor shower 2027: Best way to see shooting stars in Ireland',"The Quadrantid meteor shower is happening now. Here's how to see it"]};
 const yes={astronomy:['First Direct Radio Signal From an Exoplanet Detected 64 Light-Years Away','NASA’s Curiosity Mars Rover Becomes Longest-Operating Surface Mission','Webb Telescope Brings Hidden Stars to Light','First photograph of a planet being born','Hubble confirms a new class of exoplanets'],
  tarot:['Oldest Tarot deck goes on display at a museum in Milan'],vedic:['Scholars restore a Sanskrit manuscript found in Kerala']};
 for(const [t,list] of Object.entries(no))for(const x of list){assert.ok(weak(x,t),x);assert.equal(normalize([lead(x,'a.com')],t,now).length,0,x);}
 for(const [t,list] of Object.entries(yes))for(const x of list){assert.equal(weak(x,t),null,x);assert.equal(normalize([lead(x,'a.com')],t,now).length,1,x);}
});
test('topics: the same event under a new headline is not written again for three weeks',()=>{
 const at=new Date(now-3*864e5).toISOString(),old=(title,text='')=>[{title,lead:text,urls:[],at}];
 const hebe=cluster(normalize([lead('Hebe galaxy gives a glimpse of the earliest stars','a.com'),lead('Webb finds the earliest stars in the Hebe galaxy','b.org',2)],'astronomy',now));assert.equal(hebe.length,1);
 assert.equal(pick(hebe,old('James Webb telescope finds the earliest stars','Traces were spotted in the Hebe system.'),now).length,0);
 assert.equal(pick(hebe,old('A planet speaks on the radio for the first time'),now).length,1);
 assert.equal(pick(hebe,[{...old('x','The Hebe system.')[0],at:new Date(now-30*864e5).toISOString()}],now).length,1);
 const shower=cluster(normalize([lead('First major meteor shower of 2027 is coming next week','a.com'),lead('Major meteor shower to open the year 2027, says NASA','b.org',2)],'astronomy',now));assert.equal(shower.length,1);
 assert.equal(pick(shower,old('The Quadrantids: the first shooting stars of the year'),now).length,0);
});
test('topics: columns appear only for a near event, on its true day',()=>{
 const year=Array.from({length:365},(_,i)=>shiftDate('2026-12-26',i)),found={};
 for(const t of TOPICS){const items=[];
  for(const d of year){const at=Date.parse(d+'T10:00:00Z');for(const o of occasions(t,d)){
   assert.ok(o.date>=d&&o.date<=shiftDate(d,3),o.key);assert.match(o.key,/^[a-z]+:[a-z0-9-]+:\d{4}-\d\d-\d\d$/);
   if(covered(o,items,at))continue;items.push({key:o.key,publishedAt:new Date(at).toISOString()});
   const b=rubricBrief(t,d,0,o);assert.equal(b.key,o.key);assert.ok(b.facts.includes(o.why));assert.doesNotMatch(b.facts,/undefined|NaN/);
  }}
  found[t]=items.map(i=>i.key);}
 for(const t of ['tarot','yoga','meditation','self-development'])assert.equal(found[t].length,0,t);
 for(const t of ['astrology','jyotish','vedic','astronomy'])assert.ok(found[t].length>=10&&found[t].length<=60,t+' '+found[t].length);
 // Venus enters tropical Sagittarius on 7 January; New Moon at 22:24 the same evening.
 assert.ok(found.astrology.includes('astrology:venus-9:2027-01-07'));assert.ok(found.jyotish.includes('jyotish:lunation:2027-01-07'));
 assert.match(rubricBrief('astrology','2027-01-05',0,occasions('astrology','2027-01-05')[0]).facts,/Sagittarius/);
});
test('gate: the headline of an event names the event, a riddle does not pass',()=>{
 const why=occasions('astrology','2027-01-05')[0],brief={...rubricBrief('astrology','2027-01-05',0,why),facts:'In 2027'};
 const say=(uk,en)=>{const d=good();d.uk.title=uk;d.en.title=en;return check(d,brief).join('|');};
 assert.equal(say('Венера переходить у Стрільця: що зміниться','Venus moves into Sagittarius: what changes'),'');
 assert.match(say('Перлина на долоні небесного зодчого','Venus moves into Sagittarius: what changes'),/uk: the title .* does not name the event/);
 assert.match(say('Венера переходить у Стрільця: що зміниться','A pearl in the palm of the builder'),/en: the title/);
});
const index=dir=>JSON.parse(readFileSync(join(dir,'index.json'),'utf8')).items;
test('run: the owner’s topics go first and keep his headline; other categories get the robot’s own choice',async t=>{
 const dir=listed(temp(t),[topicOf('tarot',0,{title:'Чи можна ворожити самому собі на Таро'}),topicOf('tarot',1),report,topicOf('tarot')]),opt={key:'k',model:'m',now,...fake,dir};
 const a=await run(opt),one=index(dir);assert.deepEqual(a.waiting,['tarot-1'],'one article per category a run');assert.equal(one.length,8);assert.deepEqual(a.quiet,[]);
 assert.equal(one.find(i=>i.topic==='tarot').uk.title,'Чи можна ворожити самому собі на Таро');assert.equal(one.filter(i=>i.key.startsWith('approved:')).length,2);
 assert.ok(one.every(i=>i.status==='live'&&i.indexable===false),'on the site, not in Google');assert.ok(one.every(timely));assert.ok(one.every(r=>validRow(r,now)));
 const news=one.find(i=>i.kind==='news');assert.equal(news.key,'approved:astronomy-1');assert.doesNotMatch(readFileSync(join(dir,'articles',news.id+'.json'),'utf8'),/public note/,'source text is not stored');
 const b=await run({...opt,now:now+6e6}),two=index(dir);assert.deepEqual(b.waiting,[]);assert.equal(two.length,DAY);assert.ok(TOPICS.every(x=>two.filter(i=>i.topic===x).length<=PER_DAY));
 assert.equal((await run({...opt,now:now+7e6})).calls,b.calls,'the day is full');assert.equal(new Set(two.map(i=>i.key)).size,DAY);
 assert.match(readFileSync(join(dir,'README.md'),'utf8'),/Автоматичні статті/);
});
test('run: `own` stops the robot’s own choice, a broken list stops everything, a trial publishes nothing',async t=>{
 const opt={key:'k',model:'m',now,...fake},closed={...opt,asker:async()=>{throw Error('no request may be made');}};
 const set=(dir,v)=>{writeFileSync(join(dir,'approved.json'),typeof v==='string'?v:JSON.stringify(v));return dir;};
 for(const v of [{v:1,own:'off',items:[]},{v:1,own:'stop',items:[]},'{oops','null',{v:1,own:'off',items:[{...topicOf('tarot'),topic:'politics'},{...topicOf('yoga'),facts:'short'},{...topicOf('yoga'),id:'../x'}]}]){
  const out=await run({...closed,dir:set(temp(t),v)});assert.equal(out.calls,0);assert.equal(out.own,'off');assert.deepEqual(out.waiting,[]);
 }
 const off=set(temp(t),{v:1,own:'off',items:[topicOf('tarot')]});await run({...opt,dir:off});assert.deepEqual(index(off).map(i=>i.status),['live'],'the owner’s topic still goes out');
 const draft=set(temp(t),{v:1,own:'draft',items:[topicOf('tarot')]});await run({...opt,dir:draft});assert.equal(index(draft).filter(i=>i.status==='live').length,1);assert.equal(index(draft).length,8);
 const news=set(temp(t),{v:1,own:'news',items:[topicOf('tarot')]});await run({...opt,dir:news});assert.ok(index(news).filter(i=>i.key.startsWith('own:')).every(i=>i.status==='preview'));assert.ok(index(news).filter(i=>!i.key.startsWith('own:')).every(i=>i.status==='live'));
 const trial=set(temp(t),{v:1,items:[topicOf('tarot'),topicOf('yoga',0,{publishAt:'2027-01-05T07:55:00Z'})]});await run({...opt,dir:trial,mode:'draft'});assert.ok(index(trial).length>=8&&index(trial).every(i=>i.status==='preview'));
 const alone=set(temp(t),{v:1,own:'off',items:[topicOf('tarot')]});await run({...opt,dir:alone,mode:'own'});assert.ok(index(alone).length===8&&index(alone).every(i=>i.status==='preview'&&!i.key.startsWith('approved:')));
});
test('run: the robot’s own article needs higher marks and a headline a stranger would open',async t=>{
 assert.ok(strict([7,6,6,6])&&!strict([6,6,6,6])&&!strict([9,9,9,5]));
 const go=async over=>{const dir=temp(t);const out=await run({dir,key:'k',model:'m',now,...fake,asker:roles(over)});return {out,rows:index(dir),dir};};
 assert.equal((await go({judge:()=>({...praise,concrete:6,useful:6,natural:6,fresh:6})})).rows.length,0,'good enough for an approved topic, not for the robot’s own');
 const dull=await go({open:args=>({marks:args[0].map((_,i)=>({n:i+1,clear:9,open:5}))})});assert.equal(dull.rows.length,0);
 const swap=await go({titles:()=>({titles:[{uk:'Чому вам знову випадає та сама карта',en:'Why the same card keeps coming back to you'}]}),open:args=>({marks:args[0].map((x,i)=>({n:i+1,clear:9,open:/та сама карта/.test(x)?10:8}))})});
 assert.equal(swap.rows.filter(r=>r.uk.title==='Чому вам знову випадає та сама карта').length,1,'the best headline wins, once');
 const loud=await go({honest:args=>({marks:args[1].map((_,i)=>({n:i+1,honest:5}))})});assert.equal(loud.rows.length,0,'a headline that promises too much stops the article');
});
test('gate: a text cut to pieces is not printed',()=>{
 const a=good().uk,brief={topic:'tarot',kind:'rubric',facts:'',sourceTexts:[]};assert.ok(!checkOne(a,'uk',brief).join().includes('pieces'));
 a.sections=[1,2,3].map(i=>({heading:'Розділ '+'абв'[i-1],paragraphs:['Людина рано дорослішає й тонко відчуває справедливість у всьому.']}));assert.match(checkOne(a,'uk',brief).join(),/cut to pieces/);
});
test('ideas: facts come from our pages, a pack rests, riddles and repeated headlines do not pass',async()=>{
 for(const topic of TOPICS){const all=packs(topic,'2026-12-26');assert.equal(new Set(all.map(p=>p.id)).size,all.length);
  for(const p of all){assert.match(p.id,/^[a-z0-9-]+$/);assert.ok(p.facts.length>=150&&p.links.length,p.id);assert.doesNotMatch(p.facts,/undefined|NaN|\[object/);assert.ok(p.links.every(l=>/^[a-z0-9/-]{1,120}$/.test(l.path)),p.id);}
  const first=free(topic,'2026-12-26',{},now)[0],key='own:'+topic+':'+first.id;
  assert.ok(!free(topic,'2026-12-26',{[key]:new Date(now-864e5).toISOString()},now,99).some(p=>p.id===first.id));assert.ok(free(topic,'2026-12-26',{[key]:new Date(now-50*864e5).toISOString()},now,99).some(p=>p.id===first.id));}
 assert.ok(riddle('Десята тітхі та суддя Яма'));assert.ok(!riddle('Екадаші, день посту: навіщо він двічі на місяць'));assert.ok(!riddle('Чому ранки в січні такі темні'));
 assert.ok(same('Чому вам знову випадає та сама карта Таро?',['Чому вам знову випадає та сама карта']));assert.ok(!same('Що подарувати Козорогу',['Чому вам знову випадає та сама карта']));
 assert.deepEqual(await rate(['a','b'],async()=>({marks:[{n:1,clear:9,open:4},{n:7,clear:9,open:9}]})),[4,0]);
 const call=async(role,args)=>(await roles({ideas:()=>({ideas:[{pack:9,title:'Чому кіт сидить на колоді карт',angle:''},{pack:1,title:'Тітхі дня та її богиня Гаурі',angle:''}]})})(role,args)).value;
 assert.equal(await idea('tarot','2026-12-26',{call,now}),null,'an unknown pack and a riddle leave nothing');
 const text=good();assert.equal(await headline(text,{topic:'tarot',kind:'rubric',facts:'',sourceTexts:[]},{call:async role=>role==='open'?{marks:[]}:{titles:null}}),null);
});
test('store: the index keeps what the owner chose and lets old previews go first',()=>{
 const row=(n,status,more={})=>({id:String(n),status,indexable:false,publishedAt:'2026-12-'+String(10+n),key:'own:x',...more});
 const rows=[row(9,'preview'),row(8,'live'),row(7,'live'),row(1,'live',{key:'approved:a'}),row(0,'live',{indexable:true})];
 assert.deepEqual(trim(rows,3).map(r=>r.id),['8','1','0']);assert.equal(trim(rows,9),rows);
});
test('run: an article with a date appears on the site by itself at that time',async t=>{
 const at='2026-12-30T07:00:00.000Z',dir=listed(temp(t),[topicOf('yoga',0,{publishAt:at,link:['yoga','Практики','Practices']})]);await run({dir,key:'k',model:'m',now,...fake});
 const row=JSON.parse(readFileSync(join(dir,'index.json'),'utf8')).items[0],a=JSON.parse(readFileSync(join(dir,'articles',row.id+'.json'),'utf8'));
 assert.equal(row.status,'live');assert.equal(row.publishedAt,at);assert.equal(a.links[0].path,'yoga');
 assert.equal(validRow(row,now),false,'too early');assert.ok(validArticle(a,Date.parse(at)));
});
test('run: a topic the models fail three times waits for a person, the daily limit holds, a closed key stops at once',async t=>{
 const dir=listed(temp(t),[topicOf('tarot')],{own:'off'}),opt={dir,key:'k',model:'m',now,...fake,asker:async()=>({value:{},tokens:10})};
 await run(opt);await run(opt);const third=await run(opt),calls=third.calls;assert.deepEqual(third.byHand,['tarot-0']);
 assert.equal((await run(opt)).calls,calls,'no more requests for it');
 const many=await run({...opt,dir:listed(temp(t),Array.from({length:200},(_,i)=>topicOf('yoga',i)))});assert.ok(many.calls<=MAX_CALLS);
 const closed=await run({...opt,dir:listed(temp(t),everyday),asker:async()=>{throw Error('Gemini HTTP 403');}});
 assert.equal(closed.calls,1);assert.equal(closed.stopped,true);
 const shut=await run({...opt,dir:listed(temp(t),[report],{own:'off'}),read:async()=>{throw Error('robots.txt');}});assert.equal(shut.calls,0);assert.match(shut.report[0],/fewer than two sources/);
});
test('suggest: reports and near events for one category, and nothing is written',async()=>{
 const rows=[lead('Webb telescope finds water vapour on nearby exoplanet','a.com'),lead('Water vapour spotted on nearby exoplanet by Webb telescope team','b.org',2)],opt={index:async()=>rows,get:async()=>{throw Error('closed');},log:()=>{}};
 const sky=await suggest('astronomy',now,opt);assert.equal(sky.reports.length,1);assert.equal(sky.reports[0].sources.length,2);assert.ok(approvedOk({...report,sources:sky.reports[0].sources}));
 const cards=await suggest('tarot',now,opt);assert.deepEqual(cards,{reports:[],events:[]});
 assert.ok((await suggest('astrology',Date.parse('2027-01-05T10:00:00Z'),opt)).events.some(e=>/Venus/.test(e.why)));
});
test('run: drafts go round the free strong models, a spent one is replaced without blaming the text',async t=>{
 let time=0;const used=[],ok=roles(),base={key:'k',model:'lite',now,...fake,clock:()=>time};
 const out=await run({...base,dir:listed(temp(t),everyday),strong:['s1','s2'],asker:async(role,args,{model})=>{used.push(role+':'+model);time+=1000;if(model==='s1')throw new QuotaError('spent');if(model==='s2'&&used.length>8)throw Error('Gemini HTTP 404');return ok(role,args);}});
 assert.deepEqual(out.waiting,[]);assert.deepEqual(used.slice(0,2),['write:s1','write:s2']);assert.ok(used.includes('judge:lite'));assert.ok(used.includes('write:lite'));
 assert.ok(used.filter(x=>x.endsWith(':s1')).length<=3);assert.equal(used.filter(x=>/^(judge|english|patch)/.test(x)&&!x.endsWith('lite')).length,0);
 const busy=[],over=await run({...base,dir:listed(temp(t),everyday),asker:async(role,args,{model})=>{busy.push(model);if(model==='lite')throw Error('Gemini HTTP 503');return ok(role,args);}});
 assert.deepEqual(over.waiting,[]);assert.deepEqual(busy.slice(0,4),['lite','lite','lite',SPARE_MODEL]);
});
test('run: refused drafts are kept with reasons for the next improvement',async t=>{
 const dir=listed(temp(t),everyday),out=await run({dir,key:'k',model:'m',now,...fake,asker:roles({write:dull})});
 assert.equal(out.waiting.length,8);const kept=JSON.parse(readFileSync(join(dir,'rejected.json'),'utf8'));assert.ok(kept.length>=8&&kept[0].problems.length&&kept[0].uk.title);
});
test('shelf: finished columns pass the same desk, link to real cards and tell the author what is drawn',()=>{
 const past={uk:[],en:[]},seen=new Set();
 for(const x of COLUMNS){
  assert.ok(TOPICS.includes(x.topic)&&!seen.has(x.id),x.id);seen.add(x.id);assert.match(x.link[0],/^[a-z0-9/-]{1,120}$/);
  if(!x.link[0].startsWith('tarot/cards/'))assert.ok(ROUTES.has(x.link[0]),x.link[0]);
  const card=/^tarot\/cards\/(.+)/.exec(x.link[0]);if(card)assert.ok(PICTURE[card[1]],x.link[0]);
  for(const k of ['uk','en']){const brief={topic:x.topic,kind:'rubric',facts:JSON.stringify(x),sourceTexts:[]};
   assert.deepEqual(checkOne(x[k],k,brief),[],x.id);const r=lint(x[k],k,{facts:brief.facts,past:past[k]});assert.ok(r.cost<=FIT,x.id+' '+k+': '+r.notes.join('; '));past[k].push(x[k]);}
 }
 assert.deepEqual(TAROT_LIBRARY.map(c=>c.slug).filter(s=>!PICTURE[s]),[]);assert.match(rubricBrief('tarot','2026-12-26').facts,/На малюнку: \S/);
});
test('review: only the owner’s action opens an article to Google; the site checks every field',async t=>{
 const dir=listed(temp(t),[{...report,publishAt:new Date(now).toISOString()},topicOf('tarot')]);await run({dir,key:'k',model:'m',now,...fake});
 const read=()=>JSON.parse(readFileSync(join(dir,'index.json'),'utf8')).items,id=read().find(i=>i.kind==='news').id,file=()=>JSON.parse(readFileSync(join(dir,'articles',id+'.json'),'utf8'));
 assert.ok(validArticle(file(),now+1e7));assert.equal(file().indexable,false);
 review(dir,'google-yes',id);assert.equal(file().indexable,true);assert.equal(read().filter(i=>i.indexable).length,1);
 assert.match(autoPath(file(),'en'),new RegExp('^/en/news/[a-z0-9-]+-'+id+'$'));
 review(dir,'hide',id);assert.equal(validRow(read().find(i=>i.id===id),now+1e7),false);
 for(const [a,i] of [['google-yes','../../x'],['constructor',id],['hide','ffffffff'],['hide','']])assert.throws(()=>review(dir,a,i));
 const a={...file(),status:'live'};
 assert.equal(validArticle({...a,sources:[{...a.sources[0],url:'javascript:alert(1)'},a.sources[1]]},now+1e7),false);
 assert.equal(validArticle({...a,sources:a.sources.slice(1)},now+1e7),false);assert.equal(validArticle({...a,links:[{path:'//evil.com',label:{uk:'x',en:'x'}}]},now+1e7),true===false);
});
