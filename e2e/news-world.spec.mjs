import {test,expect} from '@playwright/test';

test('GalaxiNews automatically shows a fast initial response and never erases it after the search timer',async({page})=>{
 const item={
  id:'initial-ui-article',url:'https://example.org/story',
  title:'New perspectives on Vedic astrology',titleUk:'Новий погляд на ведичну астрологію',
  summary:'The publisher examines the history of traditional natal chart interpretation.',
  summaryUk:'Матеріал розповідає про історію традиційного трактування натальних карт.',
  source:'Example Publisher',language:'en',topic:'jyotish',tags:['jyotish','natal-charts'],
  score:30,relevance:30,publishedAt:'2026-10-26T09:00:00.000Z',publishedAccuracy:'published'
 };
 let requests=0;
 await page.route('**/api/v1/news/feed?*',async route=>{
  requests++;
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
   items:[item],total:1,articleCount:110,page:1,limit:48,lastScan:{createdAt:'2026-10-26T09:00:00.000Z',sources:10,errors:0},
   personalized:false,sort:'relevance'
  })});
 });
 await page.goto('/uk/news/for-you');
 const headline=page.getByRole('heading',{name:item.titleUk});
 await expect(headline).toBeVisible({timeout:15000});
 await expect(page.getByTestId('news-article-count')).toContainText('110 статей');
 // A fast initial request formerly won the race and was erased 320ms later.
 await page.waitForTimeout(900);
 await expect(headline).toBeVisible();
 await expect(page.getByTestId('news-summary')).toContainText('історію традиційного трактування');
 await expect(page.getByRole('button',{name:'Оновити стрічку'})).toBeVisible();
 expect(requests).toBeGreaterThanOrEqual(1);
 await page.reload();
 await expect(headline).toBeVisible({timeout:15000});
 await page.waitForTimeout(900);
 await expect(headline).toBeVisible();
});
test('GalaxiNews World is a public bilingual editorial feed with tag preferences',async({page})=>{
 const response=await page.goto('/uk/news/for-you');
 expect(response?.headers()['x-galaxiora-news-revision']).toBe('world-v1.8');
 await expect(page.getByTestId('galaxinews-world')).toBeVisible();
 await expect(page.getByRole('heading',{name:'GalaxiNews'})).toBeVisible();
 await expect(page.getByRole('search',{name:'Пошук новин'})).toBeVisible();
 const tabs=page.getByRole('navigation',{name:'Тип стрічки'});
 const search= tabs.getByRole('searchbox',{name:'Пошук новин'});
 await expect(search).toBeVisible();
 const searchBox=await search.boundingBox();
 const forMe=await tabs.getByRole('button',{name:/Мої теми/}).boundingBox();
 const tagsArea=await page.getByRole('region',{name:'Ваші інтереси'}).boundingBox();
 expect(searchBox&&forMe&&tagsArea).toBeTruthy();
 expect(searchBox.y).toBeLessThan(tagsArea.y);
 if((page.viewportSize()?.width||0)>=1000){
  expect(searchBox.x).toBeGreaterThan(forMe.x+forMe.width-5);
  expect(Math.abs(searchBox.y-forMe.y)).toBeLessThan(35);
 }
 await expect(page.getByTestId('news-article-count')).toContainText(/\d[\d\s]* статей/);
 const interestCloud=page.getByRole('region',{name:'Ваші інтереси'});
 const allTags=page.getByTestId('news-all-interest-tags');
 await expect(allTags.locator('button')).toHaveCount(12);
 await expect(allTags.getByRole('button',{name:'Астрономія'})).toBeVisible();
 await expect(page.getByText('Обери кілька тегів — вони стануть основою твоєї добірки. Поки що вибір зберігається лише в цьому браузері.')).toHaveCount(0);
 await expect(page.getByText(/Перевірка джерел приблизно кожні 15 хвилин/)).toHaveCount(0);
 await expect(page.getByTestId('news-tabs-search')).toBeVisible();
 await expect(page.getByTestId('news-article-count')).toBeVisible();
 const actualDOM=await page.evaluate(()=>({
  revision:document.querySelector('[data-testid="galaxinews-world"]')?.getAttribute('data-release'),
  searchFound:Boolean(document.querySelector('#galaxinews-search')),
  htmlText:document.body.innerText
 }));
 expect(actualDOM.revision).toBe('world-v1.8');
 expect(actualDOM.searchFound).toBe(true);
 expect(actualDOM.htmlText).not.toContain('Астрономічні матеріали не змішуються');
 expect(actualDOM.htmlText).not.toContain('Перевірка джерел приблизно кожні 15 хвилин');
 await expect(interestCloud.getByRole('button',{name:'Астрономія'})).toBeVisible();
 await expect(interestCloud.getByRole('button',{name:'Натальні карти'})).toBeVisible();
 await expect(interestCloud.getByRole('button',{name:'Мантри'})).toBeVisible();
 await expect(page.getByText('Астрономічні матеріали не змішуються з астрологічними трактуваннями автоматично.')).toHaveCount(0);

 await expect(page.locator('[data-release="world-v1.8"]')).toHaveCount(1);
 await expect(page.getByText('Перевірка джерел приблизно кожні 15 хвилин')).toHaveCount(0);
 await expect(page.getByText('Ваші інтереси',{exact:true})).toHaveCount(1);
 await expect(page.locator('header.as-header')).toHaveCount(1);
 await expect(page.getByRole('button',{name:'Таро',exact:true})).toHaveAttribute('aria-pressed','false');
 await page.getByRole('button',{name:'Таро',exact:true}).click();
 await expect(page.getByRole('button',{name:'Таро',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.reload();
 await expect(page.getByRole('button',{name:'Таро',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.getByRole('button',{name:/Мої теми/}).click();
 await expect(page.getByText('Добірка за вашими інтересами')).toBeVisible();
 const feed=await page.request.get('/api/v1/news/feed?limit=12');
 expect(feed.status()).toBe(200);
 const data=await feed.json();expect(Array.isArray(data.items)).toBe(true);
 expect(Number.isInteger(data.articleCount)).toBe(true);
 expect(data.articleCount).toBeGreaterThanOrEqual(data.total);
 expect(data.personalized).toBe(false);
 const bad=await page.request.get('/api/v1/news/feed?topic=invalid');
 expect(bad.status()).toBe(400);
 await page.goto('/en/news/for-you');
 await expect(page.getByRole('heading',{name:'GalaxiNews'})).toBeVisible();
 await expect(page.getByRole('region',{name:'Your interests'})).toBeVisible();
});

test('GalaxiNews World renders an informative paragraph and feedback from database-backed articles',async({page})=>{
 if(!process.env.DATABASE_URL)test.skip();
 const {PrismaClient}=await import('@prisma/client');
 const {randomUUID}=await import('node:crypto');
 const db=new PrismaClient(),prefix='news-ci-'+randomUUID();
 const items=[];
 try{
  for(let i=0;i<5;i++){
   const title='Tarot spread patterns and symbolism for new readers — '+prefix+' '+i;
   const id=randomUUID();
   items.push(id);
   await db.newsArticle.create({data:{
    id,urlHash:prefix+'-'+i,url:'https://example.org/editorial/'+prefix+'-'+i,title,
    source:'CI Tarot Publisher',language:'en',topic:'tarot',tags:['tarot'],
    score:200,summary:'This article introduces the structure of a Tarot spread and explains why each position matters to the interpretation.',
    summaryKind:'source_excerpt',titleUk:'Значення символів у розкладах Таро',summaryUk:'Матеріал пояснює структуру розкладу Таро та призначення кожної позиції.',imageUrl:'https://images.example.org/news-cover.jpg',imageCredit:'CI Image',publishedAt:new Date(),publishedAccuracy:'published'
   }});
  }
  const response=await page.request.get('/api/v1/news/feed?topic=tarot&limit=48');
  expect(response.status()).toBe(200);
  const data=await response.json();
  expect(data.items.some(x=>x.title.includes(prefix)&&x.summary?.includes('Tarot spread'))).toBe(true);
  const matched=await page.request.get('/api/v1/news/feed?limit=48&q='+encodeURIComponent(prefix));
  expect(matched.status()).toBe(200);
  const results=await matched.json();
  // Five publisher records intentionally describe the same event; the public feed groups them.
  expect(results.items.filter(x=>x.title.includes(prefix)).length).toBe(1);
  expect(await db.newsArticle.count({where:{id:{in:items}}})).toBe(5);
  const badSearch=await page.request.get('/api/v1/news/feed?q='+('x'.repeat(90)));
  expect(badSearch.status()).toBe(400);
  const guests=await page.request.get('/api/v1/news/admin/health');
  expect(guests.status()).toBe(401);
  await page.route('https://images.example.org/news-cover.jpg',route=>route.fulfill({
   status:200,contentType:'image/png',
   body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jlhQAAAAASUVORK5CYII=','base64')
  }));
  // This test seeds real published articles BEFORE opening the page.
  // Initial loading must display them without clicking refresh. The debounce
  // timer must NOT erase the list after the first successful request.
  await page.goto('/uk/news/for-you');
  await expect(page.getByRole('heading',{name:'Значення символів у розкладах Таро'}).first()).toBeVisible({timeout:15000});
  await page.waitForTimeout(850); // exceeds the old 320ms destructive debounce
  await expect(page.getByRole('heading',{name:'Значення символів у розкладах Таро'}).first()).toBeVisible();
  await expect(page.getByTestId('news-article-count')).toContainText(/\d+ статей/);
  await expect(page.getByText('Поки немає підтверджених матеріалів за цим фільтром.')).toHaveCount(0);
  await page.locator('#news-topic-filter').selectOption('tarot');
  const search=page.getByRole('searchbox',{name:'Пошук новин'});
  await search.fill(prefix);
  await expect(page.getByRole('heading',{name:'Результати пошуку'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Значення символів у розкладах Таро'}).first()).toBeVisible();
  await search.fill('');

  await expect(page.getByTestId('news-summary').first()).toBeVisible();
  await expect(page.getByText(/Матеріал пояснює структуру розкладу Таро/).first()).toBeVisible();
  await expect(page.getByRole('heading',{name:'Значення символів у розкладах Таро'}).first()).toBeVisible();
  await expect(page.getByText('Орієнтир за заголовком')).toHaveCount(0);
  await expect(page.getByText(/Це орієнтир за назвою матеріалу/)).toHaveCount(0);
  // Owner-approved policy (2026-11): an unlicensed publisher preview may appear
  // only as a small credited thumbnail, never enlarged, and once per photo.
  const covers=page.locator('img[src="https://images.example.org/news-cover.jpg"]');
  expect(await covers.count()).toBeLessThanOrEqual(1);
  if(await covers.count()){
   const box=await covers.first().boundingBox();
   expect(box?.width??0).toBeLessThanOrEqual(140);
  }
  await expect(page.getByTestId('news-feedback').first()).toBeVisible();
  await page.getByTestId('news-feedback').first().getByRole('button',{name:/Так, цікаво/}).click();
  await expect(page.getByTestId('news-feedback').first().getByRole('button',{name:/Так, цікаво/})).toHaveAttribute('aria-pressed','true');
 }finally{
  await db.newsArticle.deleteMany({where:{id:{in:items}}});
  await db.$disconnect();
 }
});

test('legacy astrology paths redirect permanently to the same language',async({request})=>{
 for(const locale of ['en','uk']){
  const response=await request.get('/'+locale+'/astrology',{maxRedirects:0});
  expect(response.status()).toBe(308);
  expect(response.headers().location).toBe('/'+locale+'/astrology/jyotish');
 }
});

test('both GalaxiNews hubs advertise the existing social preview',async({page})=>{
 for(const locale of ['en','uk']){
  await page.goto('/'+locale+'/news');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content',/\/opengraph-image$/);
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content',/\/opengraph-image$/);
 }
});


test('localized news home and astronomy hub preserve editorial layout on desktop and mobile',async({page})=>{
 test.setTimeout(120000);
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:900});
  for(const locale of ['uk','en'])for(const path of ['news','news/astronomy']){
   const response=await page.goto('/'+locale+'/'+path,{waitUntil:'domcontentloaded'});
   expect(response?.ok()).toBeTruthy();
   await expect(page.locator('#news-fresh-day')).toBeVisible();
   await expect(page.locator('#news-latest')).toBeVisible();
   await expect(page.locator('#news-new-formats')).toHaveCount(0);
   await expect(page.getByRole('button',{name:/^(Research|Дослідження)( |$)/})).toHaveCount(0);
   const layout=await page.evaluate(()=>({fresh:document.getElementById('news-fresh-day').getBoundingClientRect().top,latest:document.getElementById('news-latest').getBoundingClientRect().top,width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
   expect(layout.latest).toBeGreaterThan(layout.fresh);
   expect(layout.scroll).toBeLessThanOrEqual(layout.width+2);
  }
 }
});


test('NEWS4 community sidebar uses the exact localized academy and Telegram routes without interrupting the main feed',async({page})=>{
 test.setTimeout(120000);
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:900});
  for(const locale of ['uk','en']){
   const response=await page.goto('/'+locale+'/news',{waitUntil:'domcontentloaded'});
   expect(response?.ok()).toBeTruthy();
   const panel=page.getByTestId('news-community');
   await expect(panel).toHaveCount(1);
   await expect(panel.locator('a[href="/'+locale+'/academy"]')).toBeVisible();
   await expect(panel.locator('a[href="https://t.me/galaxiora_'+(locale==='uk'?'ua':'en')+'"]')).toBeVisible();
   await expect(page.locator('#news-new-formats')).toHaveCount(0);
   const layout=await page.evaluate(()=>({news:document.getElementById('news-latest').getBoundingClientRect().top,sidebar:document.querySelector('[data-testid="news-community"]').getBoundingClientRect().top,width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
   expect(layout.sidebar).toBeGreaterThanOrEqual(layout.news-2);
   expect(layout.scroll).toBeLessThanOrEqual(layout.width+2);
  }
 }
});

test('NEWS4 curated discussions are labeled, localized and do not load external frames',async({page})=>{
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:900});
  for(const locale of ['uk','en']){
   await page.goto('/'+locale+'/news/meditation');
   const shelf=page.locator('section[aria-labelledby="news-discussions"]');
   await expect(shelf).toBeVisible();
   await expect(shelf.locator('a[href^="https://buddhism.stackexchange.com/questions/"]').first()).toBeVisible();
   await expect(page.locator('iframe[src*="youtube"]')).toHaveCount(0);
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
   expect(overflow).toBeLessThanOrEqual(2);
  }
 }
});
