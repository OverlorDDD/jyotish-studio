import {test,expect} from '@playwright/test';
const leo={western:{sunSign:5},vedic:{sunSign:4,moonSigns:[7],nakshatra:null},ayanamshaDegrees:23.7,timeKnown:false};
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
for(const [locale,start,title,full] of [['uk','Показати мої знаки','Лев на Заході, Рак у Ведах','Відкрийте повну карту'],['en','Show my signs','Leo in the West, Cancer in the Vedas','Open your full chart']]){
 test('one date '+locale+': signs first, then the full chart without typing the date again',async({page})=>{
  const sent=[];
  await page.route('**/api/v1/horoscope/v3/passport',async route=>{sent.push(route.request().postDataJSON());await route.fulfill({json:leo});});
  await page.goto('/'+locale+'/astrology/jyotish');
  await expect(page.locator('#birth-details input[type=time]')).toBeHidden();
  await page.locator('#natal-birth-date').fill('1990-07-30');
  await page.getByRole('button',{name:start}).click();
  await expect(page.getByTestId('passport-card').getByRole('heading')).toHaveText(title);
  await expect(page.locator('#passport-title')).toBeFocused();
  await expect(page.locator('#birth-form-title')).toHaveText(full);
  await expect(page.locator('#natal-birth-date')).toHaveValue('1990-07-30');
  await expect(page.locator('#birth-details input[type=time]')).toBeVisible();
  expect(sent).toEqual([{date:'1990-07-30',zone:'Europe/Kyiv'}]);
  // Neither the address, nor the browser storage, nor a shared link may hold the birth date.
  expect(page.url()).not.toContain('1990');
  expect(await page.evaluate(()=>JSON.stringify({...localStorage})+JSON.stringify({...sessionStorage}))).not.toContain('1990');
  const telegram=page.getByRole('link',{name:'Telegram'});
  await expect(telegram).toHaveAttribute('href',new RegExp(encodeURIComponent('/'+locale+'/passport/leo-cancer-libra')));
  expect(await telegram.getAttribute('href')).not.toContain('1990');
  // A changed date must not leave somebody else's signs on the screen.
  await page.locator('#natal-birth-date').fill('1991-01-05');
  await expect(page.getByTestId('passport-card')).toHaveCount(0);
 });
 test('one date '+locale+': a failed request keeps the date and says what to do',async({page})=>{
  await page.route('**/api/v1/horoscope/v3/passport',route=>route.fulfill({status:503,json:{}}));
  await page.goto('/'+locale+'/astrology/jyotish');
  await page.locator('#natal-birth-date').fill('1990-07-30');
  await page.getByTestId('passport-start').click();
  await expect(page.locator('#birth-details .error')).toBeVisible();
  await expect(page.locator('#natal-birth-date')).toHaveValue('1990-07-30');
  await expect(page.getByTestId('passport-start')).toBeEnabled();
 });
 test('shared passport '+locale+': page, preview and story picture',async({page,request})=>{
  const path='/'+locale+'/passport/leo-cancer-libra';
  for(const width of [1280,390,320]){await page.setViewportSize({width,height:800});await page.goto(path);expect(await noOverflow(page),String(width)).toBe(true);}
  await expect(page.locator('h1')).toHaveText(title);
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content',/noindex/);
  const story=await request.get(path+'/story');
  expect(story.status()).toBe(200);expect(story.headers()['content-type']).toBe('image/png');
  const png=await story.body();expect([png.readUInt32BE(16),png.readUInt32BE(20)]).toEqual([1080,1920]);
  expect((await request.get('/'+locale+'/passport/leo-aries-libra')).status()).toBe(404);
  await page.getByRole('link',{name:start}).click();
  await expect(page).toHaveURL(new RegExp('/'+locale+'/astrology/jyotish$'));
 });
}
test('the bare domain opens in Ukrainian only for browsers that prefer it',async({request})=>{
 const open=lang=>request.get('/',{maxRedirects:0,headers:lang?{'Accept-Language':lang}:{}});
 const uk=await open('uk-UA,uk;q=0.9,en;q=0.8');
 expect(uk.status()).toBe(307);expect(uk.headers().location).toMatch(/\/uk\/astrology\/jyotish$/);
 for(const lang of ['en-US,en;q=0.9,uk;q=0.8','pl-PL,pl;q=0.9'])expect((await open(lang)).status()).toBe(200);
});
