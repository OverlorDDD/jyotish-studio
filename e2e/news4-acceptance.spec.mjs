import {test,expect} from '@playwright/test';
test('GNR restored bilingual feed excludes reference panels and preserves responsive layout',async({page})=>{
 test.setTimeout(120000);
 expect(process.env.NEWS4_ACCEPTANCE).toBe('1');
 const refs=await page.request.get('/api/v1/news/references');
 expect(refs.status()).toBe(404);
 const feed=await page.request.get('/api/v1/news/feed?scope=portal&topic=yoga&sort=latest&lang=uk&limit=24');
 expect(feed.ok()).toBeTruthy();
 const data=await feed.json();
 expect(data.items.length).toBeGreaterThan(0);
 expect(data.items.some(i=>i.id==='aaaaaaaa-news4-primary')).toBeTruthy();
 for(const width of [1440,390,320]){
  await page.setViewportSize({width,height:900});
  for(const locale of ['uk','en']){
   for(const topic of ['', '/yoga','/astronomy']){
    const visit=await page.goto('/'+locale+'/news'+topic);
    expect(visit?.ok()).toBeTruthy();
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('section[aria-labelledby="news-latest"]')).toBeVisible();
    await expect(page.locator('section[aria-labelledby="news-watch"],section[aria-labelledby="news-discussions"],section[aria-labelledby="news-video"],iframe[src*="youtube"],img[src*="ytimg"]')).toHaveCount(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
   }
   await page.goto('/'+locale+'/news/yoga');
   await expect(page.getByText(locale==='uk'?'Основи поз йоги та дихальних вправ':'Yoga posture fundamentals and breathing exercises',{exact:true}).first()).toBeVisible();
  }
 }
});
