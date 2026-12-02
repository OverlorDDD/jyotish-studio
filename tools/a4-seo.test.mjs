import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {publicSiteOrigin,publicIndexingEnabled,SEO_PATHS,indexRobots} from '../apps/web/lib/site-indexing.ts';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const previous={site:process.env.NEXT_PUBLIC_SITE_URL,noindex:process.env.SITE_NOINDEX};
test('A4 index gate requires configured HTTPS hostname and no preview noindex',()=>{
 try{
  delete process.env.NEXT_PUBLIC_SITE_URL;delete process.env.SITE_NOINDEX;
  assert.equal(publicSiteOrigin(),null);assert.equal(publicIndexingEnabled(),false);
  for(const url of ['http://localhost:3000','http://example.org','https://127.0.0.1','https://example.org/path','https://user:pass@example.org']){
   process.env.NEXT_PUBLIC_SITE_URL=url;
   assert.equal(publicIndexingEnabled(),false,url);
  }
  process.env.NEXT_PUBLIC_SITE_URL='https://galaxiora.example';
  assert.equal(publicIndexingEnabled(),false,'explicit SITE_NOINDEX=0 required');
  process.env.SITE_NOINDEX='0';
  assert.equal(publicIndexingEnabled(),true);
  assert.equal(indexRobots().index,true);assert.equal(indexRobots(false).index,false);
  process.env.SITE_NOINDEX='1';assert.equal(publicIndexingEnabled(),false);
 }finally{
  for(const [key,value] of [['NEXT_PUBLIC_SITE_URL',previous.site],['SITE_NOINDEX',previous.noindex]]){
   if(value===undefined)delete process.env[key];else process.env[key]=value;
  }
 }
});
test('A4 sitemap enumerates published tools but no future content or private views',()=>{
 // The sitemap grows as new PUBLIC, real guides are published. Do not pin
 // this 2026-10 list and reject approved pages in later releases.
 for(const path of ['about','about-me','tarot','tarot/cards','astrology/jyotish',
  'astrology/moon-sign-vs-sun-sign','yoga','pedia','pedia/glossary','horoscope','panchanga',
  'eclipses/2027','news','community','methodology'])
  assert.ok(SEO_PATHS.includes(path), 'published canonical route missing: '+path);
 assert.equal(new Set(SEO_PATHS).size, SEO_PATHS.length, 'no duplicate canonical pages');
 assert.ok(!SEO_PATHS.includes(''),'domain root is a duplicate alias, not a separate canonical sitemap route');
 assert.ok(!read('apps/web/app/sitemap.ts').includes("url:base+'/'"),'the EN canonical tool supersedes the duplicate root in sitemap');
 for(const p of SEO_PATHS)assert.ok(!/account|admin|personal/.test(p));
 assert.ok(SEO_PATHS.includes('news')&&SEO_PATHS.includes('community')&&SEO_PATHS.includes('panchanga'));
 assert.ok(!SEO_PATHS.includes('astrology'),'redirecting alias must not be indexed');
 assert.ok(!SEO_PATHS.includes('learn'),'legacy /learn is a permanent redirect, not a canonical');
 const redirects=read('apps/web/next.config.mjs');
 assert.ok(redirects.includes("source:'/'+locale+'/learn'"));
 assert.ok(redirects.includes("destination:'/'+locale+'/pedia'"));
 assert.ok(redirects.includes('permanent:true'));
 assert.ok(SEO_PATHS.includes('about'),'official about page should be discoverable');
 const source=read('apps/web/app/[locale]/[section]/page.tsx');
 assert.ok(source.includes('indexRobots(INDEXED_SECTIONS.some('));
 assert.ok(read('apps/web/app/sitemap.ts').includes('publicIndexingEnabled()'));
 assert.ok(read('apps/web/app/robots.ts').includes('disallow'));
});
test('A4 accessible navigation, locale and non-indexable private screens remain explicit',()=>{
 const root=read('apps/web/app/layout.tsx'),shell=read('apps/web/app/components/PortalShell.tsx');
 const mw=read('apps/web/middleware.ts');
 assert.ok(root.includes('lang={locale}'));
 assert.ok(mw.includes('x-galaxiora-locale'));
 assert.ok(shell.includes('as-skip-link'));
 const skip=read('apps/web/app/components/SkipToContent.tsx');
 assert.ok(skip.includes('href="#main-content"'));
 assert.ok(read('apps/web/lib/skip-to-content.ts').includes('main.focus('));
 assert.ok(read('apps/web/app/layout.tsx').includes('SKIP_TO_CONTENT_SCRIPT'));
 assert.ok(read('apps/web/lib/skip-to-content.ts').includes("document.addEventListener('keydown',activate,true)"));
 assert.ok(shell.includes('<SkipToContent className="as-skip-link">'));
 assert.ok(shell.includes('id="main-content"'));
 for(const p of ['account','admin'])
  assert.ok(read('apps/web/app/[locale]/'+p+'/page.tsx').includes('index:false'));
});
