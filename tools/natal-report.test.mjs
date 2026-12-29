import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildNatalReport,REPORT_ENTITLEMENT,REPORT_PRODUCT} from '../apps/api/src/natal-report-domain.ts';
import {buildBookFacts,WEIGHT} from '../apps/api/src/book-facts.ts';
import {product} from '../apps/api/src/billing-domain.ts';
import {sixtieth} from '../apps/api/src/book-texts-deep.ts';
import {hasFullBook,siteBook} from '../apps/api/src/book-access.ts';
import {SHODASHAVARGA} from '../apps/api/src/sixteen-charts.ts';
import {BIRTH,chartOf} from './support-natal-chart.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),AS_OF='2026-12-29',SEEDS=Array.from({length:40},(_,i)=>i+1);
/** Everything a client reads; `evidence` and names of charts belong to the astrologer. */
const client=r=>[r.brief.theme,...r.brief.plus,...r.brief.minus,r.brief.clash?.text,...r.areas.flatMap(a=>[a.title,a.about,a.lead,...a.paragraphs,a.drive,a.join.label,a.join.text,a.advice,a.timing,...a.links]),
 ...(r.deep?[r.deep.title,r.deep.about,r.deep.lead,r.deep.root,r.deep.thread,...[...r.deep.gifts,...r.deep.debts].flatMap(x=>[x.name,x.text]),...r.deep.hold,...r.deep.ask]:[]),
 ...r.forces.flatMap(f=>[f.name,f.text,f.where]),...r.pairs.flatMap(p=>[p.title,p.gift,p.price]),...r.twins.flatMap(x=>[...x.areas,x.text]),r.hub?.text,...r.charts.flatMap(c=>[c.title,c.about,c.text,c.helps]),
 ...r.yogas.flatMap(y=>[y.title,y.text]),...r.periods.flatMap(p=>[p.title,p.text]),...r.minor.flatMap(p=>[p.title,p.text]),...[...r.pluses,...r.minuses,...r.contradictions].flatMap(x=>[x.title,x.text])].filter(Boolean);
const TERMS={uk:/Сонц|Місяц|Марс|Меркурі|Юпітер|Венер|Сатурн|Раху|Кету|лагн|накшатр|аспект|управител|екзальтац|\bD\d|\d-?(й|му|го) д[оі]м|(перш|друг|трет|четверт|шост|сьом|восьм|десят)\S* дом[іу]/u,
 en:/\b(Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rahu|Ketu|lagna|nakshatra|aspect|exalted|debilitated|D\d+)\b|(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|\d+th) house/};
