import {test,expect} from '@playwright/test';
for(const lang of ['uk','en']){
 test(lang+' natal page ends with one guide, five main sections and a short list of links',async({page})=>{
  await page.goto('/'+lang+'/astrology/jyotish');
  const hub=page.locator('[data-testid="site-sections-hub"]');
  await expect(hub.locator('ul').first().getByRole('link')).toHaveCount(5);
  expect(await hub.locator('ul').nth(1).getByRole('link').count()).toBeGreaterThanOrEqual(9);
  await expect(page.getByTestId('r33-jyotish-guide').locator('h3')).toHaveCount(4);
  await expect(page.getByTestId('r33-jyotish-guide').locator('a[href="/'+lang+'/pedia/how-to-read-vedic-d1-chart"]')).toHaveCount(1);
  await expect(page.getByTestId('g32-organic-jyotish')).toHaveCount(0);
  // The strip exists only where the academy is switched on (tools/site-sections-hub.test.mjs checks its links).
  const strip=page.getByTestId('course-strip');
  if(await strip.count())await expect(strip.getByRole('link')).toHaveAttribute('href',lang==='uk'?'/uk/pedia':'/en/academy');
  if(lang==='uk'){
   const text=await page.locator('main').innerText();
   expect(text).not.toMatch(/(?<![а-яіїєґ’])(?:твій|твоя|твоє|твої|твого|твоєї|Введи|Обери|Почни|Перевір|Укажи|Постав)(?![а-яіїєґ’])/i);
  }
 });
}
test('the lower page fits narrow screens',async({page})=>{
 await page.goto('/uk/astrology/jyotish');
 for(const width of [320,390,768,1280]){
  await page.setViewportSize({width,height:850});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
 }
});
