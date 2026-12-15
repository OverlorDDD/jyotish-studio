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


test('TTD presentation removes only its repeated uppercase headline in each locale',async()=>{
 const {newsTitle,storySlug}=await import('../apps/web/lib/news-public.ts');
 const uk='ANNAMACHARYA KALAMANDIRAM РЕЗОНУЄ З СПІВАМИ БХАГАВАД ГІТИ _ Annamacharya Kalamandiram резонує з віршами Бхагавад-Гіти!';
 const en='ANNAMACHARYA KALAMANDIRAM RESONATES WITH BHAGAVAD GITA CHANTS _ Annamacharya Kalamandiram resonates with Bhagavad Gita verses!';
 const item={id:'12345678-test',source:'TTD News',title:en,titleUk:uk,titleEn:en};
 assert.equal(newsTitle(item,'uk'),uk.split(' _ ')[1]);
 assert.equal(newsTitle(item,'en'),en.split(' _ ')[1]);
 const second='ШРІ ПАДМАВАТІ АММАВАРІ РАТОТСАВАМ УРОЧИСТО ВІДБУВСЯ СЕРЕД ВІДДАНИХ _ Шрі Падмаваті Аммаварі Ратхотсавам був урочисто відзначений серед натовпу відданих';
 assert.equal(newsTitle({...item,titleUk:second},'uk'),second.split(' _ ')[1]);
 assert.equal(newsTitle({...item,source:'Another source'},'uk'),uk);
 assert.equal(newsTitle({...item,source:undefined},'uk'),uk);
 const unrelated='TEMPLE FESTIVAL BEGINS TODAY _ Temple festival volunteers announce road closures';
 assert.equal(newsTitle({...item,titleEn:unrelated},'en'),unrelated);
 assert.equal(newsTitle({...item,titleEn:'NASA observes a new star'},'en'),'NASA observes a new star');
 assert.equal(storySlug(item,'uk'),storySlug({...item,source:'Another source'},'uk'));
 assert.equal(item.titleUk,uk);
});


test('NEWS5 video shelf is before main article list with a direct jump, no six-card truncation',()=>{
 const source=readFileSync(new URL('../apps/web/app/components/news/NewsPortal.tsx',import.meta.url),'utf8');
 assert.ok(source.indexOf('<NewsVideoShelf locale=')<source.indexOf('aria-labelledby="news-latest"'));
 assert.match(source,/href="#news-watch"/);
 assert.doesNotMatch(source,/videos\.slice\(0,topic\?3:6\)/);
 assert.match(source,/archiveAddedToday/);
});
