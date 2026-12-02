import {readFileSync} from 'node:fs';
import {test,expect} from '@playwright/test';

const {today,tomorrow}=JSON.parse(readFileSync(new URL('../tools/fixtures/panchanga-today-kyiv-2026-11-13.json',import.meta.url)));
const days=[today,tomorrow];

async function openDay(page,locale,date,instant){
 await page.clock.setFixedTime(new Date(instant));
 await page.route('**/api/v1/personal/panchanga/location',route=>route.fulfill({status:401,body:''}));
 await page.route('**/api/v1/panchanga/day?**',route=>{
  const selected=new URL(route.request().url()).searchParams.get('date');
  const day=days.find(d=>d.date===selected);
  return day?route.fulfill({json:{...day,changes:[]}}):route.fulfill({status:404,body:''});
 });
 await page.route('**/api/v1/vedic-calendar/overview?**',route=>{
  const start=new URL(route.request().url()).searchParams.get('start');
  const rows=days.filter(d=>d.date>=start).map(d=>({...d,sunriseAngas:d.sunrise,observances:[],moonMonth:{name:'Kartika'}}));
  return route.fulfill({json:{observer:today.location,days:rows,phaseEvents:[]}});
 });
 await page.goto('/'+locale+'/panchanga?city=kyiv&date='+date);
}

for(const locale of ['uk','en']){
 const uk=locale==='uk';
 test(locale+' daily summary keeps its practical advice and astronomical facts, and gives the window once',async({page})=>{
  await openDay(page,locale,tomorrow.date,'2026-11-14T09:00:00Z');
  const card=page.locator('[aria-labelledby="pt-verdict"]');
  const window='13:57–15:05';
  await expect(card).toContainText(window);
  expect((await card.innerText()).split(window).length-1).toBe(1);
  await expect(card).toContainText(uk?'Робота й побут — так, важливі починання — ні.':'Work and chores');
  const facts=card.getByRole('listitem');
  for(const [index,part] of ['07:10','16:13',uk?'9 год 3 хв':'9 h 3 min',uk?'5-й місячний день, з 19:54 — 6-й':'5th lunar day, from 19:54 — 6th',uk?'Картіка':'Kartika'].entries()){
   await expect(facts.nth(index)).toContainText(part);
  }
  await expect(card).toContainText(uk?'Місяць росте':'Waxing Moon');
  await expect(card).toContainText(uk?'14% освітлено':'14% lit');
  const hours=page.getByTestId('panchanga-hours');
  await expect(hours.getByRole('heading',{name:uk?'Години дня':'Hours of the day',exact:true})).toBeVisible();
  await expect(hours.locator('[data-state="now"]')).toBeVisible();
  const help=page.getByLabel(uk?'Як обрано ці години?':'How are these hours chosen?');
  await help.focus();await page.keyboard.press('Enter');
  await expect(help.locator('..').getByRole('note')).toContainText(uk?'Вішті':'Vishti');
  await page.keyboard.press('Enter');
  await page.getByTestId('p31-details').locator(':scope > summary').click();
  await expect(page.getByTestId('panchanga-five-angas').locator('[data-anga]')).toHaveCount(5);
 });

 test(locale+' after the evening schedule the next suggestion belongs to tomorrow',async({page})=>{
  await openDay(page,locale,today.date,'2026-11-13T21:30:00Z');
  const card=page.locator('[aria-labelledby="pt-verdict"]');
  await expect(card).toContainText(uk?'Сьогоднішній розклад завершився':'Today’s schedule has ended');
  await expect(card).toContainText(uk?'завтра':'tomorrow');
  const tabs=page.getByTestId('panchanga-hours').getByRole('tab');
  await tabs.nth(1).click();await expect(tabs.nth(1)).toHaveAttribute('aria-selected','true');
 });
}
