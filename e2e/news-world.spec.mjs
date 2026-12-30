import {test,expect} from '@playwright/test';

test('GalaxiNews shows only our own stories and keeps the public feed API',async({page})=>{
 const response=await page.goto('/uk/news/for-you');
 await expect(page).toHaveURL(/\/uk\/news$/);
 expect(response?.headers()['x-galaxiora-news-revision']).toBe('world-v1.8');
 await expect(page.getByTestId('today-notes')).toBeVisible();
 await expect(page.getByTestId('galaxinews-world')).toHaveCount(0);
 const feed=await page.request.get('/api/v1/news/feed?limit=12');
 expect(feed.status()).toBe(200);
 const data=await feed.json();expect(Array.isArray(data.items)).toBe(true);
 expect(data.personalized).toBe(false);
 expect((await page.request.get('/api/v1/news/feed?topic=invalid')).status()).toBe(400);
});

test('publisher articles stay in the API and never appear on the public pages',async({page})=>{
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
  // A story of another publisher is not republished: its old address leads to our topic page.
  await page.goto('/uk/news/znachennia-symvoliv-'+items[0].slice(0,8));
  await expect(page).toHaveURL(/\/uk\/news\/tarot$/);
  await expect(page.getByTestId('day-card')).toBeVisible();
  await expect(page.getByText('Значення символів у розкладах Таро')).toHaveCount(0);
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
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content',/\/(en|uk)\/news\/opengraph-image(\?|$)/);
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content',/\/(en|uk)\/news\/opengraph-image(\?|$)/);
 }
});
