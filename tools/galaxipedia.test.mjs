import {PEDIA_EXAMPLES} from '../apps/web/lib/pedia-reading-paths.ts';
import {NAKSHATRA_GUIDES} from '../apps/web/lib/nakshatra-guides.ts';
import {TAROT_LIBRARY} from '../apps/web/lib/tarot-meanings.ts';
import {PANCHANGA_CITIES} from '../apps/web/lib/panchanga-cities.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ACADEMY_LESSONS} from '../apps/web/lib/academy-content.ts';
import {GLOSSARY} from '../apps/web/lib/glossary.ts';
import {PEDIA_ARTICLES,PEDIA_CATEGORIES,pediaArticleBySlug} from '../apps/web/lib/pedia-content.ts';
const file=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('GalaxiPedia retains all eight bilingual Academy lessons and their quizzes',()=>{
 assert.equal(ACADEMY_LESSONS.length,8);
 const entry=file('apps/web/app/[locale]/pedia/[slug]/page.tsx');
 for(const lesson of ACADEMY_LESSONS){
  assert.match(lesson.slug,/^[a-z0-9-]+$/);
  for(const locale of ['en','uk']){
   assert.ok(lesson.title[locale]?.length>8);
   assert.ok(lesson.quiz.prompt[locale]?.length>10);
   assert.equal(lesson.sections.length,3);
  }
 }
 assert.match(entry,/ACADEMY_LESSONS/);
 assert.match(entry,/AcademyQuiz/);
 assert.match(entry,/GalaxiComBridge/);
 assert.match(entry,/publishedDetail\('ACADEMY',slug\)/);
 assert.match(file('apps/web/app/components/EditorialArticle.tsx'),/PublishedAcademyQuiz/);
});

