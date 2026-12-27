import {test,expect} from '@playwright/test';
import {openExpertData,enterSyntheticBirthFields} from './n4-rc-legacy-compat.mjs';

// Deliberately NO page.route('/api/v1/reports') and NO chart JSON fixtures.
// CI runs the full Next.js reverse proxy, NestJS, Swiss Ephemeris, and Reader.
test('real frontend → NestJS report: runtime v6, calculation, Reader, and offline AI fallback',async({page,request})=>{
 const runtime=await request.get('/api/v1/jyotish/runtime');
 expect(runtime.status()).toBe(200);
 const version=await runtime.json();
 expect(version.readerVersion).toBe('6.0.0');
 // Optional cloud AI writer version may increment without changing Reader's ABI.
 expect(version.pipeline).toMatch(/^direct-v\d+$/);
 expect(version.verificationContract).toBe('jyotish-integrity-v3');
 expect(version.referenceBenchmark?.version).toBe('jhora8-same-profile-v2');
 expect(version.referenceBenchmark?.cases).toBe(20);
 expect(version.referenceBenchmark?.perUserJhoraVerified).toBe(false);
 // Observe the real client-side runtime handshake, not the empty pre-fetch DOM.
 const runtimeHandshake=page.waitForResponse(res=>res.url().includes('/api/v1/jyotish/runtime'),{timeout:20000});
 await page.goto('/uk/astrology/jyotish');
 const liveHandshake=await runtimeHandshake;
 expect(liveHandshake.ok()).toBe(true);
 await enterSyntheticBirthFields(page);
 await page.getByRole('button',{name:'Розрахувати карту'}).click();
 await openExpertData(page);await expect(page.getByTestId('n4-rc-explorer').locator('.jy-south-chart').first()).toBeVisible();
 await expect(page.getByTestId('n503-birthplace-coordinates')).toContainText('28.61390° N');
 await expect(page.getByTestId('n503-birthplace-coordinates')).toContainText('77.20900° E');
 // Without this assertion, the old direct-v2 / direct-v3 mismatch could be
 // reported after the earlier toHaveCount(0) and escape browser CI.
 await expect(page.locator('.jy-version-warning')).toHaveCount(0);
 await expect(page.locator('.jy-ai-launch-btn')).toBeEnabled();
 await expect(page.locator('.jy-reference-details')).toBeVisible();
 await page.locator('.jy-reference-details summary').click();
 await expect(page.locator('.jy-reference-details')).toContainText('JHora 8.0');
 await expect(page.locator('.jy-reference-details')).toContainText('200/200');
 const actualChart=await (await page.request.post('/api/v1/charts/calculate',{data:{date:'2000-01-01',time:'12:00',timeZone:'Asia/Kolkata',latitude:28.6139,longitude:77.209}})).json();
 expect(actualChart.verification?.status).toBe('verified_internal');
 expect(actualChart.verification?.version).toBe('jyotish-integrity-v3');
 expect(actualChart.verification?.checks?.length).toBe(10);
 expect(actualChart.verification?.externalReferenceChecked).toBe(false);
 const chartResponse=await page.request.post('/api/v1/reports',{
  data:{date:'2000-01-01',time:'12:00',timeZone:'Asia/Kolkata',latitude:28.6139,longitude:77.209,
   asOf:'2026-10-22',lang:'uk',preferred:'local'}
 });
 expect(chartResponse.status()).toBe(201);
 const data=await chartResponse.json();
 expect(data.readerVersion).toBe('6.0.0');
 expect(data.verification?.status).toBe('verified_internal');
 expect(data.verification?.digest).toBe(actualChart.verification.digest);
 expect(data.editorial?.version).toBe('6.0.0');
 expect(data.editorial?.chapters?.length).toBe(8);
 expect(data.ai?.fallbackReason).toBe('reader_only');
 // The product renders the complete Reader 10 reading automatically when the chart is ready.
 expect(data.reader10?.version).toBe('reader10-plain-1');
 expect(data.reader10.chapters.map(c=>c.id)).toEqual(['self','money','work','love','home','path','timing','summary']);
 const reading=page.getByTestId('reader10');
 await expect(reading).toBeVisible({timeout:30000});
 await expect(reading.locator(':scope > article')).toHaveCount(8);
 await expect(reading.getByTestId('reader10-self').locator(':scope > p').first()).toContainText('Головна тема вашого життя');
 await expect(reading.getByTestId('reader10-work-details')).toContainText('D10');
 await expect(reading.getByTestId('reader10-timing').locator('h3')).toHaveText('Поточний період життя');
 await expect(reading.getByTestId('reader10-work-details')).not.toHaveAttribute('open','');
 await expect(page.getByTestId('reader-v8')).toHaveCount(0);
 await expect(page.getByTestId('reader-auto-launch-btn')).toHaveAttribute('aria-pressed','true');
 expect(await page.locator('.reading-root').innerText()).not.toContain('Reader v5');
 // The no-LLM local path is a real complete reading, not an empty fallback.
 await expect(page.locator('.reading-root')).toBeVisible();
});
test('real EN route → full Reader English and matching runtime handshake',async({page,request})=>{
 const runtime=await request.get('/api/v1/jyotish/runtime');
 expect((await runtime.json()).readerVersion).toBe('6.0.0');
 await page.goto('/en/astrology/jyotish');
 await expect(page.locator('.jy-version-warning')).toHaveCount(0);
 await enterSyntheticBirthFields(page);
 await page.getByRole('button',{name:'Calculate birth chart'}).click();
 await openExpertData(page);await expect(page.getByTestId('n4-rc-explorer').locator('.jy-south-chart').first()).toBeVisible();
 const reading=page.getByTestId('reader10');
 await expect(reading).toBeVisible({timeout:30000});
 await expect(reading.locator(':scope > h2')).toHaveText('Your chart reading');
 await expect(reading.locator(':scope > article')).toHaveCount(8);
 await expect(reading.getByTestId('reader10-self').locator(':scope > p').first()).toContainText('The main theme of your life');
 await expect(reading.getByTestId('reader10-love-details')).toContainText('D9 (Navamsha)');
 await expect(reading.getByTestId('reader10-timing').locator('h3')).toHaveText('Current life period');
 await expect(reading.getByTestId('reader10-summary').locator(':scope > p').first()).not.toBeEmpty();
 await expect(page.getByTestId('reader-v8')).toHaveCount(0);
 const birthDate=page.getByLabel('Date of birth',{exact:true});
 const calculatedDate=await birthDate.inputValue();
 expect(calculatedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
 await expect(birthDate).toBeHidden();
 await page.getByRole('link',{name:'Edit birth details'}).click();
 await expect(birthDate).toBeVisible();
 await expect(birthDate).toBeFocused();
 await expect(birthDate).toHaveValue(calculatedDate);
});
