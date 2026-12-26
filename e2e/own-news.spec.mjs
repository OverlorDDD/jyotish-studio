import {test,expect} from '@playwright/test';
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
for(const locale of ['uk','en']){
 const uk=locale==='uk';
 test('news '+locale+': a big story, horoscopes, what changes soon and the card of the day',async({page})=>{
  await page.goto('/'+locale+'/news');
  await expect(page.locator('h1')).toHaveText(uk?'Новини астрології та неба':'Astrology and sky news');
  const lead=page.getByTestId('news-lead');
  await expect(lead.locator('h3').first()).toBeVisible();
  await expect(page.getByTestId('news-signs').getByRole('link')).toHaveCount(12);
  await expect(page.getByTestId('news-coming').getByRole('listitem').first()).toBeVisible();
  // No terms on the first screens: a reader should not need a glossary.
  expect(await page.locator('main').innerText()).not.toMatch(uk?/Шукра|Будга|Мангал| у восьмому/:/Shukra|Budha|Mangal|in the eighth/);
  const card=page.getByTestId('day-card');
  await card.getByRole('button').click();
  await expect(card.getByRole('link')).toHaveAttribute('href',new RegExp('/'+locale+'/tarot/cards/'));
  const broken=await page.evaluate(async()=>{const bad=[];for(const i of document.querySelectorAll('main img')){i.loading='eager';try{await i.decode();}catch{bad.push(i.src);}}return bad;});
  expect(broken).toEqual([]);
  const link=lead.locator('h3 a').first(),href=await link.getAttribute('href');
  await link.click();await expect(page).toHaveURL(new RegExp(href.split('?')[0]+'(\\?|$)'));
  await expect(page.locator('h1').first()).toBeVisible();
  if(href.includes('/news/'))await expect(page.locator('article img').first()).toBeVisible();
 });
 test('news '+locale+': every topic has something for today and fits a phone',async({page})=>{
  for(const width of [1280,390,320])for(const t of ['','/astrology','/jyotish','/astronomy','/tarot','/yoga','/meditation','/vedic','/self-development']){
   await page.setViewportSize({width,height:800});const r=await page.goto('/'+locale+'/news'+t);
   expect(r.status(),t).toBe(200);expect(await noOverflow(page),t+' '+width).toBe(true);
   await expect(page.getByTestId('today-notes').locator('h3').first()).toBeVisible();
  }
 });
}
test('the forum is reachable but closed for search until it has discussions',async({page,request})=>{
 await page.goto('/uk/community');
 await expect(page.locator('meta[name=robots]')).toHaveAttribute('content',/noindex/);
 expect(await (await request.get('/sitemap.xml')).text()).not.toContain('/community');
});