test('Eighteen bilingual reference guides, sources, crosslinks and distinct search intent',()=>{
 assert.equal(PEDIA_ARTICLES.length,18);
 assert.equal(PEDIA_CATEGORIES.length,6);
 const distinct=new Set([...ACADEMY_LESSONS.map(x=>x.slug),...PEDIA_ARTICLES.map(x=>x.slug)]);
 assert.equal(distinct.size,26);
 for(const a of PEDIA_ARTICLES){
  assert.equal(pediaArticleBySlug(a.slug),a);
  assert.equal(a.sections.length,3);
  assert.ok(a.references.length>0);
  assert.match(a.references[0].url,/^https:\/\//);
  assert.ok(a.related.every(s=>distinct.has(s)),a.slug+' broken related entry');
  for(const lang of ['en','uk']){
   assert.ok(a.title[lang].length>20);
   assert.ok(a.summary[lang].length>90);
   for(const section of a.sections){
    assert.ok(section.title[lang].length>8);
    assert.equal(section.paragraphs.length,2);
    for(const p of section.paragraphs)assert.ok(p[lang].length>150,a.slug+':'+lang);
   }
  }
 }
});

test('One existing navigation slot and a single canonical GalaxiPedia landing',()=>{
 const shell=file('apps/web/app/components/PortalShell.tsx');
 const brand=file('apps/web/lib/brand.ts');
 const home=file('apps/web/app/components/PortalHome.tsx');
 assert.match(shell,/learn:'GalaxiPedia'/);
 assert.match(brand,/section==='learn'\?'pedia'/);
 assert.match(brand,/learn:'Pedia'/);
 assert.match(home,/slug:'learn'/);
 assert.match(file('apps/web/app/[locale]/pedia/page.tsx'),/alternates/);
 assert.match(file('apps/web/app/[locale]/pedia/glossary/page.tsx'),/indexRobots\(\)/);
 const config=file('apps/web/next.config.mjs');
 assert.match(config,/async redirects\(\)/);
 assert.match(config,/permanent:true/);
 assert.match(config,/\/learn\/:slug/);
 const legacy=file('apps/web/app/[locale]/[section]/page.tsx');
 assert.match(legacy,/permanentRedirect\('\/'\+locale\+'\/pedia'\)/);
});

test('Public crawlable, unique articles, glossary, old learn URLs removed from sitemap',()=>{
 const sitemap=file('apps/web/app/sitemap.ts');
 const indexing=file('apps/web/lib/site-indexing.ts');
 const details=file('apps/web/app/[locale]/pedia/[slug]/page.tsx');
 assert.match(sitemap,/PEDIA_ARTICLES/);
 assert.match(sitemap,/ACADEMY_LESSONS/);
 assert.match(sitemap,/for\(const item of \[\.\.\.yoga,\.\.\.academy\]\)/);
 assert.doesNotMatch(sitemap,/['"]learn\//);
 assert.match(indexing,/'pedia\/glossary'/);
 assert.match(indexing,/'pedia'/);
 assert.match(details,/articleStructuredData/);
 assert.match(details,/x-default/);
 assert.match(file('apps/web/app/components/PediaGuide.tsx'),/articleStructuredData/);
 assert.match(file('apps/web/app/components/PediaGuide.tsx'),/article\.references\.map/);
 assert.match(file('apps/web/app/components/PediaCatalog.tsx'),/published/);
});

test('Progress is pass-only and keyed by stable slug, not by language or personal data',()=>{
 const builtIn=file('apps/web/app/components/AcademyQuiz.tsx');
 const published=file('apps/web/app/components/PublishedAcademyQuiz.tsx');
 for(const source of [builtIn,published]){
  assert.match(source,/galaxiora\.pedia\.progress\.v1/);
  assert.match(source,/localStorage\.setItem/);
  assert.match(source,/localStorage\.getItem/);
  assert.match(source,/selected===quiz\.correct/);
  assert.doesNotMatch(source,/birthDate|userId|coordinates/);
 }
 assert.ok(GLOSSARY.length>=20);
 assert.match(file('apps/web/app/components/PediaGlossary.tsx'),/useMemo/);
});

test('TR6 examples are bilingual, distinct and resolve to public catalog entries',()=>{
 const sources=new Map(PEDIA_ARTICLES.map(a=>[a.slug,[a.tool,...a.related.map(s=>'pedia/'+s)]]));
 ACADEMY_LESSONS.forEach((lesson,i)=>{
  const next=ACADEMY_LESSONS[i+1];
  sources.set(lesson.slug,[lesson.related,...(next?['pedia/'+next.slug]:[])]);
 });
 const targets=new Set([
  'astrology/divisional-charts','nakshatra',
  ...Array.from(sources.keys(),s=>'pedia/'+s),
  ...NAKSHATRA_GUIDES.map(n=>'nakshatra/'+n.slug),
  ...TAROT_LIBRARY.map(c=>'tarot/cards/'+c.slug),
  ...PANCHANGA_CITIES.flatMap(c=>['#pc-five','#pc-sun',''].map(hash=>'panchanga/'+c.slug+hash))
 ]);
 for(const [slug,examples] of Object.entries(PEDIA_EXAMPLES)){
  assert.ok(sources.has(slug),slug);
  assert.ok(examples.length>=1&&examples.length<=3,slug);
  const seen=new Set(['pedia/'+slug,...sources.get(slug)]);
  for(const {path,uk,en} of examples){
   assert.ok(targets.has(path),path);
   const base=path.split('#')[0];
   assert.ok(!seen.has(base),slug+' repeats '+base);
   seen.add(base);
   assert.match(uk,/[а-яіїєґ]/i);
   assert.match(en,/[a-z]/i);
   assert.doesNotMatch(en,/[а-яіїєґ]/i);
  }
 }
 assert.ok(!Object.values(PEDIA_EXAMPLES).flat().some(e=>e.path==='tarot/cards/world'));
});

test('GP-OR1 independent bilingual partner guide',()=>{
 const a=pediaArticleBySlug('zodiac-signs-vs-constellations');
 assert.equal(a.category,'astronomy');
 assert.equal(a.tool,'astrology/jyotish');
 assert.ok(a.related.includes('sidereal-and-tropical'));
 assert.equal(a.references.filter(r=>r.url.includes('oraclastra.com')).length,1);
 assert.ok(a.references.some(r=>r.label.includes('Fabrice Malaizé')));
 for(const l of ['en','uk'])assert.ok(a.sections.flatMap(s=>s.paragraphs).map(p=>p[l]).join(' ').includes('16°'));
});
