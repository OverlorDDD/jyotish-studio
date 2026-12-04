import {test,expect} from '@playwright/test';
import {createServer} from 'node:http';
import {once} from 'node:events';

for(const locale of ['uk','en']){
 const uk=locale==='uk';
 const embed='/'+locale+'/embed/breathing';
 const yoga='/'+locale+'/yoga', anchor='#breathing-widget';
 const copyLabel=uk?'Скопіювати код віджета':'Copy widget embed code';
 test(locale+' partner copies a localized iframe from the bottom of the Yoga page',async({page,context,baseURL,request})=>{
  const response=await request.get(embed);
  expect(response.status()).toBe(200);
  expect(response.headers()['x-frame-options']).toBeUndefined();
  expect(response.headers()['content-security-policy']).toContain("frame-ancestors 'self' https:");
  expect(response.headers()['x-robots-tag']).toContain('noindex');
  for(const path of ['/'+locale+'/yoga','/'+locale+'/account']){
   const normal=await request.get(path,{headers:{'x-galaxiora-embed':'breathing'}});
   expect(normal.headers()['x-frame-options']).toBe('DENY');
  }
  await page.goto('/'+locale+'/partners');
  const legacy=await request.get('/'+locale+'/widgets/breathing',{maxRedirects:0});
  expect(legacy.status()).toBe(308);
  expect(legacy.headers().location).toBe(yoga+anchor);
  const link=page.locator('a[href="'+yoga+anchor+'"]');
  await link.click();
  await expect(page).toHaveURL(new URL(yoga+anchor,baseURL).href);
  const footer=page.locator(anchor),button=footer.getByRole('button',{name:copyLabel});
  await expect(button).toBeInViewport();
  expect(await footer.evaluate(el=>el.nextElementSibling===null)).toBe(true);
  await expect(page.getByTestId('breath-start')).toHaveCount(1);
  await expect(page.locator('iframe[src*="/embed/breathing"]')).toHaveCount(0);
  await expect(footer.getByRole('textbox')).toHaveCount(0);
  await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(baseURL).origin});
  await button.click();
  await expect(footer.getByRole('status')).toHaveText(uk?'Код скопійовано':'Code copied');
  const copied=await page.evaluate(async()=>{
   const html=await navigator.clipboard.readText();
   const body=new DOMParser().parseFromString(html,'text/html').body;
   const frame=body.querySelector('iframe:only-child');
   return frame&&{src:frame.src,title:frame.title,policy:frame.referrerPolicy};
  });
  expect(copied).toEqual({src:'https://galaxiora.com'+embed,title:uk?'Дихальний таймер Galaxiora':'Galaxiora breathing timer',policy:'no-referrer'});
  await expect(footer.getByRole('textbox')).toHaveCount(0);
 });
 test(locale+' manual copy selects the code if clipboard access is denied',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject(new Error('Clipboard permission denied'))}}));
  await page.goto(yoga+'/gentle-breath');
  await page.getByTestId('breath-start').click();
  const footer=page.locator(anchor);
  await footer.getByRole('button',{name:copyLabel}).click();
  const field=footer.getByRole('textbox');
  await expect(field).toBeFocused();
  await expect(field).toHaveValue(new RegExp('https://galaxiora[.]com'+embed));
  expect(await field.evaluate(el=>el.selectionStart===0&&el.selectionEnd===el.value.length)).toBe(true);
  await expect(page.getByRole('button',{name:uk?'Пауза':'Pause',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await page.goto(yoga+'/desk-mobility');
  await expect(page.getByRole('button',{name:copyLabel})).toHaveCount(0);
 });
 test(locale+' a guest can pause, finish and open the original tool from a different website',async({page,baseURL})=>{
  const remote=new URL(embed,baseURL);
  const partner=createServer((_,res)=>{
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
   res.end('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><iframe style="border:0;width:100%;height:900px" title="Partner timer" src="'+remote.href+'"></iframe></body></html>');
  });
  partner.listen(0,'127.0.0.1');await once(partner,'listening');
  const requests=[];
  page.on('request',r=>{if(/google-analytics|googletagmanager|\/api\//.test(r.url()))requests.push(r.url());});
  try{
   await page.goto('http://127.0.0.1:'+partner.address().port);
   const frame=page.frameLocator('iframe'),start=frame.getByTestId('breath-start');
   await expect(start).toBeVisible();
   await expect(frame.getByRole('button',{name:copyLabel})).toHaveCount(0);
   const content=await (await page.locator('iframe').elementHandle()).contentFrame();
   expect(await content.locator('html').getAttribute('lang')).toBe(locale);
   expect(await content.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
   await page.evaluate(origin=>{
    window.partnerEvents=[];window.widgetReady=false;
    addEventListener('message',e=>{
     if(e.origin!==origin||e.source!==document.querySelector('iframe').contentWindow)return;
     if(e.data.type==='galaxiora.breathing.subscribed')window.widgetReady=true;
     if(e.data.type==='galaxiora.breathing.event')window.partnerEvents.push(e.data);
    });
   },remote.origin);
   await start.focus();await start.press('Enter');
   await frame.getByRole('button',{name:uk?'Пауза':'Pause',exact:true}).click();
   await frame.getByRole('button',{name:uk?'Продовжити':'Resume',exact:true}).click();
   await frame.getByRole('button',{name:uk?'Зупинити':'Stop',exact:true}).click();
   await frame.getByRole('button',{name:uk?'Ще раз':'Start again'}).click();
   expect(await page.evaluate(()=>window.partnerEvents)).toEqual([]);
   await page.evaluate(origin=>document.querySelector('iframe').contentWindow.postMessage({type:'galaxiora.breathing.subscribe',version:1},origin),remote.origin);
   await expect.poll(()=>page.evaluate(()=>window.widgetReady)).toBe(true);
   await frame.getByRole('button',{name:uk?/Рівне дихання/:/Equal breathing/}).click();
   // Run the real timer to the last cycle, advancing foreground frame timestamps only.
   await content.evaluate(()=>{
    let time=0;window.requestAnimationFrame=fn=>setTimeout(()=>{time+=250;fn(time);},1);
    window.cancelAnimationFrame=id=>clearTimeout(id);
   });
   await start.click();
   await expect(frame.getByRole('heading',{name:uk?'Усі цикли завершено':'All cycles completed'})).toBeVisible({timeout:20000});
   await expect(frame.getByTestId('practice-save')).toHaveCount(0);
   const original=frame.getByRole('link',{name:uk?'Відкрити у Galaxiora':'Open in Galaxiora'});
   await expect(original).toHaveAttribute('href',new RegExp('/'+locale+'/yoga[?]utm_source=galaxiora_widget'));
   const popup=page.waitForEvent('popup');await original.click();await (await popup).close();
   await expect.poll(()=>page.evaluate(()=>window.partnerEvents.map(e=>e.action))).toEqual(['start','complete','open']);
   expect(await page.evaluate(()=>Object.keys(window.partnerEvents[0]).sort())).toEqual(['action','type','version']);
   await page.evaluate(origin=>document.querySelector('iframe').contentWindow.postMessage({type:'galaxiora.breathing.unsubscribe',version:1},origin),remote.origin);
   await frame.getByRole('button',{name:uk?'Ще раз':'Start again'}).click();
   await start.click();
   await frame.getByRole('button',{name:uk?'Зупинити':'Stop',exact:true}).click();
   expect(await page.evaluate(()=>window.partnerEvents.length)).toBe(3);
   expect(requests).toEqual([]);
  }finally{partner.closeAllConnections();await new Promise(resolve=>partner.close(resolve));}
 });
}

for(const locale of ['uk','en']){
 for(const surface of ['embed','yoga']){
  test(locale+' '+surface+' waits for JavaScript before offering its first action',async({page})=>{
   const uk=locale==='uk',guest=surface==='embed';
   let releaseScripts;
   const ready=new Promise(resolve=>{releaseScripts=resolve;});
   await page.route(/\/_next\/static\/.*\.js(?:\?|$)/,async route=>{await ready;await route.continue();});
   try{
    await page.goto('/'+locale+(guest?'/embed/breathing':'/yoga#breathing-widget'),{waitUntil:'commit'});
    const button=guest?page.getByTestId('breath-start'):page.getByRole('button',{name:uk?'Скопіювати код віджета':'Copy widget embed code'});
    await expect(button).toBeVisible();
    await expect(button).toBeDisabled({timeout:1800});
    if(guest){
     await expect(page.getByRole('button',{name:uk?/Рівне дихання/:/Equal breathing/})).toBeDisabled();
     await expect(page.getByRole('link',{name:uk?'Відкрити у Galaxiora':'Open in Galaxiora'})).toHaveAttribute('href',/\/yoga\?/);
    }else{
     await expect(page.locator('#breathing-widget').getByRole('textbox')).toHaveCount(0);
    }
    releaseScripts();await expect(button).toBeEnabled();await button.click();
    if(guest)await expect(page.getByRole('button',{name:uk?'Пауза':'Pause',exact:true})).toBeVisible();
    else await expect(page.locator('#breathing-widget').getByRole('status')).toHaveText(uk?/скопійовано|виділений/:/copied|selected/);
   }finally{releaseScripts();}
  });
 }
}
