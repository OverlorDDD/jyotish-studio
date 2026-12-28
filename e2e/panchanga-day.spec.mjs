import {test,expect} from '@playwright/test';
for(const lang of ['uk','en']){
 test(lang+' Panchanga answers in the first HTML: tithi, nakshatra and Rahu Kalam of today',async({page,request})=>{
  const html=await (await request.get('/'+lang+'/panchanga')).text();
  expect(html).toContain('data-testid="panchanga-sky-today"');
  expect(html).not.toContain(lang==='uk'?'Визначаємо місто':'Finding your city');
  expect(html).toContain(lang==='uk'?'Тітхі й накшатра сьогодні':'Tithi and nakshatra today');
  // A link to another date never flashes the default day.
  expect(await (await request.get('/'+lang+'/panchanga?date=2026-11-03')).text()).not.toContain('data-testid="panchanga-sky-today"');
  await page.goto('/'+lang+'/panchanga');
  const sky=page.getByTestId('panchanga-sky-today');
  await expect(sky.locator('dt')).toHaveCount(3);
  await expect(sky.getByRole('link')).toHaveAttribute('href',new RegExp('^/'+lang+'/nakshatra/[a-z-]+$'));
  await expect(page.locator('#cities details[open]')).toHaveCount(1);
  for(const width of [320,390,1280]){
   await page.setViewportSize({width,height:850});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
  }
 });
}
