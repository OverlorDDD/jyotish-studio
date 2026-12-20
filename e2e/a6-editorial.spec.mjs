import {fixtureAccount} from './support/disposable-accounts.mjs';
import {test,expect} from '@playwright/test';
import {PrismaClient} from '@prisma/client';

test('A6 real editor journey: bilingual draft, admin review, live article and archive',async({page})=>{
 test.setTimeout(90000);
 page.on('dialog',dialog=>dialog.accept());
 const prisma=new PrismaClient();
 const slug='a6-browser-'+Date.now()+'-'+Math.random().toString(36).slice(2,7);
 const email=slug+'@example.invalid';
 try{
  const signed=await fixtureAccount(page,{data:{email,password:'A6-browser-only-password-2026'}});
  expect(signed.status()).toBe(201);
  await prisma.user.update({where:{email},data:{role:'ADMIN'}});
  await page.goto('/uk/editorial');
  await expect(page.getByRole('heading',{name:'Керування матеріалами'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Створити чернетку'})).toBeVisible();
  await page.getByLabel('URL-адреса (латиницею)').fill(slug);
  await page.getByLabel('Назва',{exact:true}).fill('Практика уважного читання');
  await page.getByLabel('Короткий опис').fill('Новий навчальний матеріал про уважність.');
  await page.getByLabel('Текст статті (абзаци через порожній рядок)').fill('Ця стаття присвячена уважному читанню.');
  await page.getByLabel('Додати тест для перевірки знань').check();
  await page.getByLabel('Запитання тесту').fill('Навіщо потрібне уважне читання тексту?');
  await page.getByLabel('Три варіанти (кожен із нового рядка)').fill('Для кращого розуміння\n\nДля діагнозу\n\nДля гарантій');
  await page.getByLabel('Пояснення відповіді').fill('Так!');
  await expect(page.getByTestId('quiz-count-choicesUk')).toContainText('3 з 3');
  await page.getByRole('button',{name:'🇬🇧 English'}).click();
  await page.getByLabel('Title',{exact:true}).fill('A mindful reading practice');
  await page.getByLabel('Short description').fill('A practical learning article.');
  await page.getByLabel('Article (paragraphs separated by blank lines)').fill('This article explores attentive reading.');
  await page.getByLabel('Quiz question').fill('Why can attentive reading be useful?');
  await page.getByLabel('Three choices (one per line)').fill('To improve understanding\n\nTo diagnose\n\nTo guarantee outcomes');
  await page.getByLabel('Answer explanation').fill('Yes!');
  await expect(page.getByTestId('quiz-count-choicesEn')).toContainText('3 of 3');
  await page.getByRole('button',{name:'Створити чернетку'}).click();
  await expect(page.getByRole('status')).toContainText('Чернетку збережено');
  expect((await page.request.get('/api/v1/content/ACADEMY/'+slug)).status()).toBe(404);
  await page.getByRole('button',{name:'Надіслати на перевірку'}).click();
  await expect(page.locator('.as-editorial-pill')).toHaveText('IN_REVIEW');
  await page.getByRole('button',{name:'Схвалити',exact:true}).click();
  await expect(page.locator('.as-editorial-pill')).toHaveText('APPROVED');
  await page.getByRole('button',{name:'Опублікувати',exact:true}).click();
  await expect(page.locator('.as-editorial-pill')).toHaveText('PUBLISHED');
  await page.getByRole('button',{name:'Історія версій'}).click();
  await expect(page.locator('.as-editorial-history p')).toHaveCount(4);
  await page.goto('/uk/learn');
  await expect(page.locator('[data-published="'+slug+'"]')).toBeVisible();
  await page.locator('[data-published="'+slug+'"]').click();
  await expect(page.getByRole('heading',{level:1,name:'Практика уважного читання'})).toBeVisible();
  await page.locator('.as-language a[lang="en"]').click();
  await expect(page).toHaveURL(new RegExp('/en/pedia/'+slug+'$'));
  await expect(page.getByRole('heading',{level:1,name:'A mindful reading practice'})).toBeVisible();
  await page.goto('/uk/editorial');
  await page.locator('.as-editorial-item',{hasText:slug}).click();
  await page.getByRole('button',{name:'Зняти з публікації'}).click();
  await expect(page.locator('.as-editorial-pill')).toHaveText('ARCHIVED');
  expect((await page.request.get('/api/v1/content/ACADEMY/'+slug)).status()).toBe(404);
 }finally{await prisma.$disconnect();}
});

test('A6 Yoga: new guide saves without Safety notice; no required notice field',async({page})=>{
 test.setTimeout(70000);
 page.on('dialog',dialog=>dialog.accept());
 const prisma=new PrismaClient();
 const slug='a6-yoga-no-safety-'+Date.now()+'-'+Math.random().toString(36).slice(2,7);
 const email=slug+'@example.invalid';
 try{
  const signed=await fixtureAccount(page,{data:{email,password:'A6-browser-only-password-2026'}});
  expect(signed.status()).toBe(201);
  await prisma.user.update({where:{email},data:{role:'ADMIN'}});
  await page.goto('/uk/editorial');
  await page.getByLabel('Тип матеріалу').selectOption('YOGA');
  await expect(page.getByLabel('Safety notice')).toHaveCount(0);
  await expect(page.getByLabel('Застереження щодо безпеки')).toHaveCount(0);
  await page.getByLabel('URL-адреса (латиницею)').fill(slug);
  await page.getByLabel('Назва',{exact:true}).fill('Практика зосередженості');
  await page.getByLabel('Короткий опис').fill('Увага до навколишніх відчуттів та власного темпу.');
  await page.getByLabel('Кроки (через порожній рядок)').fill('Сядь зручно.\n\nЗверни увагу на навколишні звуки.');
  await page.getByRole('button',{name:'🇬🇧 English'}).click();
  await page.getByLabel('Title',{exact:true}).fill('A focus exercise');
  await page.getByLabel('Short description').fill('Gentle awareness of sensations and your own pace.');
  await page.getByLabel('Steps (separate by a blank line)').fill('Sit comfortably.\n\nListen to sounds around you.');
  await page.getByRole('button',{name:'Створити чернетку'}).click();
  await expect(page.getByRole('status')).toContainText('Чернетку збережено');
  const data=await page.request.get('/api/v1/editorial/entries');
  const match=(await data.json()).find(x=>x.slug===slug);
  expect(match.document.safety).toBeUndefined();
  await page.getByRole('button',{name:'Надіслати на перевірку'}).click();
  await page.getByRole('button',{name:'Схвалити',exact:true}).click();
  await page.getByRole('button',{name:'Опублікувати',exact:true}).click();
  await page.goto('/uk/yoga');
  await expect(page.locator('[data-published="'+slug+'"]')).toBeVisible();
 }finally{await prisma.$disconnect();}
});


test('ED2 admin article without quiz, image, link, topic, live edit and archive',async({page})=>{
 test.setTimeout(100000);
 page.on('dialog',dialog=>dialog.accept());
 const prisma=new PrismaClient();
 const slug='ed2-browser-'+Date.now()+'-'+Math.random().toString(36).slice(2,7);
 const email=slug+'@example.invalid';
 const href='https://oraclastra.com/blog/en/zodiac-signs-vs-constellations.html#zodiac-infographic';
 const site=(process.env.NEXT_PUBLIC_SITE_URL||'https://galaxiora.com').replace(/\/$/,'');
 const escapedSite=site.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 try{
  expect((await fixtureAccount(page,{data:{email,password:'ED2-browser-only-password-2026'}})).status()).toBe(201);
  await prisma.user.update({where:{email},data:{role:'ADMIN'}});
  await page.goto('/uk/admin');
  await page.getByRole('link',{name:'Керування матеріалами'}).click();
  await expect(page).toHaveURL(/\/uk\/editorial/);
  await page.getByLabel('Категорія').selectOption('astronomy');
  await page.getByLabel('URL-адреса (латиницею)').fill(slug);
  await page.getByLabel('Назва',{exact:true}).fill('Новий матеріал про сузір’я');
  await page.getByLabel('Короткий опис').fill('Опис');
  await page.getByLabel('Текст статті (абзаци через порожній рядок)').fill('## Заголовок\n\n[ORACLASTRA]('+href+')');
  await page.getByLabel('Завантажити JPEG, PNG або WebP').setInputFiles({name:'cover.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWOosJqAFTEMLQkAbplQgacqEv4AAAAASUVORK5CYII=','base64')});
  await page.getByLabel('Alt (UK)').fill('Обкладинка');
  await page.getByLabel('Alt (EN)').fill('Cover');
  await page.getByRole('button',{name:'🇬🇧 English'}).click();
  await page.getByLabel('Title',{exact:true}).fill('A new article about constellations');
  await page.getByLabel('Short description').fill('Summary');
  await page.getByLabel('Article (paragraphs separated by blank lines)').fill('## Heading\n\n'+href);
  await page.getByRole('button',{name:'Попередній перегляд'}).click();
  await expect(page.locator('.as-editorial-preview-panel a')).toHaveAttribute('href',href);
  await page.getByRole('button',{name:'Створити чернетку'}).click();
  await expect(page.locator('.as-editorial-pill')).toHaveText('DRAFT');
  const entry=await prisma.editorialEntry.findUniqueOrThrow({where:{kind_slug:{kind:'ACADEMY',slug}}});
  const image='/api/v1/content/media/'+entry.document.cover.id;
  expect((await page.request.get(image)).status()).toBe(404);
  await page.getByRole('button',{name:'Опублікувати одразу'}).click();
  await expect(page.locator('.as-editorial-pill')).toHaveText('PUBLISHED');
  expect((await page.request.get(image)).status()).toBe(200);
  await page.goto('/uk/pedia/topic/astronomy');
  await expect(page.getByRole('link',{name:/Новий матеріал про сузір/})).toBeVisible();
  for(const locale of ['uk','en']){
   await page.goto('/'+locale+'/pedia/'+slug);
   await expect(page.locator('article a[href="'+href+'"]')).toBeVisible();
   await expect(page.locator('.as-editorial-cover img')).toBeVisible();
   await expect(page.locator('article')).not.toContainText('Knowledge check');
   const raw=await (await page.request.get('/'+locale+'/pedia/'+slug)).text();
   for(const alternate of ['uk','en','x-default']){
    const lang=alternate==='uk'?'uk':'en';
    expect(raw).toMatch(new RegExp('<link\\b[^>]*rel="alternate"[^>]*hreflang="'+alternate+'"[^>]*href="'+escapedSite+'/'+lang+'/pedia/'+slug+'"','i'));
   }
   expect(raw).toMatch(new RegExp('<link\\b[^>]*rel="canonical"[^>]*href="'+escapedSite+'/'+locale+'/pedia/'+slug+'"','i'));
   expect(raw).toContain(href);expect(raw).toContain('application/ld+json');
  }
  await page.goto('/uk/editorial');
  await page.locator('.as-editorial-item',{hasText:slug}).click();
  await page.getByLabel('Назва',{exact:true}).fill('Оновлений матеріал про сузір’я');
  await page.getByRole('button',{name:'Оновити публікацію'}).click();
  await expect(page.getByRole('status')).toContainText('Публікацію оновлено');
  expect((await page.request.get('/api/v1/content/ACADEMY/'+slug)).status()).toBe(200);
  await page.getByRole('button',{name:'Зняти з публікації'}).click();
  await expect(page.locator('.as-editorial-pill')).toHaveText('ARCHIVED');
  expect((await page.request.get('/api/v1/content/ACADEMY/'+slug)).status()).toBe(404);
 }finally{await prisma.editorialEntry.deleteMany({where:{kind:'ACADEMY',slug}});await prisma.$disconnect();}
});
