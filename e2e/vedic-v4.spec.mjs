import {test,expect} from '@playwright/test';
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
for(const locale of ['uk','en']){
 const uk=locale==='uk',root='/'+locale+'/horoscope/vedic';
 test('vedic v4 '+locale+': hub and sign pages speak the language of Jyotish',async({page})=>{
  await page.goto(root);
  await expect(page.getByTestId('vedic-sky')).toContainText(uk?'накшатра':'nakshatra');
  const rows=page.getByTestId('vedic-signs').getByRole('listitem');
  await expect(rows).toHaveCount(12);expect(new Set(await rows.locator('strong').allTextContents()).size).toBe(12);
  await rows.nth(7).getByRole('link').click();
  await expect(page).toHaveURL(new RegExp(root+'/scorpio$'));
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.getByTestId('chandrashtama')).toContainText(uk?' до ':' to ');
  await expect(page.getByTestId('vedic-tara').getByRole('listitem')).toHaveCount(3);
  await expect(page.getByTestId('vedic-gochara').getByRole('listitem')).toHaveCount(7);
  await expect(page.locator('main')).not.toContainText(/\d\/5/);
 });
 test('vedic v4 '+locale+': every period fits a phone and other days never say today',async({page})=>{
  for(const width of [1280,390,320])for(const p of ['','/scorpio','/scorpio/tomorrow','/scorpio/week','/scorpio/month']){
   await page.setViewportSize({width,height:800});const r=await page.goto(root+p);expect(r.status(),p).toBe(200);expect(await noOverflow(page),p+' '+width).toBe(true);}
  await page.goto(root+'/leo/tomorrow');
  await expect(page.getByTestId('day-head').locator('..')).not.toContainText(uk?/сьогодні/i:/\btoday\b/i);
 });
}
