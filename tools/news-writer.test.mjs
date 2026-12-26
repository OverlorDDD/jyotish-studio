import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {TOPICS,cleanUrl,normalize,cluster,pick,gdeltRows,publisher,feedRows} from './news-writer/leads.mjs';
import {allowed,extract} from './news-writer/facts.mjs';
import {rubricBrief,visible} from './news-writer/rubrics.mjs';
import {check,numbers,longestRun} from './news-writer/gate.mjs';
import {lint,morphology,echoes} from './news-writer/lint.mjs';
import {SAMPLES,SAMPLE_EN,sampleFor} from './news-writer/samples.mjs';
import {produce} from './news-writer/desk.mjs';
import {ask,prompts,verdict,QuotaError} from './news-writer/gemini.mjs';
import {run,MAX_CALLS,SPARE_MODEL} from './news-writer/run.mjs';
import {review} from './news-writer/review.mjs';
import {validArticle,validRow,autoPath} from '../apps/web/lib/auto-news.ts';
import {shiftDate} from '../apps/web/lib/sky/day-sky.ts';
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
 assert.equal(gdeltRows({articles:[{url:'u',title:'t',seendate:'20261225T101500Z'}]})[0].publishedAt,'2026-12-25T10:15:00Z');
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
 for(const [k,a] of Object.entries(SAMPLES)){const r=lint(a,'uk');assert.ok(r.cost<=2,k+': '+r.notes.join('; '));}
 assert.ok(lint(SAMPLE_EN,'en').cost<=2);
 for(const d of JSON.parse(readFileSync(new URL('./news-writer/rejected-drafts.json',import.meta.url),'utf8')))assert.ok(lint(d.uk,'uk').cost>4,d.id);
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
const praise={unsupported:[],weak:[],concrete:8,useful:8,natural:8,fresh:8};
const roles=(over={})=>async(role,args)=>{const f=over[role];return {value:f?await f(args):role==='judge'?praise:piece(role.startsWith('e')&&role!=='edit'?'en':'uk'),tokens:100};};
const desk=(over,brief=rubricBrief('tarot','2026-12-26'))=>{const log=[],r=roles(over);return produce({...brief,sample:SAMPLES.yoga},{call:async(role,args)=>{log.push(role);return (await r(role,args)).value;},words:()=>[]}).then(out=>({...out,log}));};
test('desk: author, critic, translator; an unfit text goes to the editor and is dropped if it stays unfit',async()=>{
 const ok=await desk({});assert.ok(ok.draft,ok.problems.join());assert.deepEqual(ok.log,['write','judge','english']);
 const dull=()=>{const a=piece('uk');a.lead+=' Енергія, гармонія, баланс, унікальна глибина внутрішнього простору і справжній сенс.';return a;};
 const fixed=await desk({write:dull});assert.ok(fixed.draft);assert.deepEqual(fixed.log,['write','edit','judge','english']);
 const never=await desk({write:dull,edit:dull});assert.equal(never.draft,null);assert.deepEqual(never.log,['write','edit','edit']);assert.match(never.problems.join(),/порожнє слово/);
});
test('desk: the critic can stop a text, but only with real quotations',async()=>{
 let text0;const lie=args=>({...praise,unsupported:[{quote:args[1].sections[0].paragraphs[0].slice(0,40),why:'x'}]});
 const stopped=await desk({judge:lie});assert.equal(stopped.draft,null);assert.match(stopped.problems.join(),/немає у фактах/);
 const invented=await desk({judge:()=>({...praise,unsupported:[{quote:'цього речення в тексті немає',why:'x'}]})});assert.ok(invented.draft);
 const low=await desk({judge:args=>({...praise,natural:5,weak:[{quote:args[1].lead.slice(0,30),fix:'y'}]})});assert.equal(low.draft,null);
 assert.equal((await desk({judge:()=>null})).draft,null);assert.equal(verdict(null,piece('uk')),null);
});
test('model: rules, sample and forms reach the model, the key does not reach the body',async()=>{
 const brief={...rubricBrief('tarot','2026-12-26'),sample:sampleFor('tarot',3)};let seen;
 const reply=(status,body)=>async(u,o)=>{seen={u,o};return {status,ok:status===200,json:async()=>body};};
 const out=await ask('write',[brief,{form:'FORM-X',titles:['Old title']}],{key:'TEST-KEY',model:'m',fetcher:reply(200,{candidates:[{content:{parts:[{text:'{"title":"x"}'}]}}],usageMetadata:{totalTokenCount:4100}})});
 assert.deepEqual(out,{value:{title:'x'},tokens:4100});assert.doesNotMatch(seen.u+seen.o.body,/TEST-KEY/);assert.equal(seen.o.headers['x-goog-api-key'],'TEST-KEY');
 for(const re of [/Правила редакції/,/FORM-X/,/Old title/,/ЗРАЗОК ТОНУ/,/ФАКТИ/])assert.match(seen.o.body,re);
 for(const topic of TOPICS)for(let i=0;i<9;i++)assert.notEqual(sampleFor(topic,i),SAMPLES[topic]);
 await assert.rejects(ask('write',[brief,{}],{key:'k',model:'m',fetcher:reply(429,{})}),QuotaError);
 assert.match(prompts.edit(brief,piece('uk'),['зауваження-1']),/зауваження-1/);
 for(const f of ['run','gemini','store','desk'])assert.doesNotMatch(readFileSync(new URL('./news-writer/'+f+'.mjs',import.meta.url),'utf8'),/log\([^)]*(\$\{key|\bkey[,)])/);
});
const fake={leads:async topic=>topic==='astronomy'?cluster(normalize([lead('Webb telescope finds water vapour on nearby exoplanet','a.com'),lead('Water vapour spotted on nearby exoplanet by Webb telescope team','b.org',2)],topic,now)):[],
 read:async u=>'Report from '+u+'. '+'The team described the result in a public note. '.repeat(8),asker:roles(),words:()=>[],pause:0,log:()=>{}};
