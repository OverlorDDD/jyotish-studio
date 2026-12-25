import {test,expect} from '@playwright/test';
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
for(const locale of ['uk','en']){
 const uk=locale==='uk';
 test('own news '+locale+': an event, a line for my sign and the card of the day',async({page})=>{
  await page.route('**/api/v1/personal/horoscope/signs',r=>r.fulfill({status:401,json:{}}));
  await page.goto('/'+locale+'/news');
  await expect(page.locator('h1')).toHaveText(uk?'Що зараз на небі':'What is in the sky now');
  const lens=page.getByTestId('sign-lens');
  await lens.getByRole('button',{name:uk?'Скорпіон':'Scorpio'}).click();
  await expect(lens).toContainText(uk?'Скорпіон.':'Scorpio.');
  await page.reload();
  await expect(lens.getByRole('button',{name:uk?'Скорпіон':'Scorpio'})).toHaveAttribute('aria-pressed','true');
  const card=page.getByTestId('day-card');
  await expect(card.getByRole('link')).toHaveCount(0);
  await card.getByRole('button').click();
  await expect(card.getByRole('link')).toHaveAttribute('href',new RegExp('/'+locale+'/tarot/cards/'));
  await expect(page.getByTestId('today-notes').getByRole('listitem')).toHaveCount(7);
 });
 test('own news '+locale+': every topic has something for today and fits a phone',async({page})=>{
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
