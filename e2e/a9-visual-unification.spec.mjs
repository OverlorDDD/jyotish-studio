import {test,expect} from '@playwright/test';
import {openMenu} from './open-menu.mjs';
import {openFullBirthForm} from './n4-rc-legacy-compat.mjs';

test('Global shell is single in Jyotish and the local tool preserves saved-chart access',async({page})=>{
 await page.goto('/uk/astrology/jyotish');
 await expect(page.locator('header.as-header')).toHaveCount(1);
 await expect(page.locator('header.topbar')).toHaveCount(0);
 await expect(page.locator('.jy-workbench .logo')).toHaveCount(0);
 await expect(page.locator('.jy-workbench .lang-button')).toHaveCount(0);
 await expect(page.locator('button.as-account-trigger')).toHaveCount(1);
 await expect(page.locator('button.account-trigger')).toContainText('Зберегти карту');
 // The old duplicate Jyotish section rail was intentionally removed in the 16-chart redesign.
 await expect(page.locator('.jy-section-nav')).toHaveCount(0);
 await expect(page.getByTestId('passport-start')).toBeVisible();
 await openFullBirthForm(page);
 await expect(page.locator('#birth-details .jy-calc-btn')).toBeVisible();
 await expect(page.locator('.jy-portal-toolbar')).toContainText('GalaxiAstro');
});
test('Root and localized home open the real chart, with horoscopes first and About Me last in navigation',async({page})=>{
 await page.goto('/');
 await expect(page.locator('.jy-workbench')).toBeVisible();
 await expect(page.locator('header.as-header')).toHaveCount(1);
 await expect(page.getByRole('heading',{level:1,name:'Free Vedic Birth Chart Calculator'})).toBeVisible();
 const links=page.locator('.as-main-nav a');
 await expect(links.first()).toHaveAttribute('href','/en/horoscope');
 await expect(links.last()).toHaveText('About Me');
 await expect(links.last()).toHaveAttribute('href','/en/about-me');
 await page.goto('/uk');
 await expect(page).toHaveURL(/\/uk\/astrology\/jyotish$/);
 await expect(page.locator('.jy-workbench')).toBeVisible();
});

test('Main navigation reaches practical content without splash redirect loops',async({page})=>{
 await page.goto('/uk');
 await openMenu(page);
 await page.locator('.as-main-nav').getByRole('link',{name:'Астрологія'}).click();
 await expect(page).toHaveURL(/\/uk\/astrology\/jyotish$/);
 await expect(page.getByRole('heading',{level:1,name:/Безкоштовний калькулятор натальної карти Джйотіш/u})).toBeVisible();
 await openMenu(page);
 await page.locator('.as-main-nav').getByRole('link',{name:'Таро'}).click();
 await expect(page.getByRole('button',{name:'Розкласти карти'})).toBeVisible();
 await expect(page.locator('.as-tarot-live-link')).toHaveAttribute('href','#human-readings');
 await openMenu(page);
 await page.locator('.as-main-nav').getByRole('link',{name:'Йога та медитація'}).click();
 await expect(page.getByTestId('breathing-square')).toBeVisible();
});
