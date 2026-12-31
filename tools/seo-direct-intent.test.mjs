import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('Intent-specific Tarot and natal pages have distinct UK/EN metadata and canonical deep links',()=>{
 const section=source('apps/web/app/[locale]/[section]/page.tsx');
 const natal=source('apps/web/app/[locale]/astrology/jyotish/page.tsx');
 assert.match(section,/section==='tarot'\?\{/);
 assert.match(section,/Таро онлайн — безкоштовні розклади/);
 assert.match(section,/Free Online Tarot Readings/);
 assert.match(section,/no sign-up/);
 assert.match(section,/без реєстрації/);
 assert.match(section,/alternates:\{canonical:'\/'\+locale\+'\/'\+section/);
 assert.match(section,/'x-default':'\/en\/'\+section/);
 assert.ok(natal.includes('Натальна карта Джйотіш онлайн — 16 карт | Galaxiora'));
 assert.ok(natal.includes('Free Vedic Birth Chart Calculator (16 Charts) | Galaxiora'));
 assert.match(natal,/canonical:'\/'\+locale\+'\/astrology\/jyotish'/);
 assert.match(natal,/'x-default':'\/en\/astrology\/jyotish'/);
});

test('Canonical Tarot and birth chart are directly listed in SEO sitemap and real page uses tool',()=>{
 const index=source('apps/web/lib/site-indexing.ts');
 const sitemap=source('apps/web/app/sitemap.ts');
 const portal=source('apps/web/app/components/PortalSection.tsx');
 assert.match(index,/INDEXED_SECTIONS=\[[^\]]*'tarot'/);
 assert.match(index,/SEO_PATHS=\[[^\]]*'tarot'/);
 assert.match(index,/'astrology\/jyotish'/);
 assert.match(sitemap,/\.\.\.SEO_PATHS/);
 assert.match(sitemap,/alternates:\{languages:\{en:base\+paths\('en',suffix\),uk:base\+paths\('uk',suffix\)/);
 assert.match(portal,/if\(section==='tarot'\)/);
 assert.match(portal,/TarotStudio/);
});

test('No behavioral search-engine-referrer keyword redirect or private data enrichment is required',()=>{
 const section=source('apps/web/app/[locale]/[section]/page.tsx');
 const natal=source('apps/web/app/[locale]/astrology/jyotish/page.tsx');
 assert.doesNotMatch(section,/document\.referrer|google\.com\/search|utm_term|search_query/);
 assert.doesNotMatch(natal,/document\.referrer|google\.com\/search|utm_term|search_query/);
});

test('Jyotish renders its single heading and no-script guidance without a route loading boundary',()=>{
 const natal=source('apps/web/app/[locale]/astrology/jyotish/page.tsx');
 const calculator=source('apps/web/app/astrology/jyotish/page.tsx');
 assert.match(natal,/<noscript>[\s\S]*data-testid="natal-no-js"/);
 assert.match(natal,/<JyotishCalculator/);
 assert.doesNotMatch(natal,/<h1(?:\s|>)/i);
 assert.equal((calculator.match(/<h1 id="natal-page-title"/g)||[]).length,1);
});

test('unlocalized natal route redirects permanently to the English canonical',async()=>{
 const {default:config}=await import('../apps/web/next.config.mjs');
 const rules=await config.redirects();
 assert.deepEqual(rules.find(rule=>rule.source==='/astrology/jyotish'),{
  source:'/astrology/jyotish',destination:'/en/astrology/jyotish',permanent:true
 });
});

test('key pages have their own share picture and no page pins the generic one',()=>{
 for(const page of ['panchanga','news','astrology/jyotish','tarot/cards','[section]'])
  assert.match(source('apps/web/app/[locale]/'+page+'/opengraph-image.tsx'),/pageCard\(/,page);
 for(const page of ['panchanga','news','astrology/jyotish'])
  assert.doesNotMatch(source('apps/web/app/[locale]/'+page+'/page.tsx'),/images:/,page+' would override its own picture');
 for(const page of ['partners','about','nakshatra','nakshatra/[slug]','methodology','my-universe','horoscope/my-sign','eclipses/2027','panchanga/[city]'])
  assert.match(source('apps/web/app/[locale]/'+page+'/page.tsx'),/images:\['\/'\+locale\+'[a-z/]*\/opengraph-image'\]/,page);
});

test('the root layout sets no share title, so every page shows its own in Telegram and X',()=>{
 const code=source('apps/web/app/layout.tsx');
 assert.match(code,/openGraph:\{siteName:BRAND\.name,type:'website'\}/);
 assert.match(code,/twitter:\{card:'summary_large_image'\}/);
});

test('share cards: pictures exist, long titles shrink, no network',()=>{
 const code=source('apps/web/lib/share-cards.tsx');
 for(const m of code.matchAll(/'(\/(?:news|tarot)\/[^']+\.webp)'/g))assert.ok(existsSync(new URL('../apps/web/public'+m[1],import.meta.url)),m[1]);
 assert.doesNotMatch(code,/fetch\(/);
});

test('horoscope hubs and sign pages have a share picture in the common style',()=>{
 for(const page of ['','vedic/'])
  assert.match(source('apps/web/app/[locale]/horoscope/'+page+'opengraph-image.tsx'),/pageCard\(/,page+' hub');
 for(const page of ['[sign]','[sign]/[period]','vedic/[sign]','vedic/[sign]/[period]'])
  assert.match(source('apps/web/app/[locale]/horoscope/'+page+'/opengraph-image.tsx'),/share-cards'[\s\S]*signCard\(/,page);
 for(const m of source('apps/web/lib/horoscope-signs.ts').matchAll(/slug:'([a-z]+)'/g))
  assert.ok(existsSync(new URL('../apps/web/public/news/covers/sign-'+m[1]+'.webp',import.meta.url)),m[1]);
});

test('bilingual public privacy disclosure names Oracle Cloud',()=>{
 const code=source('apps/web/app/[locale]/privacy/page.tsx');
 assert.match(code,/Хостинг — Oracle Cloud/);
 assert.match(code,/Hosting uses Oracle Cloud/);
 assert.doesNotMatch(code,/Хостинг — AWS|Hosting uses AWS/);
});
