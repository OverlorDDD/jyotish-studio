import {test,expect} from '@playwright/test';
test('NEWS4 real API and server-rendered editorial order, links, expiry, locale and responsive layout',async({page})=>{
 test.setTimeout(90000);
 expect(process.env.NEWS4_ACCEPTANCE).toBe('1');
 const response=await page.request.get('/api/v1/news/references');expect(response.ok()).toBeTruthy();
 const refs=(await response.json()).items;
 expect(refs.filter(r=>r.format==='video')).toHaveLength(8);
 expect(refs.filter(r=>r.format==='forum')).toHaveLength(6);
 expect(new Set(refs.filter(r=>r.format==='video').map(r=>r.topic)).size).toBe(8);
 expect(JSON.stringify(refs)).not.toMatch(/99999999999|88888888888|NOT_PUBLIC_/);
 const feed=await page.request.get('/api/v1/news/feed?scope=portal&topic=yoga&sort=editorial&lang=uk&limit=1');expect(feed.ok()).toBeTruthy();
 const a=await feed.json();expect(a.items[0].editorialTier).toBe('primary');expect(a.items[0].id).toBe('aaaaaaaa-news4-primary');
 const second=await page.request.get('/api/v1/news/feed?scope=portal&topic=yoga&sort=editorial&lang=uk&limit=1&page=2');expect(second.ok()).toBeTruthy();
 expect((await second.json()).items[0].id).toBe('bbbbbbbb-news4-reserve');
 const thirdParty=[];await page.route('https://i.ytimg.com/**',route=>route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jGYoAAAAASUVORK5CYII=','base64')}));page.on('request',r=>{if(/youtube(?:-nocookie)?\.com|ytimg\.com|stackexchange\.com/.test(new URL(r.url()).hostname)&&new URL(r.url()).hostname!=='i.ytimg.com')thirdParty.push(r.url());});
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:900});
  for(const locale of ['uk','en']){
   const visit=await page.goto('/'+locale+'/news/yoga');expect(visit?.ok()).toBeTruthy();
   const primary=page.getByTestId('news-primary-stories'),reserve=page.getByTestId('news-reserve-stories'),video=page.locator('section[aria-labelledby="news-watch"]'),forum=page.locator('section[aria-labelledby="news-discussions"]');
   await expect(primary).toBeVisible();await expect(reserve).toBeVisible();await expect(video).toBeVisible();await expect(forum).toBeVisible();
   await expect(primary).toContainText(locale==='uk'?'Основи поз йоги та дихальних вправ':'Yoga posture fundamentals and breathing exercises');
   await expect(video.locator('a[href^="https://www.youtube.com/watch?v="]').first()).toHaveAttribute('target','_blank');
   await expect(forum.locator('a[href^="https://fitness.stackexchange.com/questions/"]')).toContainText(locale==='uk'?'Практика асан і рухів у йозі':'Yoga posture and movement practice');
   const order=await page.evaluate(()=>['section[aria-labelledby="news-watch"]','[data-testid="news-primary-stories"]','[data-testid="news-reserve-stories"]','section[aria-labelledby="news-discussions"]'].map(s=>document.querySelector(s).getBoundingClientRect().top));
   expect(order).toEqual([...order].sort((a,b)=>a-b));expect(new Set(order).size).toBe(4);
   await expect(page.locator('iframe[src*="youtube"]')).toHaveCount(0);
   await expect(video.locator('img[src^="https://i.ytimg.com/vi/"]')).toHaveCount(1);
   await expect(video.locator('img')).toHaveAttribute('referrerpolicy','no-referrer');
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
  }
 }
 expect(thirdParty).toEqual([]);
 console.log('PASS: NEWS4_BROWSER_EDITORIAL_LINKS_2_LOCALES_2_WIDTHS');
});


