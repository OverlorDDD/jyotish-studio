import {fixtureAccount} from './support/disposable-accounts.mjs';
import {test,expect} from '@playwright/test';

test('Tarot offers no live readers; a question sent earlier stays private and can be deleted',async({page})=>{
 test.setTimeout(65000);
 const email='expert-inquiry-'+Date.now()+'-'+Math.random().toString(36).slice(2,7)+'@example.invalid';
 const account=await fixtureAccount(page,{data:{email,password:'A7-expert-test-only-password'}});
 expect(account.status()).toBe(201);
 await page.goto('/uk/tarot');
 await expect(page.locator('#human-readings')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Надіслати питання тарологу'})).toHaveCount(0);
 const saved=await page.evaluate(async()=>{const r=await fetch('/api/v1/reading-orders/questions/expert',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({topic:'other',question:'Я',context:'',privacyConsent:true})});return {status:r.status,body:await r.text()};});
 expect(saved.status,saved.body).toBe(201);
 await page.reload();
 await expect(page.locator('.as-expert-drafts')).toContainText('Я');
 expect((await page.request.get('/api/v1/admin/expert-requests')).status()).toBe(403);
 await page.getByRole('button',{name:'Видалити питання'}).click();
 await expect(page.locator('.as-expert-drafts')).toHaveCount(0);
});
