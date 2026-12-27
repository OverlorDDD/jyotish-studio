import {test,expect} from '@playwright/test';
import {enterSyntheticBirthFields,openFullBirthForm} from './n4-rc-legacy-compat.mjs';
const signs=(west,vedic,moonSigns)=>({western:{sunSign:west},vedic:{sunSign:vedic,moonSigns,nakshatra:null},ayanamshaDegrees:23.7,timeKnown:false});
const passport=(page,body)=>page.route('**/api/v1/horoscope/v3/passport',route=>route.fulfill({json:body}));
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
const birth={date:'2000-03-20',time:'12:00',latitude:51.5074,longitude:-0.1278,timeZone:'Europe/London'};
for(const locale of ['uk','en']){
 const uk=locale==='uk',path='/'+locale+'/astrology/jyotish';
 test('a calculated chart starts with words about the person '+locale,async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto(path);
  await enterSyntheticBirthFields(page,birth);await page.locator('.jy-calc-btn').click();
  const words=page.getByTestId('natal-highlights');await expect(words).toBeVisible({timeout:25000});
  const items=words.getByRole('listitem');await expect(items).toHaveCount(4);
  // The same verified reading, not a second set of claims.
  const reading=await page.getByTestId('reader10').innerText();
  expect(reading).toContain((await items.first().locator('p').innerText()).trim());
  await page.evaluate(()=>scrollTo(0,0));
  expect((await items.first().boundingBox()).y,'visible without scrolling').toBeLessThan(500);
  await expect(page.getByTestId('n4-rc-explorer')).toBeHidden();
  await page.locator('#expert-data > summary').click();
  await expect(page.getByTestId('n4-rc-explorer')).toBeVisible();await expect(page.locator('#chart-data')).toBeVisible();
  for(const width of [320,768,1440]){await page.setViewportSize({width,height:850});expect(await noOverflow(page),String(width)).toBe(true);}
 });
 test('no birth time '+locale+': signs and Moon only, no ascendant, houses or charts',async({page})=>{
  const calls=[];page.on('request',r=>{if(/charts\/calculate|\/reports$/.test(r.url()))calls.push(r.url());});
  await passport(page,signs(5,4,[7,8]));await page.goto(path);
  await page.locator('#natal-birth-date').fill('1990-07-30');await page.getByTestId('passport-start').click();
  await expect(page.getByTestId('form-missing')).toContainText(uk?'час, місто зі списку':'time, a city from the list');
  await page.getByTestId('time-unknown').click();
  const reading=page.getByTestId('no-time-reading');await expect(reading).toBeVisible();await expect(reading.locator('#no-time-title')).toBeFocused();
  for(const slug of ['libra','scorpio'])await expect(reading.locator('a[href="/'+locale+'/horoscope/vedic/'+slug+'"]')).toBeVisible();
  await expect(page.locator('#birth-details input[type=time]')).toBeHidden();await expect(page.locator('.jy-calc-btn')).toBeHidden();
  expect(calls).toHaveLength(0);
  for(const width of [320,1280]){await page.setViewportSize({width,height:800});expect(await noOverflow(page),String(width)).toBe(true);}
  await page.getByTestId('time-known').click();await expect(page.locator('#birth-details input[type=time]')).toBeFocused();
  await expect(page.locator('#natal-birth-date')).toHaveValue('1990-07-30');await expect(reading).toHaveCount(0);
 });
}
test('no birth time straight from the full form asks only for the date',async({page})=>{
 await passport(page,signs(5,4,[7]));await page.goto('/uk/astrology/jyotish');
 await openFullBirthForm(page);await page.getByTestId('time-unknown').click();
 await expect(page.locator('#natal-birth-date')).toBeFocused();await expect(page.getByTestId('no-time-show')).toBeDisabled();
 await page.locator('#natal-birth-date').fill('1990-07-30');await page.getByTestId('no-time-show').click();
 await expect(page.getByTestId('no-time-reading')).toBeVisible();
});
test('matching Suns take one card and get their own explanation; the next step comes before sharing',async({page})=>{
 await passport(page,signs(2,2,[7]));await page.goto('/uk/astrology/jyotish');
 await page.locator('#natal-birth-date').fill('1992-05-14');await page.getByTestId('passport-start').click();
 const card=page.getByTestId('passport-card');await expect(card.getByRole('listitem')).toHaveCount(2);
 await expect(card).toContainText('в кожного п’ятого');
 const [form,share]=[await page.locator('#birth-details').boundingBox(),await page.getByRole('region',{name:'Поділитися'}).boundingBox()];
 expect(share.y).toBeGreaterThan(form.y+form.height-1);
});