test('NEWS4 real headline stress: compact fresh cards and readable TTD titles in both locales',async({page},testInfo)=>{
 test.setTimeout(120000);
 expect(process.env.NEWS4_ACCEPTANCE).toBe('1');
 const {PrismaClient}=await import('@prisma/client');
 const db=new PrismaClient();
 const rows=[
  ['fac10001','TTD News','https://news.tirumala.org/news4-visual-a','ANNAMACHARYA KALAMANDIRAM RESONATES WITH BHAGAVAD GITA CHANTS _ Annamacharya Kalamandiram resonates with Bhagavad Gita verses!','ANNAMACHARYA KALAMANDIRAM РЕЗОНУЄ З СПІВАМИ БХАГАВАД ГІТИ _ Annamacharya Kalamandiram резонує з віршами Бхагавад-Гіти!','vedic'],
  ['fac10002','TTD News','https://news.tirumala.org/news4-visual-b','SRI PADMAVATHI AMMAVARI RATHOTSAVAM CELEBRATED AMONG DEVOTEES _ Sri Padmavathi Ammavari Rathotsavam celebrated among devotees','ШРІ ПАДМАВАТІ АММАВАРІ РАТОТСАВАМ УРОЧИСТО ВІДБУВСЯ СЕРЕД ВІДДАНИХ _ Шрі Падмаваті Аммаварі Ратхотсавам був урочисто відзначений серед натовпу відданих','vedic'],
  ['fac10003','EarthSky','https://earthsky.org/news4-visual-c','Three newborn exomoons orbiting a giant planet in the Orion Nebula?','3 новонароджені екзомісяці, що обертаються навколо гігантської планети в туманності Оріона?','astronomy'],
  ['fac10004','EarthSky','https://earthsky.org/news4-visual-d','Orion the Hunter','Оріон Мисливець','astronomy'],
  ['fac10005','AstroSage Magazine','https://astrosage.com/news4-visual-e','Weekly Tarot horoscope: discover what the cards reveal for all twelve zodiac signs','Щотижневий гороскоп Таро: дізнайтеся, що відкривають карти для всіх 12 знаків зодіаку','tarot'],
  ['fac10006','NASA Science','https://science.nasa.gov/news4-visual-f','APOD: Geminid meteors above the MAGIC telescopes','APOD: Метеори Джемінідів над телескопами MAGIC','astronomy']
 ];
 const ids=rows.map(r=>r[0]+'-news4-ui');
 try{
  await db.newsArticle.createMany({data:rows.map(([key,source,url,title,titleUk,topic],i)=>({
   id:ids[i],urlHash:ids[i],source,url,title,titleEn:title,titleUk,topic,language:'en',tags:[topic],score:50,publishedAt:new Date(Date.now()-(i+1)*60000),publishedAccuracy:'published',status:'PUBLISHED',
   ...(i===2?{imageUrl:'https://images.example.org/news4-cover.jpg',imageCredit:'Fixture credit',imageLicense:'CC BY 4.0'}:{})
  }))});
  for(const width of [1798,1440,768,390,320]){
   await page.setViewportSize({width,height:900});
   for(const locale of ['uk','en']){
    await page.goto('/'+locale+'/news',{waitUntil:'domcontentloaded'});
    const cards=page.getByTestId('news-fresh-card');
    for(const id of ids)await expect(page.locator('[data-testid="news-fresh-card"][data-story-id="'+id+'"]')).toBeVisible();
    const first=page.locator('[data-testid="news-fresh-card"][data-story-id="'+ids[0]+'"] h3');
    const clean=rows[0][locale==='uk'?4:3].split(' _ ')[1];
    await expect(first).toHaveText(clean);
    await expect(first).toHaveAttribute('title',clean);
    const geometry=await cards.evaluateAll(nodes=>nodes.map(el=>{
     const rect=el.getBoundingClientRect(),h=el.querySelector('h3'),b=h.getBoundingClientRect(),cs=getComputedStyle(h),thumb=el.querySelector('img')?.getBoundingClientRect();
     return {x:rect.x,y:rect.y,w:rect.width,h:rect.height,titleH:b.height,line:parseFloat(cs.lineHeight),thumbW:thumb?.width||0,overflow:el.scrollWidth-el.clientWidth,metaBottom:el.querySelector('h3+span').getBoundingClientRect().bottom};
    }));
    expect(geometry.length).toBeGreaterThanOrEqual(6);
    for(const card of geometry){
     expect(card.titleH).toBeLessThanOrEqual(card.line*3+1);
     expect(card.h).toBeLessThanOrEqual(190);
     expect(card.thumbW).toBeLessThanOrEqual(102);
     expect(card.overflow).toBeLessThanOrEqual(2);
    }
    expect(Math.max(...geometry.map(c=>c.h))-Math.min(...geometry.map(c=>c.h))).toBeLessThanOrEqual(2);
    expect(new Set(geometry.map(c=>Math.round(c.x))).size).toBe(width>1000?3:width>640?2:1);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
    await page.locator('section[aria-labelledby="news-fresh-day"]').screenshot({path:testInfo.outputPath('news-fresh-'+locale+'-'+width+'.png'),animations:'disabled'});
   }
  }
 }finally{await db.newsArticle.deleteMany({where:{id:{in:ids}}});await db.$disconnect();}
 console.log('PASS: NEWS4_FRESH_HEADLINE_GEOMETRY_10_VIEWPORT_LOCALE_CASES');
});


test('NEWS5 home shows all eight video topics before article feed, link-only at five widths',async({page},testInfo)=>{
 test.setTimeout(120000);
 await page.route('https://i.ytimg.com/**',route=>route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jGYoAAAAASUVORK5CYII=','base64')}));
 for(const width of [1798,1440,768,390,320]){
  await page.setViewportSize({width,height:900});
  for(const locale of ['uk','en']){
   await page.goto('/'+locale+'/news',{waitUntil:'domcontentloaded'});
   const video=page.locator('section[aria-labelledby="news-watch"]');
   await expect(video.locator('[data-video-topic]')).toHaveCount(8);
   const geometry=await video.evaluate(el=>({top:el.getBoundingClientRect().top,articles:document.getElementById('news-latest').getBoundingClientRect().top,topics:new Set([...el.querySelectorAll('[data-video-topic]')].map(e=>e.dataset.videoTopic)).size,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,heights:[...el.querySelectorAll('[data-video-topic]')].map(e=>e.getBoundingClientRect().height)}));
   expect(geometry.top).toBeLessThan(geometry.articles);expect(geometry.top).toBeGreaterThan(0);expect(geometry.topics).toBe(8);expect(geometry.overflow).toBeLessThanOrEqual(2);
   expect(Math.max(...geometry.heights)-Math.min(...geometry.heights)).toBeLessThanOrEqual(2);
   await expect(page.locator('a[href="#news-watch"]')).toBeVisible();
   await expect(page.locator('iframe[src*="youtube"]')).toHaveCount(0);
   await expect(video.locator('img[src^="https://i.ytimg.com/vi/"]')).toHaveCount(8);
   await video.screenshot({path:testInfo.outputPath('news5-video-'+locale+'-'+width+'.png'),animations:'disabled'});
  }
 }
 console.log('PASS: NEWS5_VISIBLE_VIDEO_SHELF_10_VIEWPORT_LOCALE_CASES');
});

// NEWS6 follow-up history contains private operational evidence.
test("NEWS6 funnel requires administrative authentication",async({request})=>{
 const blocked=await request.get("/api/v1/news/admin/funnel");
 expect([401,403]).toContain(blocked.status());
});
