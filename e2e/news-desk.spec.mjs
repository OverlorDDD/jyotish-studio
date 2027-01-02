import {test,expect} from '@playwright/test';
import {PrismaClient} from '@prisma/client';
import {fixtureAccount} from './support/disposable-accounts.mjs';
test('News on the site: an editor writes, the administrator publishes, corrects and takes down',async({page,browser})=>{
 test.setTimeout(150000);
 const prisma=new PrismaClient(),stamp=Date.now()+'-'+Math.random().toString(36).slice(2,6),origin=process.env.PLAYWRIGHT_BASE_URL||'http://127.0.0.1:3000';
 const context=await browser.newContext({baseURL:origin}),admin=await context.newPage(),title='Колода '+stamp;
 for(const p of [page,admin])p.on('dialog',d=>d.accept());
 try{
  const mail=x=>x+'-news-'+stamp+'@example.invalid',password='News-browser-only-2027';
  expect((await fixtureAccount(page,{data:{email:mail('editor'),password}})).status()).toBe(201);
  expect((await fixtureAccount(admin,{data:{email:mail('admin'),password}})).status()).toBe(201);
  await prisma.user.update({where:{email:mail('admin')},data:{role:'ADMIN'}});
  await admin.goto('/uk/admin#users');
  await admin.getByRole('button',{name:'Редактор новин: '+mail('editor')}).click();
  await expect(admin.getByRole('button',{name:'Редактор новин: '+mail('editor')})).toContainText('забрати');
  // The editor has one room only: news.
  await page.goto('/uk/editorial');
  await page.getByRole('button',{name:'Написати новину'}).click();
  await expect(page.getByLabel('Показувати в Google')).toHaveCount(0);
  await page.getByLabel('Рубрика').selectOption('tarot');
  await page.getByLabel('Заголовок').fill(title);
  await page.getByLabel('Короткий вступ').fill('Вона лежала на блошиному ринку.');
  await page.getByLabel('Текст',{exact:true}).fill('## Чого бракувало\n\nКарт було 77.');
  const preview=page.getByTestId('news-preview');
  await expect(preview.getByRole('heading',{level:1})).toHaveText(title);await expect(preview.getByRole('heading',{level:2,name:'Чого бракувало'})).toBeVisible();
  await expect(preview).not.toContainText('ШІ');
  await page.getByRole('button',{name:'Надіслати на перевірку'}).click();
  await expect(page.getByRole('status').filter({hasText:'Надіслано'})).toBeVisible();
  await expect(page.getByLabel('Заголовок')).toBeDisabled();
  // The administrator finds it first among the drafts.
  await admin.goto('/uk/editorial#news');
  await admin.getByRole('button',{name:/^Чернетки/}).click();
  await admin.getByLabel('Знайти').fill(stamp);
  const item=admin.locator('li[data-story]',{hasText:title});
  await expect(item).toContainText('чекає на перевірку');await expect(item).toContainText('Google: ні');
  const id=await item.getAttribute('data-story');
  await item.getByRole('button',{name:'Опублікувати зараз'}).click();
  await expect(admin.getByRole('status').filter({hasText:'Опубліковано'})).toBeVisible();
  await expect.poll(async()=>(await page.request.get('/uk/news/tarot')).text(),{timeout:45000,intervals:[2000]}).toContain(title);
  await page.goto('/uk/news/'+id);
  await expect(page).toHaveURL(new RegExp('/uk/news/koloda-.*'+id+'$'));await expect(page.getByTestId('auto-story').getByRole('heading',{level:1})).toHaveText(title);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content',/noindex/);
  const address=page.url();await page.goto('/en/news/'+id);await expect(page).toHaveURL(address);
  // A new title keeps the address; a story taken down leaves the site and waits to return.
  await admin.getByRole('button',{name:/^На сайті/}).click();
  await admin.locator('li[data-story="'+id+'"]').getByRole('button',{name:'Виправити'}).click();
  await admin.getByLabel('Заголовок').fill('Нова назва '+stamp);
  await admin.getByRole('button',{name:'Зберегти зміни'}).click();
  await expect(admin.getByRole('status').filter({hasText:'Збережено'})).toBeVisible();
  await expect.poll(async()=>(await page.request.get(address)).text(),{timeout:45000,intervals:[2000]}).toContain('Нова назва '+stamp);
  await admin.getByRole('button',{name:'До списку'}).click();
  await admin.locator('li[data-story="'+id+'"]').getByRole('button',{name:'Зняти'}).click();
  await expect(admin.getByRole('status').filter({hasText:'Знято'})).toBeVisible();
  await expect.poll(async()=>(await page.request.get(address)).status(),{timeout:45000,intervals:[2000]}).toBe(404);
  await admin.getByRole('button',{name:/^Зняті/}).click();
  await expect(admin.locator('li[data-story="'+id+'"]').getByRole('button',{name:'Повернути'})).toBeVisible();
  await admin.setViewportSize({width:390,height:844});
  expect(await admin.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 }finally{await prisma.$disconnect();await context.close();}
});
