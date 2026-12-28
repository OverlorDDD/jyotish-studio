import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {canonicalSuffix,isIndexable,INDEXED_CITIES,WRITTEN_YEARS} from '../apps/web/lib/index-policy.ts';
import {SIGNS} from '../apps/web/lib/horoscope-signs.ts';
import {ALL_PAIRS} from '../apps/web/lib/compatibility.ts';
import {TAROT_LIBRARY} from '../apps/web/lib/tarot-meanings.ts';
import {TAROT_GUIDES} from '../apps/web/lib/tarot-guides.ts';
import {PANCHANGA_CITIES} from '../apps/web/lib/panchanga-cities.ts';
import {NAKSHATRA_GUIDES} from '../apps/web/lib/nakshatra-guides.ts';
import {NEWS_TOPICS} from '../apps/web/lib/news-public.ts';
import {SEO_PATHS} from '../apps/web/lib/site-indexing.ts';
import {dayHighlights} from '../apps/web/lib/day-highlights.ts';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const kept=list=>list.filter(isIndexable).length;

test('IQ1: templated sets are closed, the substantial pages stay open',()=>{
 const signs=SIGNS.flatMap(s=>['','/tomorrow','/week','/month','/2027'].flatMap(p=>['horoscope/'+s.slug+p,'horoscope/vedic/'+s.slug+p]));
 assert.equal(signs.length,120);assert.equal(kept(signs),24+WRITTEN_YEARS.length);
 assert.ok(isIndexable('horoscope/leo')&&isIndexable('horoscope/vedic/leo'));
 for(const s of SIGNS)for(const k of [s.slug,'vedic/'+s.slug])assert.equal(isIndexable('horoscope/'+k+'/2027'),WRITTEN_YEARS.includes(k),k);
 assert.ok(!isIndexable('horoscope/leo/week')&&!isIndexable('horoscope/vedic/leo/tomorrow'));
 assert.equal(kept(ALL_PAIRS.map(p=>'horoscope/compatibility/'+p.slug)),0);
 assert.equal(kept(TAROT_LIBRARY.map(c=>'tarot/cards/'+c.slug)),TAROT_GUIDES.length);
 assert.equal(kept(PANCHANGA_CITIES.map(c=>'panchanga/'+c.slug)),INDEXED_CITIES.length);
 for(const c of INDEXED_CITIES)assert.ok(PANCHANGA_CITIES.some(x=>x.slug===c),c);
 assert.equal(kept(NEWS_TOPICS.map(t=>'news/'+t)),0);
});
test('IQ1: hubs, tools, articles and own stories are untouched',()=>{
 for(const p of [...SEO_PATHS.filter(x=>x!=='community'),'horoscope/vedic','horoscope/my-sign','horoscope/compatibility','nakshatra',...NAKSHATRA_GUIDES.map(n=>'nakshatra/'+n.slug),
  'pedia/what-is-tithi-lunar-day','pedia/topic/tarot','yoga/box-breathing','news/new-moon-on-7-january-2027-74d6c381'])assert.ok(isIndexable(p),p);
});
test('IQ1: every closed route and the sitemap use the same rule; robots.txt does not hide the noindex',()=>{
 for(const p of ['app/sitemap.ts','lib/horoscope-page.tsx','app/[locale]/horoscope/compatibility/[pair]/page.tsx',
  'app/[locale]/panchanga/[city]/page.tsx','app/[locale]/tarot/cards/[slug]/page.tsx','app/[locale]/news/[slug]/page.tsx'])
  assert.match(read('apps/web/'+p),/isIndexable/,p);
 assert.match(read('apps/web/lib/site-indexing.ts'),/follow:true/);
 assert.doesNotMatch(read('apps/web/app/robots.ts'),/horoscope|panchanga|tarot|news/);
});
test('IQ1: the published weights are the weights the forecast engine uses',()=>{
 const block=(src,name)=>{const s=src.slice(src.indexOf(name));return Function('return '+s.slice(s.indexOf('={')+1,s.search(/\}\s*(as const)?;/)+1))();};
 assert.deepEqual(block(read('apps/web/app/components/horoscope/HubGuide.tsx'),'RATING_WEIGHTS={'),block(read('apps/api/src/horoscope-v3.ts'),'const WEIGHTS'));
});
const day=(system,ratings=()=>({}),extra=()=>({}))=>SIGNS.map((s,i)=>({system,sign:s.n,chandrashtama:false,ratings:{mood:3,love:3,work:3,money:3,health:3,...ratings(i)},...extra(i)}));
test('IQ1: daily comparison names only real leaders and refuses incomplete data',()=>{
 const h=dayHighlights(day('western',i=>i===4?{love:5}:i===1?{mood:2}:{}));
 assert.deepEqual(h.best.map(b=>[b.area,b.score,b.signs.map(s=>s.slug)]),[['love',5,['leo']]]);
 assert.deepEqual(h.careful.map(s=>s.slug),['taurus']);
 assert.deepEqual(dayHighlights(day('vedic',()=>({mood:1}),i=>({chandrashtama:i===0}))).careful.map(s=>s.slug),['aries']);
 assert.deepEqual(dayHighlights(day('western',()=>({love:5}))).best,[]);
 assert.equal(dayHighlights(null),null);assert.equal(dayHighlights(day('western').slice(1)),null);
 assert.equal(dayHighlights(day('western').reverse()),null);
});
test('IQ2: a page merged into another names it as canonical and leaves the sitemap; it is never noindex',()=>{
 assert.equal(canonicalSuffix('yoga/gentle-breath'),'yoga');assert.equal(canonicalSuffix('yoga/five-senses'),'yoga/five-senses');
 assert.ok(isIndexable('yoga/gentle-breath'));
 assert.match(read('apps/web/app/[locale]/yoga/[slug]/page.tsx'),/canonicalSuffix\('yoga\/'\+slug\)/);
 assert.match(read('apps/web/app/sitemap.ts'),/canonicalSuffix\(suffix\)===suffix/);
});
