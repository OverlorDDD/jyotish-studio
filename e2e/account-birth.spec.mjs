import {test,expect} from '@playwright/test';
/** The account API is mocked: what is sent, when, and what the visitor is told. */
const signs={westernSun:5,vedicSun:4,moon:7,lagna:7,nakshatra:{index:15,name:'Vishakha',pada:4}};
const chart={id:'11111111-1111-4111-8111-111111111111',date:'1990-07-30',place:'Kyiv',primary:true};
const account=(page,body)=>page.route('**/api/v1/personal/horoscope/signs',r=>r.fulfill({json:body}));
test('hub uses the chart from the account instead of asking for the date again',async({page})=>{
 await account(page,{status:'available',chart,signs,charts:[chart]});
 // A friend's sign left in this browser must not win over the owner's chart.
 await page.addInitScript(()=>localStorage.setItem('gx-horo-sign','{"western":"aries"}'));
 await page.goto('/uk/horoscope');
 const box=page.getByTestId('birth-sign');
 await expect(box).toContainText('Ви Лев');await expect(box).toContainText('За картою з вашого акаунта');
 await expect(page.getByRole('heading',{name:'Ваш знак — Лев'})).toBeVisible();
 await box.getByRole('button',{name:'Інша дата'}).click();
 await expect(page.locator('#bs-date')).toBeVisible();
});
test('hub remembers a guest’s signs, not the date',async({page})=>{
 await page.route('**/api/v1/personal/horoscope/signs',r=>r.fulfill({status:401,json:{}}));
 await page.route('**/api/v1/horoscope/v3/passport',r=>r.fulfill({json:{western:{sunSign:5},vedic:{sunSign:4,moonSigns:[7]},ayanamshaDegrees:23.7,timeKnown:false}}));
 await page.goto('/en/horoscope');
 await page.locator('#bs-date').fill('1990-07-30');await page.getByRole('button',{name:'My day'}).click();
 await expect(page.getByTestId('birth-sign')).toContainText('You are Leo');
 await page.reload();
 await expect(page.getByTestId('birth-sign')).toContainText('You are Leo');
 await expect(page.getByTestId('birth-sign')).not.toContainText('your account');
 expect(await page.evaluate(()=>JSON.stringify({...localStorage}))).not.toContain('1990');
});
async function fill(page,date='1990-07-30'){
 await expect(page.getByTestId('passport-start')).toBeEnabled();
 await page.getByTestId('natal-full-toggle').click();
 await page.locator('#natal-birth-date').fill(date);
 await page.locator('#birth-details input[type=time]').fill('14:20');
 const manual=page.locator('.jy-n4-advanced');await manual.locator('summary').click();
 await manual.locator('input').nth(0).fill('50.45');await manual.locator('input').nth(1).fill('30.5234');await manual.locator('input').nth(2).fill('Europe/Kyiv');
}
for(const ticked of [true,false])test('first chart of a signed-in visitor is '+(ticked?'kept as the main one and can be undone':'not kept without the tick'),async({page})=>{
 const calls=[];
 await account(page,{status:'no_chart',chart:null,signs:null,charts:[]});
 await page.route('**/api/v1/account/charts**',async r=>{const q=r.request();calls.push([q.method(),q.method()==='POST'?q.postDataJSON().date:'']);await r.fulfill({json:{id:chart.id}});});
 await page.route('**/api/v1/personal/primary-chart',async r=>{calls.push(['PUT',r.request().postDataJSON().chartId]);await r.fulfill({json:{}});});
 await page.goto('/uk/astrology/jyotish');
 await fill(page);
 const box=page.getByTestId('keep-birth');
 await expect(box).toBeChecked();if(!ticked)await box.uncheck();
 await page.locator('.jy-calc-btn').click();
 await expect(page.getByTestId('natal-chart-result')).toBeVisible({timeout:20000});
 if(!ticked){await page.waitForTimeout(500);expect(calls).toEqual([]);await expect(page.getByTestId('birth-saved')).toHaveCount(0);return;}
 await expect(page.getByTestId('birth-saved')).toContainText('Карту збережено у вашому акаунті');
 expect(calls).toEqual([['POST','1990-07-30'],['PUT',chart.id]]);
 await page.getByRole('button',{name:'Не зберігати'}).click();
 await expect(page.getByTestId('birth-saved')).toContainText('Карту прибрано');
 expect(calls.at(-1)[0]).toBe('DELETE');
});
test('a guest sees no saving option and nothing is sent to the account',async({page})=>{
 const calls=[];page.on('request',r=>{if(/account\/charts|primary-chart/.test(r.url()))calls.push(r.url());});
 await page.route('**/api/v1/personal/horoscope/signs',r=>r.fulfill({status:401,json:{}}));
 await page.goto('/en/astrology/jyotish');await fill(page);
 await expect(page.getByTestId('keep-birth')).toHaveCount(0);
 await page.locator('.jy-calc-btn').click();
 await expect(page.getByTestId('natal-chart-result')).toBeVisible({timeout:20000});
 expect(calls).toEqual([]);
});
