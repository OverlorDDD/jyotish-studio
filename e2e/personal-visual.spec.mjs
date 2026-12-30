import {fixtureAccount} from './support/disposable-accounts.mjs';
import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
test('Account: preferences moved from the personal page open, save and fit a phone',async({page})=>{
 const account='personal-visual-'+randomUUID().slice(0,12)+'@example.invalid';
 expect((await fixtureAccount(page,{data:{email:account,password:'Personal-visual-test-2026-strong'}})).status()).toBe(201);
 await page.goto('/uk/account');
 const settings=page.getByTestId('personal-settings');await expect(settings).not.toHaveAttribute('open','');
 await settings.locator('summary').click();await expect(settings.locator('input[type="checkbox"]')).toHaveCount(6);
 await settings.getByLabel('Таро').check();await settings.getByRole('button',{name:'Зберегти'}).click();await expect(settings.getByRole('status')).toHaveText('Збережено.');
 expect((await (await page.request.get('/api/v1/personal/profile')).json()).profile.newsTopics).toContain('tarot');
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
});
