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
  await page.getByRole('button',{name:'🇬🇧 English'}).click();
  await page.getByLabel('Alt (EN)').fill('Cover');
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

test('Blog author: one language, first article through the administrator, the next one alone, others stay closed',async({page,browser})=>{
 test.setTimeout(150000);
 page.on('dialog',dialog=>dialog.accept());
 const prisma=new PrismaClient(),stamp=Date.now()+'-'+Math.random().toString(36).slice(2,6);
 const first='author-first-'+stamp,second='author-second-'+stamp;
 const origin=process.env.PLAYWRIGHT_BASE_URL||'http://127.0.0.1:3000';
 const adminContext=await browser.newContext({baseURL:origin}),admin=await adminContext.newPage();
 admin.on('dialog',dialog=>dialog.accept());
 try{
  expect((await fixtureAccount(page,{data:{email:'author-'+stamp+'@example.invalid',password:'Author-browser-only-2026'}})).status()).toBe(201);
  expect((await fixtureAccount(admin,{data:{email:'admin-'+stamp+'@example.invalid',password:'Author-browser-only-2026'}})).status()).toBe(201);
  await prisma.user.update({where:{email:'admin-'+stamp+'@example.invalid'},data:{role:'ADMIN'}});
  const author=await prisma.user.findUniqueOrThrow({where:{email:'author-'+stamp+'@example.invalid'}});
  // An ordinary member cannot write and cannot give the right.
  expect((await page.request.get('/api/v1/editorial/entries')).status()).toBe(403);
  expect((await page.request.patch('/api/v1/admin/users/'+author.id+'/author',{data:{enabled:true},headers:{origin}})).status()).toBe(403);
  await admin.goto('/uk/admin#users');
  await admin.getByRole('button',{name:'Автор блогу: '+author.email}).click();
  await expect(admin.getByRole('button',{name:'Автор блогу: '+author.email})).toContainText('забрати');
  await page.goto('/uk/editorial');
  await expect(page.getByRole('heading',{level:2,name:'Мої статті'})).toBeVisible();
  await page.getByRole('button',{name:'Створити чернетку'}).click();
  await expect(page.getByRole('alert').filter({hasText:'Напишіть назву'})).toBeVisible();
  await page.getByLabel('Назва',{exact:true}).fill('Місяць і сон');
  await expect(page.getByLabel('URL-адреса (латиницею)')).toHaveValue('misiats-i-son');
  await page.getByLabel('URL-адреса (латиницею)').fill(first);
  await page.getByLabel('Ваше ім’я під статтею').fill('Олена Коваль');
  await page.getByLabel('Короткий опис').fill('Спостереження за сном протягом місяця.');
  await page.getByLabel('Текст статті (абзаци через порожній рядок)').fill('Перший абзац.\n\n[Джерело](https://example.org/)');
  await page.getByRole('button',{name:'Створити чернетку'}).click();
  await expect(page.locator('.as-editorial-pill')).toHaveText('Чернетка');
  await expect(page.getByRole('button',{name:'Опублікувати одразу'})).toHaveCount(0);
  const entry=await prisma.editorialEntry.findUniqueOrThrow({where:{kind_slug:{kind:'ACADEMY',slug:first}}});
  expect(entry.document.title).toEqual({uk:'Місяць і сон'});
  const forced=await page.request.post('/api/v1/editorial/entries/'+entry.id+'/transition',{data:{action:'publish-direct',expectedRevision:entry.revision},headers:{origin}});
  expect(forced.status()).toBe(403);
  await page.getByRole('button',{name:'Надіслати на перевірку'}).click();
  await expect(page.locator('.as-editorial-pill')).toHaveText('На перевірці');
  await admin.goto('/uk/admin');
  await admin.getByRole('link',{name:/Керування матеріалами · на перевірці/}).click();
  await admin.locator('.as-editorial-item',{hasText:first}).click();
  await admin.getByRole('button',{name:'Опублікувати одразу'}).click();
  await expect(admin.locator('.as-editorial-pill')).toHaveText('PUBLISHED');
  await page.goto('/uk/blog');
  await page.locator('[data-published="'+first+'"]').click();
  await expect(page.getByRole('heading',{level:1,name:'Місяць і сон'})).toBeVisible();
  await expect(page.locator('.as-article-author')).toContainText('Олена Коваль');
  await expect(page.locator('article a[href="https://example.org/"]')).toHaveAttribute('rel',/nofollow/);
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveCount(0);
  await page.goto('/en/blog/'+first);await expect(page).toHaveURL(new RegExp('/uk/blog/'+first+'$'));
  await page.goto('/uk/pedia/'+first);await expect(page).toHaveURL(new RegExp('/uk/blog/'+first+'$'));
  // The next article goes online without the administrator and remembers the name.
  await page.goto('/uk/editorial');
  await expect(page.getByLabel('Ваше ім’я під статтею')).toHaveValue('Олена Коваль');
  await page.getByLabel('Назва',{exact:true}).fill('Друга стаття');
  await page.getByLabel('URL-адреса (латиницею)').fill(second);
  await page.getByLabel('Короткий опис').fill('Опис другої статті.');
  await page.getByLabel('Текст статті (абзаци через порожній рядок)').fill('Текст.');
  await page.getByRole('button',{name:'Створити чернетку'}).click();
  await page.getByRole('button',{name:'Опублікувати одразу'}).click();
  await expect(page.locator('.as-editorial-pill')).toHaveText('Опубліковано');
  expect((await page.request.get('/api/v1/content/ACADEMY/'+second)).status()).toBe(200);
  // What the administrator takes down stays down.
  const live=await prisma.editorialEntry.findUniqueOrThrow({where:{kind_slug:{kind:'ACADEMY',slug:second}}});
  expect((await admin.request.post('/api/v1/editorial/entries/'+live.id+'/transition',{data:{action:'archive',expectedRevision:live.revision},headers:{origin}})).ok()).toBe(true);
  expect((await page.request.post('/api/v1/editorial/entries/'+live.id+'/transition',{data:{action:'reopen',expectedRevision:live.revision+1},headers:{origin}})).ok()).toBe(true);
  expect((await page.request.post('/api/v1/editorial/entries/'+live.id+'/transition',{data:{action:'publish-direct',expectedRevision:live.revision+2},headers:{origin}})).status()).toBe(403);
  // Without the right the editor closes at once; published articles stay.
  expect((await admin.request.patch('/api/v1/admin/users/'+author.id+'/author',{data:{enabled:false},headers:{origin}})).ok()).toBe(true);
  expect((await page.request.get('/api/v1/editorial/entries')).status()).toBe(403);
  expect((await page.request.get('/api/v1/content/ACADEMY/'+first)).status()).toBe(200);
 }finally{await prisma.editorialEntry.deleteMany({where:{kind:'ACADEMY',slug:{in:[first,second]}}});await prisma.$disconnect();await adminContext.close();}
});
