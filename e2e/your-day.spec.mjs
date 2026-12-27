import {test,expect} from '@playwright/test';
import {enterSyntheticBirthFields} from './n4-rc-legacy-compat.mjs';
const birth={date:'2000-03-20',time:'12:00',latitude:51.5074,longitude:-0.1278,timeZone:'Europe/London'};
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
const remembered=(page,v)=>page.addInitScript(x=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');localStorage.setItem('gx-horo-sign',x);}},JSON.stringify(v));
for(const locale of ['uk','en']){
 const uk=locale==='uk',path='/'+locale+'/astrology/jyotish';
 test('a returning guest meets the day of the remembered sign '+locale,async({page})=>{
  await remembered(page,{western:'leo',vedic:'libra'});await page.goto(path);
  const day=page.getByTestId('your-day');await expect(day).toHaveAttribute('aria-busy','false');
  await expect(day).toContainText(uk?'Терези':'Libra');await expect(day.locator('a[href="/'+locale+'/horoscope/vedic/libra"]')).toBeVisible();
  // The same words as on the horoscope page of that sign.
  const step=await day.locator('p').nth(2).innerText();expect(step.length).toBeGreaterThan(10);
  expect((await (await page.request.get('/'+locale+'/horoscope/vedic/libra')).text()).replace(/&#x27;/g,"'")).toContain(step);
  for(const width of [320,390,1280]){await page.setViewportSize({width,height:800});expect(await noOverflow(page),String(width)).toBe(true);}
  await day.getByRole('button').click();await expect(day).toHaveCount(0);await expect(page.locator('#natal-birth-date')).toBeFocused();
  await page.reload();await expect(page.getByTestId('passport-start')).toBeEnabled();await expect(day).toHaveCount(0);
 });
 test('a new chart ends with the day of its Moon and the next steps '+locale,async({page})=>{
  await page.goto(path);await expect(page.getByTestId('your-day')).toHaveCount(0);
  await enterSyntheticBirthFields(page,birth);await page.locator('.jy-calc-btn').click();
  await expect(page.getByTestId('your-day').locator('a[href="/'+locale+'/horoscope/vedic/virgo"]')).toBeVisible({timeout:25000});
  const next=page.getByTestId('next-steps');
  for(const href of ['/'+locale+'/panchanga','/'+locale+'/horoscope/compatibility',uk?'https://t.me/galaxiora_ua':'https://t.me/galaxiora_en'])await expect(next.locator('a[href="'+href+'"]')).toBeVisible();
  await expect(next.locator('a[href^="/'+locale+'/nakshatra/"]')).toHaveCount(1);
  expect(await page.evaluate(()=>JSON.stringify({...localStorage}))).not.toContain('2000');
 });
}
test('an unknown Moon never keeps the sign of the previous person',async({page})=>{
 await remembered(page,{western:'aries',vedic:'aries'});
 await page.route('**/api/v1/horoscope/v3/passport',r=>r.fulfill({json:{western:{sunSign:5},vedic:{sunSign:4,moonSigns:[7,8]},ayanamshaDegrees:23.7,timeKnown:false}}));
 await page.goto('/uk/astrology/jyotish');await expect(page.getByTestId('your-day')).toContainText('Овен');
 await page.locator('#natal-birth-date').fill('1990-07-30');await page.getByTestId('passport-start').click();
 await expect(page.getByTestId('passport-card')).toBeVisible();await expect(page.getByTestId('your-day')).toHaveCount(0);
 await page.reload();const day=page.getByTestId('your-day');await expect(day).toContainText('Лев');
 await expect(day.locator('a[href="/uk/horoscope/leo"]')).toBeVisible();
});
test('an account chart opens with the day first, then the words about the person',async({page})=>{
 const id='11111111-1111-4111-8111-111111111111',own={id,date:birth.date,place:'London',primary:true};
 const chart=await (await page.request.post('/api/v1/charts/calculate',{data:birth})).json();
 await page.route('**/api/v1/personal/horoscope/signs',r=>r.fulfill({json:{status:'available',chart:own,signs:{westernSun:12,vedicSun:12,moon:6,lagna:4,nakshatra:{index:13,name:'Hasta',pada:1}},charts:[own]}}));
 await page.route('**/api/v1/account/charts/**',r=>r.fulfill({json:{chart,report:null}}));
 await page.goto('/uk/astrology/jyotish');
 const day=page.getByTestId('your-day'),words=page.getByTestId('natal-highlights');
 await expect(words).toBeVisible({timeout:25000});await expect(day).toHaveCount(1);
 expect((await day.boundingBox()).y).toBeLessThan((await words.boundingBox()).y);
});
