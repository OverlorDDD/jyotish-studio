import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('debounced search never clears loaded articles on mount or input changes',()=>{
 const code=readFileSync(new URL('../apps/web/app/components/NewsWorld.tsx',import.meta.url),'utf8');
 const start=code.indexOf('useEffect(()=>{',code.indexOf('const [search,setSearch]'));
 const end=code.indexOf('},[search]);',start);
 assert.ok(start>=0&&end>start);
 const effect=code.slice(start,end);
 assert.ok(effect.includes('setQuery('));
 assert.equal(effect.includes('setItems([])'),false);
});


test('localized editorial portal exposes only approved link-only video and forum formats',()=>{
 const source=readFileSync(new URL('../apps/web/app/components/news/NewsPortal.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../apps/api/src/news-reference.ts',import.meta.url),'utf8');
 const shelf=readFileSync(new URL('../apps/web/app/components/news/NewsVideoShelf.tsx',import.meta.url),'utf8');
 const discussions=readFileSync(new URL('../apps/web/lib/news-discussions.ts',import.meta.url),'utf8');
 assert.doesNotMatch(source,/NewsReferencePanel|news-new-formats/);
 assert.match(source,/fetchNewsReferences\(topic\)/);
 assert.match(source,/references\.filter\(r=>r\.format==='video'\)/);
 assert.match(discussions,/r\.format==='forum'&&validReference\(r\)/);
 assert.match(backend,/runtimeReferenceSources\(\)/);
 assert.match(backend,/NEWS_YOUTUBE_PUBLIC_APPROVED==='1'/);
 assert.match(backend,/NEWS_STACKEXCHANGE_LINKS_ENABLED==='1'/);
 assert.match(shelf,/v\.format==='video'&&validReference\(v\)/);
 assert.doesNotMatch(shelf,/<iframe|<img|autoplay|embedApproved/);
 assert.ok(source.indexOf('aria-labelledby="news-fresh-day"')<source.indexOf('aria-labelledby="news-latest"'));
 assert.match(source,/NewsMore locale=\{locale\}/);
});
