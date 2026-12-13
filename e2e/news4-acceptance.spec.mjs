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
 const thirdParty=[];page.on('request',r=>{if(/youtube(?:-nocookie)?\.com|ytimg\.com|stackexchange\.com/.test(new URL(r.url()).hostname))thirdParty.push(r.url());});
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:900});
  for(const locale of ['uk','en']){
   const visit=await page.goto('/'+locale+'/news/yoga');expect(visit?.ok()).toBeTruthy();
   const primary=page.getByTestId('news-primary-stories'),reserve=page.getByTestId('news-reserve-stories'),video=page.locator('section[aria-labelledby="news-watch"]'),forum=page.locator('section[aria-labelledby="news-discussions"]');
   await expect(primary).toBeVisible();await expect(reserve).toBeVisible();await expect(video).toBeVisible();await expect(forum).toBeVisible();
   await expect(primary).toContainText(locale==='uk'?'Основи поз йоги та дихальних вправ':'Yoga posture fundamentals and breathing exercises');
   await expect(video.locator('a[href^="https://www.youtube.com/watch?v="]').first()).toHaveAttribute('target','_blank');
   await expect(forum.locator('a[href^="https://fitness.stackexchange.com/questions/"]')).toContainText(locale==='uk'?'Практика асан і рухів у йозі':'Yoga posture and movement practice');
   const order=await page.evaluate(()=>['[data-testid="news-primary-stories"]','section[aria-labelledby="news-watch"]','[data-testid="news-reserve-stories"]','section[aria-labelledby="news-discussions"]'].map(s=>document.querySelector(s).getBoundingClientRect().top));
   expect(order).toEqual([...order].sort((a,b)=>a-b));expect(new Set(order).size).toBe(4);
   await expect(page.locator('iframe[src*="youtube"],img[src*="ytimg"]')).toHaveCount(0);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
  }
 }
 expect(thirdParty).toEqual([]);
 console.log('PASS: NEWS4_BROWSER_EDITORIAL_LINKS_2_LOCALES_2_WIDTHS');
});
