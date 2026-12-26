import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {TOPICS,cleanUrl,normalize,cluster,pick,gdeltRows,publisher,feedRows} from './news-writer/leads.mjs';
import {allowed,extract} from './news-writer/facts.mjs';
import {rubricBrief,visible} from './news-writer/rubrics.mjs';
import {check,numbers,longestRun} from './news-writer/gate.mjs';
import {remarks,misspelled,repair} from './news-writer/style.mjs';
import {write,prompt,QuotaError} from './news-writer/gemini.mjs';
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
test('style: empty words, relative days, column titles and typos go back to the writer',()=>{
 const brief={rubric:{uk:'Зоря дня',en:'Star of the day'},day:{uk:'субота, 26 грудня',en:'Saturday 26 December'}},clean=good();
 assert.deepEqual(remarks(clean,brief),[]);
 const d=good();d.uk.title='Зоря дня: Пуш’я';d.uk.lead+=' Сьогодні енергія, енергії та енергією.';d.en.lead+=' Tonight we embrace it.';
 const r=remarks(d,brief).join('|');for(const re of [/uk: empty wording.*енергі/,/26 грудня/,/Saturday/,/embrace/,/column name/])assert.match(r,re);
 const runner=()=>({status:0,stdout:'дослідщенні\nнакшатрою\nМеркурій\nбріхаспаті\n'});
 assert.deepEqual(misspelled(clean,'Божество: Бріхаспаті',runner),['дослідщенні']);
 const say=(c,a)=>({stdout:'Hunspell\n& крокі 3 0: кроки, крок, строки\n'}),slip=good();slip.uk.lead+=' Наступний крокі.';
 const fixed=repair(slip,['крокі'],say);assert.match(fixed.draft.uk.lead,/Наступний кроки\./);assert.deepEqual(fixed.left,[]);
 assert.deepEqual(repair(slip,['оточуючим'],()=>({stdout:'& оточуючим 1 0: оточуючи\n'})).left,['оточуючим']);
 assert.equal(misspelled(clean,'',()=>({error:Error('ENOENT')})),null);
});
test('run: a clean draft with style remarks is kept only after two more tries',async t=>{
 let n=0;const out=await run({dir:temp(t),key:'k',model:'m',now,...fake,leads:async()=>[],target:1,writer:async()=>{n++;const d=good();d.en.lead+=' We embrace it.';return {draft:d,tokens:1};}});
 assert.equal(n,24);assert.deepEqual(out.missing,[]);assert.match(out.report[0],/remarks left/);
});
test('run: an overloaded model is retried, then replaced for the rest of the run',async t=>{
 const used=[],out=await run({dir:temp(t),key:'k',model:'m',now,...fake,leads:async()=>[],target:1,writer:async(b,{model})=>{used.push(model);if(model==='m')throw Error('Gemini HTTP 503');return {draft:good(),tokens:1};}});
 assert.deepEqual(out.missing,[]);assert.deepEqual(used.slice(0,4),['m','m','m',SPARE_MODEL]);assert.equal(used.length,11);
});
test('model: the key stays in the header, sources are data, the limit is a separate error',async()=>{
 const brief=rubricBrief('tarot','2026-12-26');let seen;
 const reply=(status,body)=>async(u,o)=>{seen={u,o};return {status,ok:status===200,json:async()=>body};};
 const out=await write(brief,{key:'TEST-KEY',model:'m',fetcher:reply(200,{candidates:[{content:{parts:[{text:'{"uk":1}'}]}}],usageMetadata:{totalTokenCount:4100}})});
 assert.deepEqual(out,{draft:{uk:1},tokens:4100});assert.doesNotMatch(seen.u+seen.o.body,/TEST-KEY/);assert.equal(seen.o.headers['x-goog-api-key'],'TEST-KEY');
 await assert.rejects(write(brief,{key:'k',model:'m',fetcher:reply(429,{})}),QuotaError);
 assert.match(prompt(brief,['too long']),/REJECTED[\s\S]*too long/);
 for(const f of ['run','gemini','store'])assert.doesNotMatch(readFileSync(new URL('./news-writer/'+f+'.mjs',import.meta.url),'utf8'),/log\([^)]*(\$\{key|\bkey[,)])/);
});
const fake={leads:async topic=>topic==='astronomy'?cluster(normalize([lead('Webb telescope finds water vapour on nearby exoplanet','a.com'),lead('Water vapour spotted on nearby exoplanet by Webb telescope team','b.org',2)],topic,now)):[],
 read:async u=>'Report from '+u+'. '+'The team described the result in a public note. '.repeat(8),writer:async()=>({draft:good(),tokens:4000}),spell:()=>[],pause:0,log:()=>{}};
test('run: one article per topic in the morning, two by the evening, never indexable, news first',async t=>{
 const dir=temp(t),opt={dir,key:'k',model:'m',mode:undefined,now,...fake};
 const a=await run({...opt,target:1});assert.equal(a.calls,8);assert.deepEqual(a.missing,[]);
 const b=await run({...opt,now:now+3e6,target:2});assert.equal(b.calls,16);assert.deepEqual(b.missing,[]);
 assert.equal((await run({...opt,now:now+4e6,target:2})).calls,16,'a repeated run adds nothing');
 const index=JSON.parse(readFileSync(join(dir,'index.json'),'utf8'));
 assert.equal(index.items.length,16);assert.ok(index.items.every(i=>i.status==='preview'&&i.indexable===false));
 const news=index.items.filter(i=>i.kind==='news');assert.equal(news.length,1);assert.equal(news[0].topic,'astronomy');
 assert.doesNotMatch(readFileSync(join(dir,'articles',news[0].id+'.json'),'utf8'),/public note/,'source text is not stored');
 assert.match(readFileSync(join(dir,'README.md'),'utf8'),/Автоматичні статті/);
});
test('run: bad drafts are never saved, the daily limit holds and a closed key stops at once',async t=>{
 const bad=await run({dir:temp(t),key:'k',model:'m',now,...fake,target:2,writer:async()=>({draft:{uk:{},en:{}},tokens:10})});
 assert.ok(bad.calls<=MAX_CALLS);assert.equal(bad.missing.length,8);
 const closed=await run({dir:temp(t),key:'k',model:'m',now,...fake,target:2,writer:async()=>{throw Error('Gemini HTTP 403');}});
 assert.equal(closed.calls,1);assert.equal(closed.stopped,true);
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
