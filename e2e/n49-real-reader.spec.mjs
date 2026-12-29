import {test,expect} from '@playwright/test';
import {buildNatalReport} from '../apps/api/src/natal-report-domain.ts';
import {siteBook} from '../apps/api/src/book-access.ts';
import {openExpertData,openFullBirthForm} from './n4-rc-legacy-compat.mjs';
/**
 * E2E with REAL native Swiss → loopback no-DB report API → built Next UI.
 * No mocked Reader, no external AI, no user birth records.
 * Test screenshots prove rendering; they are not human visual approval.
 */
async function createInventedBirth(page,lang){
 await page.goto('/'+lang+'/astrology/jyotish');
 await expect(page.locator('#birth-details')).toBeVisible();
 await openFullBirthForm(page);
 await page.locator('#birth-details input[type="date"]').fill('1995-09-04');
 await page.locator('#birth-details input[type="time"]').fill('17:53');
 await page.locator('details.jy-n4-advanced > summary').click();
 const advanced=page.locator('details.jy-n4-advanced');
 await advanced.locator('input[type="number"]').nth(0).fill('50.45');
 await advanced.locator('input[type="number"]').nth(1).fill('30.523');
 await advanced.locator('input:not([type="number"])').fill('Europe/Kyiv');
 const result=page.waitForResponse(res=>res.url().includes('/api/v1/reports')&&res.request().method()==='POST',{timeout:45000});
 await page.locator('button.jy-calc-btn').click();
 const response=await result;
 expect(response.status(),'real Reader API must be healthy').toBe(200);
 const json=await response.json();
 expect(json.readerV8?.integrated?.version).toBe('n49-unified-evidence-v1');
 expect(json.readerV8?.integrated?.links).toHaveLength(15);
 expect(json.readerV8?.integrated?.threads).toHaveLength(5);
 expect(json.readerV8?.compactCards).toHaveLength(15);
 expect(json.readerV8?.meaningful?.cards).toHaveLength(16);
 expect(json.readerV8?.meaningful?.cards[0]?.division).toBe(1);
 expect(json.readerV8?.meaningful?.cards[15]?.division).toBe(60);
 expect(json.readerV8?.d60Preview?.allPlanets).toHaveLength(9);
 expect(json.ai?.fallbackReason).toBe('reader_only');
 return json;
}
const CHAPTERS=['self','money','work','love','home','path','timing','summary'];
const overflow=page=>page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
for(const lang of ['uk','en']){
 const uk=lang==='uk';
 test('the free reading '+lang+': twelve areas in plain words, astrology one tap away, nothing paid is sent',async({page},testInfo)=>{
  const report=await createInventedBirth(page,lang),book=report.book;
  // Reader 10 stays in the answer: the AI mode rewrites it.
  expect(report.reader10.chapters.map(c=>c.id)).toEqual(CHAPTERS);
  expect(book.access).toBe('free');expect(book.rest).toBe(null);
  for(const a of book.areas.slice(1))for(const key of ['join','advice','timing','drive','links'])expect(a[key],key).toBeUndefined();
  const reader=page.getByTestId('book');await expect(reader).toBeVisible();
  await expect(page.getByTestId('reader10')).toHaveCount(0);await expect(page.getByTestId('reader-v8')).toHaveCount(0);
  await expect(reader.locator(':scope > h2').first()).toHaveText(uk?'Трактування вашої карти':'Your chart reading');
  await expect(reader.locator(':scope > article')).toHaveCount(12);
  // Sales are closed, so nobody is told about a version that cannot be bought.
  await expect(reader.getByTestId('book-offer')).toHaveCount(0);await expect(reader.getByTestId('book-pdf')).toHaveCount(0);
  const plain=(await reader.locator(':scope > article > p, :scope > section > p').allInnerTexts()).join(' ');
  expect(plain).not.toMatch(uk?/лагн|накшатр|управител|D\d/i:/lagna|nakshatra|D\d/i);
  const why=reader.getByTestId('book-area-1').locator('details');expect(await why.evaluate(el=>el.open)).toBe(false);
  await why.locator('summary').click();await expect(why).toContainText('D9');
  expect(await reader.evaluate(el=>el.textContent||'')).not.toMatch(/undefined|NaN/);
  await openExpertData(page);
  for(const width of [320,360,390,430,768,1024,1440]){
   await page.setViewportSize({width,height:850});
   if(width>=768){
    // D1 and the selected D9 must start at the same physical Y coordinate.
    const chartPair=page.getByTestId('n4-rc-explorer').locator('.jy-south-chart');await expect(chartPair).toHaveCount(2);
    const left=await chartPair.nth(0).boundingBox(),right=await chartPair.nth(1).boundingBox();
    expect(Math.abs(left.y-right.y),'D1/D9 chart top alignment at '+width).toBeLessThanOrEqual(2);
   }
   expect(await overflow(page),'horizontal overflow at '+width).toBeLessThanOrEqual(2);
   if([320,1440].includes(width))await reader.getByTestId('book-area-10').screenshot({path:testInfo.outputPath('book-work-'+lang+'-'+width+'.png'),animations:'disabled'});
  }
 });
}
test('the whole book on the page: every part opens, all sixteen charts are named, the PDF carries the open chart',async({page})=>{
 await page.route('**/api/v1/reports',async route=>{
  const birth=route.request().postDataJSON(),answer=await route.fetch(),data=await answer.json(),chart=await (await page.request.post('/api/v1/charts/calculate',{data:birth})).json();
  await route.fulfill({response:answer,json:{...data,book:siteBook(buildNatalReport(chart,birth,'uk',birth.asOf),'full',true)}});
 });
 const sent=[];await page.route('**/api/v1/natal-report',route=>{sent.push(route.request().postDataJSON());return route.fulfill({status:200,contentType:'application/pdf',body:'%PDF-test'});});
 await createInventedBirth(page,'uk');
 const book=page.getByTestId('book');await expect(book).toHaveAttribute('data-access','full');await expect(book.getByTestId('book-offer')).toHaveCount(0);
 const deep=book.getByTestId('book-deep');await expect(deep.locator('h2')).toHaveText('Ваше коріння');await expect(deep.locator('li').first()).toBeVisible();
 for(const id of ['forces','pairs','charts','periods','balance']){const part=book.getByTestId('book-part-'+id);await part.locator(':scope > summary').click();await expect(part.locator(':scope > *').nth(1)).toBeVisible();}
 const charts=await book.getByTestId('book-part-charts').evaluate(el=>el.textContent);for(const d of [1,2,3,4,7,9,10,12,16,20,24,27,30,40,45,60])expect(charts).toContain('D'+d+' (');
 for(const width of [320,768,1440]){await page.setViewportSize({width,height:850});expect(await overflow(page),String(width)).toBeLessThanOrEqual(2);}
 const file=page.waitForEvent('download');await book.getByRole('button',{name:'PDF українською'}).click();expect((await file).suggestedFilename()).toBe('galaxiora-natal-uk.pdf');
 expect(sent[0]).toMatchObject({date:'1995-09-04',lang:'uk',minutesUncertain:false});
});
test('D60 is left out only after the visitor marks the birth time as unknown',async({page})=>{
 const exact=await createInventedBirth(page,'en');expect(exact.minutesUncertain).toBe(false);
 const reader=page.getByTestId('book');await expect(reader.getByRole('note')).toHaveCount(0);
 await page.getByRole('link',{name:'Edit birth details'}).click();
 const refreshed=page.waitForResponse(r=>r.url().includes('/api/v1/reports')&&r.request().method()==='POST'&&r.request().postDataJSON().minutesUncertain===true);
 await page.locator('#birth-details').locator('input[type="checkbox"]').check();
 const response=await refreshed;expect(response.ok()).toBe(true);const report=await response.json();
 expect(report.minutesUncertain).toBe(true);expect(JSON.stringify([report.book.areas,report.reader10.chapters.map(c=>[c.lead,c.paragraphs,c.details?.compact])])).not.toMatch(/D60(?=[: (])|Shashtiamsha/i);
 // Returning to the result uses the refreshed reading for this same chart.
 await page.goForward();
 await expect(reader.getByRole('note')).toHaveCount(1);await expect(reader.getByRole('note')).toContainText('do not know your exact birth time');
 await expect(reader.locator(':scope > article')).toHaveCount(12);
});