test('run: one article per topic in the morning, two by the evening, never indexable, news first',async t=>{
 const dir=temp(t),opt={dir,key:'k',model:'m',mode:undefined,now,...fake};
 const a=await run({...opt,target:1});assert.equal(a.calls,24,a.report.join('\n'));assert.deepEqual(a.missing,[]);
 const b=await run({...opt,now:now+3e6,target:2});assert.equal(b.calls,48);assert.deepEqual(b.missing,[]);
 assert.equal((await run({...opt,now:now+4e6,target:2})).calls,48,'a repeated run adds nothing');
 const index=JSON.parse(readFileSync(join(dir,'index.json'),'utf8'));
 assert.equal(index.items.length,16);assert.ok(index.items.every(i=>i.status==='preview'&&i.indexable===false));
 const news=index.items.filter(i=>i.kind==='news');assert.equal(news.length,1);assert.equal(news[0].topic,'astronomy');
 assert.doesNotMatch(readFileSync(join(dir,'articles',news[0].id+'.json'),'utf8'),/public note/,'source text is not stored');
 assert.match(readFileSync(join(dir,'README.md'),'utf8'),/Автоматичні статті/);
});
test('run: bad drafts are never saved, the daily limit holds and a closed key stops at once',async t=>{
 const bad=await run({dir:temp(t),key:'k',model:'m',now,...fake,target:2,asker:async()=>({value:{},tokens:10})});
 assert.ok(bad.calls<=MAX_CALLS);assert.equal(bad.missing.length,8);
 const closed=await run({dir:temp(t),key:'k',model:'m',now,...fake,target:2,asker:async()=>{throw Error('Gemini HTTP 403');}});
 assert.equal(closed.calls,1);assert.equal(closed.stopped,true);
});
test('run: the strong model writes, a spent or overloaded one is replaced without blaming the text',async t=>{
 const base={dir:temp(t),key:'k',model:'lite',strong:'strong',now,...fake,leads:async()=>[],target:1},used=[],good_=roles();
 const spent=await run({...base,asker:async(role,args,{model})=>{used.push(role+':'+model);if(model==='strong'&&used.length>3)throw new QuotaError('spent');return good_(role,args);}});
 assert.deepEqual(spent.missing,[]);assert.equal(used[0],'write:strong');assert.equal(used[1],'judge:lite');assert.deepEqual(used.slice(3,5),['write:strong','write:lite']);assert.equal(used.filter(x=>x.endsWith('strong')).length,2);
 const busy=[],over=await run({...base,dir:temp(t),strong:'',asker:async(role,args,{model})=>{busy.push(model);if(model==='lite')throw Error('Gemini HTTP 503');return good_(role,args);}});
 assert.deepEqual(over.missing,[]);assert.deepEqual(busy.slice(0,4),['lite','lite','lite',SPARE_MODEL]);
});
test('review: only the owner’s action opens an article to Google; the site checks every field',async t=>{
 const dir=temp(t);await run({dir,key:'k',model:'m',mode:'live',now,...fake,target:1});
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
