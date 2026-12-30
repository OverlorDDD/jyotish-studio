import {test,expect} from '@playwright/test';
const leo={western:{sunSign:5},vedic:{sunSign:4,moonSigns:[7],nakshatra:null},ayanamshaDegrees:23.7,timeKnown:false};
const passport=page=>page.route('**/api/v1/horoscope/v3/passport',route=>route.fulfill({json:leo}));
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
for(const locale of ['uk','en']){
 test('phone '+locale+': low header, and the date with its button fit the first screen',async({page})=>{
  for(const [width,height] of [[320,640],[360,740],[390,664],[412,915]]){
   await page.setViewportSize({width,height});await page.goto('/'+locale+'/astrology/jyotish');
   const box=await page.locator('.as-header').boundingBox();
   expect(box.height,'header at '+width).toBeLessThanOrEqual(66);
   expect(await noOverflow(page),String(width)).toBe(true);
   for(const part of await page.locator('.as-brand strong,.as-account-trigger,.as-language a:visible,.as-menu-button').all()){
    const b=await part.boundingBox();expect(b.x).toBeGreaterThanOrEqual(0);expect(b.x+b.width).toBeLessThanOrEqual(width+1);
   }
   if(width>=390){const start=await page.getByTestId('passport-start').boundingBox();expect(start.y+start.height,'button at '+width+'×'+height).toBeLessThanOrEqual(height);}
  }
 });
 test('phone '+locale+': one button opens every section, Escape and a tap outside close it',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/'+locale+'/astrology/jyotish');
  const button=page.getByTestId('menu-button'),nav=page.locator('#site-menu');
  await expect(button).toBeEnabled();await expect(nav).toBeHidden();
  await button.click();await expect(nav).toBeVisible();await expect(button).toHaveAttribute('aria-expanded','true');
  for(const path of ['horoscope','panchanga','astrology','tarot','yoga','learn','news','community','my-universe'])await expect(nav.locator('a[href="/'+locale+'/'+path+'"],a[href="/'+locale+'/'+({astrology:'astrology/jyotish',learn:'pedia'}[path]||path)+'"]')).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  await page.keyboard.press('Escape');await expect(nav).toBeHidden();await expect(button).toBeFocused();
  await button.click();await page.mouse.click(200,800);await expect(nav).toBeHidden();
  await button.click();await nav.locator('a[href="/'+locale+'/horoscope"]').click();
  await expect(page).toHaveURL(new RegExp('/'+locale+'/horoscope$'));await expect(page.locator('#site-menu')).toBeHidden();
 });
 test('laptop '+locale+': all sections stand in one row',async({page})=>{
  for(const width of [1241,1280,1366,1440,1920]){
   await page.setViewportSize({width,height:768});await page.goto('/'+locale+'/astrology/jyotish');
   await expect(page.getByTestId('menu-button')).toBeHidden();
   const rows=await page.locator('#site-menu').evaluate(nav=>new Set([...nav.children].map(e=>{const r=e.getBoundingClientRect();return Math.round((r.top+r.height/2)/8);})).size);
   expect(rows,String(width)).toBe(1);
   expect((await page.locator('.as-header').boundingBox()).height,String(width)).toBeLessThanOrEqual(90);
   const [nav,account]=[await page.locator('#site-menu').boundingBox(),await page.locator('.as-account').boundingBox()];
   expect(nav.x+nav.width,String(width)).toBeLessThanOrEqual(account.x);
   expect(await noOverflow(page),String(width)).toBe(true);
  }
 });
}
test('the page says who makes it and how it counts',async({page})=>{
 await page.goto('/uk/astrology/jyotish');const trust=page.getByTestId('natal-trust');
 await expect(trust.locator('a[href="/uk/about-me"]')).toBeVisible();await expect(trust.locator('a[href="/uk/methodology"]')).toBeVisible();
});
test('the first step is counted by name, once, without the date',async({page})=>{
 await passport(page);
 await page.addInitScript(()=>{window.__steps=[];window.addEventListener('galaxiora:growth',e=>window.__steps.push(e.detail));});
 await page.goto('/uk/astrology/jyotish');
 await page.locator('#natal-birth-date').fill('1990-07-30');await page.getByTestId('passport-start').click();
 await expect(page.getByTestId('passport-card')).toBeVisible();
 const time=page.locator('#birth-details input[type=time]');await time.fill('10:15');await time.fill('11:20');
 expect(await page.evaluate(()=>window.__steps)).toEqual([{name:'natal_date_submitted'},{name:'natal_signs_shown'},{name:'natal_full_form_used'}]);
});
test.describe('statistics question',()=>{
 test.use({userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'});
 test('it steps aside while the visitor reads the signs, then asks again',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(Navigator.prototype,'webdriver',{get:()=>false}));
  await passport(page);await page.clock.install();
  await page.goto('/uk/astrology/jyotish');const bar=page.getByTestId('consent-bar');
  await expect(page.getByTestId('passport-start')).toBeEnabled();
  await page.clock.runFor(3000);await expect(bar).toBeVisible();
  await page.locator('#natal-birth-date').fill('1990-07-30');await page.locator('#natal-birth-date').press('Enter');
  await expect(page.getByTestId('passport-card')).toBeVisible();await expect(bar).toHaveCount(0);
  await page.clock.runFor(10000);await expect(bar).toHaveCount(0);
  await page.clock.runFor(11000);await expect(bar).toBeVisible();
  await bar.getByRole('button',{name:'Ні, дякую'}).click();
  await page.clock.runFor(30000);await expect(bar).toHaveCount(0);
 });
});
test('phone: the partner list opens from the menu and stays usable',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/uk/astrology/jyotish');
 await page.getByTestId('menu-button').click();
 const partners=page.locator('#site-menu button[aria-controls=gaura-partner-menu]');
 test.skip(await partners.count()===0,'this build shows a plain About Me link instead');
 await partners.click();const link=page.locator('#gaura-partner-menu a').first();await expect(link).toBeVisible();
 await expect(page.locator('#site-menu')).toBeVisible();
 await link.click();await expect(page).not.toHaveURL(/astrology\/jyotish$/);
});
