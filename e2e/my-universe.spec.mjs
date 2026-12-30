import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
const signs=(moonSigns,nakshatra=null)=>({western:{sunSign:6},vedic:{sunSign:5,moonSigns,nakshatra},ayanamshaDegrees:23.8,timeKnown:Boolean(nakshatra)});
async function guest(page,answers){
 await page.route('**/api/v1/personal/horoscope/signs',r=>r.fulfill({status:401,json:{}}));
 await page.route('**/api/v1/tarot/journey',r=>r.fulfill({status:401,json:{}}));
 const sent=[];await page.route('**/api/v1/horoscope/v3/passport',r=>{sent.push(r.request().postData());return r.fulfill({json:answers[Math.min(sent.length,answers.length)-1]});});return sent;
}
const spill=page=>page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
for(const lang of ['uk','en'])test('a guest gets a day, a week, people and dates from one birth date: '+lang,async({page})=>{
 const uk=lang==='uk',sent=await guest(page,[signs([9]),signs([2])]);
 await page.goto('/'+lang+'/my-universe');
 await page.getByTestId('universe-start').locator('input[type="date"]').fill('1995-09-04');
 await page.getByRole('button',{name:uk?'Показати мій день':'Show my day'}).click();
 const day=page.getByTestId('universe-day');await expect(day).toBeVisible();
 const days=day.getByRole('group').getByRole('button');await expect(days).toHaveCount(7);await expect(days.first()).toHaveAttribute('aria-pressed','true');
 const first=await day.locator('.when, p').first().textContent();await days.nth(3).click();await expect(days.nth(3)).toHaveAttribute('aria-pressed','true');await expect(day.locator('p').first()).not.toHaveText(first);
 // People stay in this browser: the name is typed here and is absent from every request.
 const circle=page.getByTestId('my-circle');await circle.locator('input').first().fill('Олена');await circle.locator('input[type="date"]').fill('1990-05-05');await circle.getByRole('button',{name:uk?'Додати':'Add'}).click();
 await expect(circle.getByRole('listitem')).toHaveCount(1);await expect(circle).toContainText('Олена');expect(sent).toHaveLength(2);expect(sent.join()).not.toContain('Олена');
 const dates=page.getByTestId('universe-dates');expect(await dates.getByRole('listitem').count()).toBeGreaterThanOrEqual(4);
 const file=page.waitForEvent('download');await dates.getByRole('button').click();const saved=await file;expect(saved.suggestedFilename()).toBe('galaxiora-dates.ics');expect(readFileSync(await saved.path(),'utf8')).toContain('BEGIN:VEVENT');
 await expect(page.getByTestId('tarot-daily')).toBeVisible();
 for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:850});expect(await spill(page),String(width)).toBeLessThanOrEqual(1);}
 // Tomorrow morning nobody asks again.
 await page.reload();await expect(day).toBeVisible();await expect(circle).toContainText('Олена');
 await circle.getByRole('button',{name:/Олена/}).click();await expect(circle.getByRole('listitem')).toHaveCount(0);
 await page.getByRole('button',{name:uk?/Забути мене/:/Forget me/}).click();await expect(page.getByTestId('universe-start')).toBeVisible();
});
test('a day when the Moon changed sign asks one more question instead of guessing',async({page})=>{
 await guest(page,[signs([9,10])]);await page.goto('/uk/my-universe');
 await page.getByTestId('universe-start').locator('input[type="date"]').fill('1995-09-04');await page.getByRole('button',{name:'Показати мій день'}).click();
 await page.getByRole('button',{name:/Пізніше того дня/}).click();await expect(page.getByTestId('universe-day')).toBeVisible();
 await expect(page.getByTestId('my-universe').getByRole('list',{name:'Ваші знаки'})).toContainText('Козоріг');
});
test('the member sees the period of life and may change the chart',async({page})=>{
 const mine={status:'available',chart:{id:'a',date:'1995-09-04',place:'Київ',primary:true},signs:{westernSun:6,vedicSun:5,moon:9,lagna:10,nakshatra:{index:19,name:'Purva Ashadha',pada:2}},charts:[{id:'a',date:'1995-09-04',place:'Київ'},{id:'b',date:'1990-05-05',place:'Львів'}]};
 await page.route('**/api/v1/personal/horoscope/signs',r=>r.fulfill({json:mine}));await page.route('**/api/v1/tarot/journey',r=>r.fulfill({json:{days:[],daily:[],seen:{}}}));
 await page.route('**/api/v1/personal/overview',r=>r.fulfill({json:{activeDasha:{lord:'Mars',start:'2025-03-12T00:00:00Z',end:'2032-03-12T00:00:00Z',antardasha:{lord:'Rahu',start:'2026-08-08T00:00:00Z',end:'2027-08-27T00:00:00Z'}}}}));
 const chosen=[];await page.route('**/api/v1/personal/primary-chart',r=>{chosen.push(r.request().postDataJSON());return r.fulfill({json:{}});});
 await page.goto('/uk/my-universe');const period=page.getByTestId('universe-period');await expect(period).toContainText('час діяти');await expect(period).toContainText('лишилося');
 await expect(page.getByTestId('universe-dates').locator('[data-kind="star"]')).toHaveCount(1);
 await page.getByTestId('primary-chart-select').selectOption('b');await expect.poll(()=>chosen).toEqual([{chartId:'b'}]);
});