test('the client layer speaks about life: no planets, houses or other terms, and nothing is broken',()=>{
 for(const lang of ['uk','en'])for(const seed of SEEDS){const r=buildNatalReport(chartOf(seed),BIRTH,lang,AS_OF,seed%2===0);
  for(const s of client(r)){assert.doesNotMatch(s,TERMS[lang],lang+' '+seed+': '+s);if(lang==='en')assert.doesNotMatch(s,/[а-яіїєґ]/i);}
  assert.doesNotMatch(JSON.stringify(r),/undefined|NaN|\[object/);}
});
test('all sixteen charts are drawn and explained; every area names two of them',()=>{
 for(const seed of SEEDS){const r=buildNatalReport(chartOf(seed),BIRTH,'uk',AS_OF,true);
  assert.deepEqual(r.charts.map(c=>c.id),SHODASHAVARGA.map(n=>'D'+n));
  for(const c of r.charts){assert.equal(c.picture.cells.flatMap(x=>x.planets).length,9);assert.ok(c.tier&&c.text&&c.evidence);}
  assert.equal(r.areas.length,12);for(const a of r.areas){assert.equal(a.charts.length,2);assert.ok(a.evidence.length>=5);}
  const said=JSON.stringify([r.areas.map(a=>a.evidence),r.charts.map(c=>c.name)]);for(const n of SHODASHAVARGA)assert.ok(said.includes('D'+n));}
});
test('a stated birth time counts D60; only the mark “I do not know the exact time” turns it off',()=>{
 for(const seed of SEEDS){const chart=chartOf(seed),r=buildNatalReport(chart,BIRTH,'uk',AS_OF,false),d60=r.charts.at(-1);
  assert.equal(d60.tier,null);assert.match(d60.text,/не робимо/);assert.equal(d60.helps,'');assert.ok(r.forces.every(f=>f.strip===null||f.strip[15]===-1));
  assert.ok(!buildBookFacts(chart,false).used.includes(60)&&buildBookFacts(chart).used.includes(60));
  const own=buildNatalReport(chart,BIRTH,'uk',AS_OF);assert.ok(own.charts.at(-1).tier);assert.doesNotMatch(JSON.stringify(own),/не знаєте точного часу|не позначили/);}
});
test('weights follow the classical table and verdicts do not flatter',()=>{
 assert.equal(Object.values(WEIGHT).reduce((a,b)=>a+b,0),20);
 const n={strong:0,mixed:0,hard:0};
 for(let seed=1;seed<=400;seed++){const b=buildBookFacts(chartOf(seed),false);for(const v of b.areas){n[v.tier]++;
  if(v.join==='agree')assert.equal(v.tier,'strong');if(v.join==='hard')assert.equal(v.tier,'hard');if(v.join==='grow'||v.join==='fade')assert.equal(v.tier,'mixed');}
  for(const p of ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn'])assert.ok(b.force[p].score>=5&&b.force[p].score<=20);}
 assert.ok(n.hard>4800*.15&&n.strong>4800*.15,JSON.stringify(n));
});
test('strengths and weaknesses are both named; the same chart gives the same book',()=>{
 for(const seed of SEEDS){const r=buildNatalReport(chartOf(seed),BIRTH,'uk',AS_OF);assert.ok(r.pluses.length&&r.minuses.length,'seed '+seed);
  assert.deepEqual(r,buildNatalReport(chartOf(seed),BIRTH,'uk',AS_OF));
  for(const a of r.areas){assert.equal(a.given>3,/^D1: міцно/.test(a.evidence.find(e=>e[0]==='Як зважено')[1]));}}
});
test('periods follow one another from birth, exactly one is current, finished ones carry no advice',()=>{
 for(const seed of SEEDS){const r=buildNatalReport(chartOf(seed),BIRTH,'uk',AS_OF);
  assert.ok(r.periods[0].dates.startsWith('01.01.2000'));assert.equal(r.periods.filter(p=>p.current).length,1);
  const now=r.periods.findIndex(p=>p.current);assert.ok(r.periods.slice(0,now).every(p=>p.text===''&&p.past));assert.ok(r.periods[now].text);
  for(let i=1;i<r.periods.length;i++)assert.equal(r.periods[i].dates.slice(0,10),r.periods[i-1].dates.slice(-10));assert.ok(r.minor.length>=2);}
});
test('an unverified chart produces no book; the product opens only the book',()=>{
 assert.equal(buildNatalReport(chartOf(3,false),BIRTH,'uk',AS_OF),null);
 assert.deepEqual(product(REPORT_PRODUCT).grants,[REPORT_ENTITLEMENT]);assert.equal(product('course-all').grants.includes(REPORT_ENTITLEMENT),false);
 assert.deepEqual(product(REPORT_PRODUCT).price,{UAH:24900,USD:1200});
 const api=read('apps/api/src/natal-report.ts');assert.match(api,/ownerId:id/);assert.doesNotMatch(api,/console\.|writeFile/);
});
test('the website version: a guest never receives the paid text, a buyer and the administrator receive all of it',async()=>{
 for(const lang of ['uk','en'])for(const seed of SEEDS.slice(0,10)){const r=buildNatalReport(chartOf(seed),BIRTH,lang,AS_OF),free=siteBook(r,'free',true),full=siteBook(r,'full',true),sent=JSON.stringify(free);
  assert.equal(free.areas.length,12);assert.equal(free.rest,null);assert.ok(free.now.text&&free.brief.plus.length&&free.brief.minus.length);
  assert.ok(free.areas.every(a=>a.lead&&a.paragraphs.length&&a.evidence.length));assert.equal(free.areas[0].advice,r.areas[0].advice);
  for(const a of r.areas.slice(1))for(const s of [a.drive,a.advice,a.join.text])if(s&&s!==r.areas[0].drive&&s!==r.areas[0].advice&&s!==r.areas[0].join.text&&!r.areas.some(x=>x.paragraphs.includes(s)))assert.ok(!sent.includes(JSON.stringify(s).slice(1,-1)),s);
  for(const c of r.charts)assert.ok(!sent.includes(c.about));assert.ok(!sent.includes(r.balanceLead)&&!sent.includes(r.pairsLead));
  assert.equal(full.offer,false);assert.equal(full.rest.charts.length,16);assert.equal(full.areas[5].advice,r.areas[5].advice);}
 const db=(role,paid)=>({user:{findUnique:async()=>role&&{role}},billingEntitlement:{findFirst:async q=>{assert.equal(q.where.revokedAt,null);return paid?{id:'1'}:null;}}});
 assert.equal(await hasFullBook(db('USER',false),'u'),false);assert.equal(await hasFullBook(db('USER',true),'u'),true);assert.equal(await hasFullBook(db('ADMIN',false),'u'),true);
 assert.equal(await hasFullBook(db(null,true),'u'),false);assert.equal(await hasFullBook(db('ADMIN',true),null),false);
});
test('the mark about an unknown time is saved with the chart and is the only thing that turns D60 off',()=>{
 assert.match(read('apps/api/src/nest.ts'),/omitD60=birth\.minutesUncertain===true/);assert.match(read('apps/api/src/natal-report.ts'),/input\.minutesUncertain!==true/);
 assert.match(read('apps/api/src/logic.ts'),/b\.minutesUncertain===true\?\{minutesUncertain:true\}/);assert.match(read('apps/web/app/astrology/jyotish/page.tsx'),/incoming\.input\.minutesUncertain===true/);
 assert.doesNotMatch(read('apps/web/app/[locale]/report/ReportShop.tsx'),/exact/i);
});
test('D60 has its own chapter when the time is known, none when it is not, and no page calls it provisional',()=>{
 // Forward in odd signs, backward in even ones.
 assert.deepEqual([sixtieth(1,0).number,sixtieth(1,29.99).number,sixtieth(2,0).number,sixtieth(2,29.99).number,sixtieth(1,8.2).name.en],[1,60,60,1,'Amrita']);
 for(const seed of SEEDS){const r=buildNatalReport(chartOf(seed),BIRTH,'uk',AS_OF),d=r.deep;assert.ok(d.lead&&d.root&&d.thread&&d.tier);assert.ok(d.gifts.length+d.debts.length>0);assert.equal(d.picture.id,'D60');
  assert.ok(r.areas.every(a=>a.evidence.some(e=>/^D60/.test(e[0]))));const off=buildNatalReport(chartOf(seed),BIRTH,'uk',AS_OF,false);assert.equal(off.deep,null);assert.ok(off.areas.every(a=>!a.evidence.some(e=>/^D60/.test(e[0]))));
  const free=siteBook(r,'free',true);assert.ok(!JSON.stringify(free).includes(d.root));assert.ok(free.locked.some(x=>x.includes('D60')));}
 for(const f of ['apps/web/app/components/SearchGuides.tsx','apps/web/app/[locale]/methodology/page.tsx','apps/web/app/[locale]/astrology/divisional-charts/page.tsx','apps/web/lib/organic-intents.ts','apps/web/app/components/N4RcExplorer.tsx','apps/web/app/astrology/jyotish/page.tsx'])assert.doesNotMatch(read(f),/· умовн|доми D60 залишаються попередніми|попередн[^']{0,40}D60|D60 (is|remains|houses|placements|with)[^']{0,60}provisional|· provisional/i,f);
});
