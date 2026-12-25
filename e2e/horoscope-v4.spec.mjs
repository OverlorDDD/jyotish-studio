import {test,expect} from '@playwright/test';
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
for(const [locale,mine,my,days] of [['uk','Мій день','Мій гороскоп на сьогодні','Найближчі сім днів'],['en','My day','My horoscope today','The next seven days']]){
 test('v4 '+locale+': hub shows the sky, 12 different days and finds the sign from one date',async({page})=>{
  await page.route('**/api/v1/horoscope/v3/passport',async route=>{
   expect(route.request().postDataJSON()).toEqual({date:'1990-07-30',zone:'Europe/Kyiv'});
   await route.fulfill({contentType:'application/json',body:JSON.stringify({western:{sunSign:5},vedic:{sunSign:4,moonSigns:[7],nakshatra:null},ayanamshaDegrees:23.7,timeKnown:false})});
  });
  await page.goto('/'+locale+'/horoscope');
  await expect(page.getByTestId('sky-line')).toContainText(locale==='uk'?'Місяць':'Moon');
  const rows=page.getByTestId('signs-v4').getByRole('listitem');
  await expect(rows).toHaveCount(12);
  expect(new Set(await rows.locator('strong').allTextContents()).size).toBe(12);
  await page.locator('#bs-date').fill('1990-07-30');
  await page.getByRole('button',{name:mine}).click();
  const link=page.getByRole('link',{name:my});
  await expect(link).toHaveAttribute('href','/'+locale+'/horoscope/leo');
  // Only the resulting signs are remembered, never the birth date.
  expect(JSON.stringify(await page.evaluate(()=>({...localStorage})))).not.toContain('1990');
  await link.click();
  await expect(page).toHaveURL(new RegExp('/'+locale+'/horoscope/leo$'));
  await expect(page.getByTestId('day-head')).not.toBeEmpty();
  await expect(page.getByRole('heading',{name:days})).toBeVisible();
  await expect(page.getByTestId('sign-next-week').getByRole('listitem')).toHaveCount(7);
  await expect(page.getByRole('link',{name:'Telegram'})).toHaveAttribute('href',/t\.me\/share\/url\?url=https%3A%2F%2Fgalaxiora\.com/);
 });
 test('v4 '+locale+': no horizontal overflow and tomorrow never says today',async({page})=>{
  for(const width of [390,320]){
   await page.setViewportSize({width,height:800});
   for(const path of ['/horoscope','/horoscope/scorpio','/horoscope/scorpio/week']){await page.goto('/'+locale+path);expect(await noOverflow(page),path+' '+width).toBe(true);}
  }
  await page.goto('/'+locale+'/horoscope/leo/tomorrow');
  await expect(page.getByTestId('sign-hours')).not.toContainText(locale==='uk'?/сьогодні/i:/\btoday\b/i);
 });
}
