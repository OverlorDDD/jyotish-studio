import {test,expect} from '@playwright/test';
import {openMenu} from './open-menu.mjs';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const mockFace="window.faceapi={nets:{tinyFaceDetector:{loadFromUri:async()=>{}},faceExpressionNet:{loadFromUri:async()=>{}}},TinyFaceDetectorOptions:class{},detectSingleFace:()=>({withFaceExpressions:async()=>({expressions:{neutral:1}})})};";
const mockSeg="window.SelfieSegmentation=class{setOptions(){} async initialize(){} onResults(fn){this.fn=fn;} async send({image}){const c=document.createElement('canvas');c.width=64;c.height=48;const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(8,8,48,40);this.fn({image,segmentationMask:c});}async close(){}};";
test('GAURA single page, stable neutral result, cleanup, combined report',async({page})=>{
 test.setTimeout(100000);
 const modelRequests=[],outgoing=[],cameraRequests=[];
 await page.addInitScript(()=>{
  window.gauraTracks=[];window.gauraCameraCalls=0;
  Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async()=>{window.gauraCameraCalls++;const c=document.createElement('canvas');c.width=320;c.height=240;const ctx=c.getContext('2d');ctx.fillStyle='#425872';ctx.fillRect(0,0,320,240);const timer=setInterval(()=>ctx.fillRect(0,0,320,240),100);const stream=c.captureStream(10);for(const t of stream.getTracks()){const stop=t.stop.bind(t);t.stop=()=>{clearInterval(timer);stop();};window.gauraTracks.push(t);}return stream;}});
 });
 await page.route('**/aura/vendor/face/face-api.js',r=>{modelRequests.push('face');return r.fulfill({contentType:'application/javascript',body:mockFace});});
 await page.route('**/aura/vendor/mediapipe/selfie_segmentation.js',r=>{modelRequests.push('seg');return r.fulfill({contentType:'application/javascript',body:mockSeg});});
 await page.route('**/api/v1/personal/profile',r=>r.fulfill({status:200,json:{charts:[{id:'fixture',date:'1992-05-18'}]}}));
 page.on('request',r=>{if(['POST','PUT','PATCH'].includes(r.method()))outgoing.push(r.url());});
 const response=await page.goto('/uk/aura');expect(response.status()).toBe(200);expect(response.headers()['permissions-policy']).toContain('camera=(self)');expect(response.headers()['x-frame-options']).toBe('DENY');
 await expect(page.getByRole('heading',{name:'GalaxiAura',exact:true})).toBeVisible();
 await expect(page.locator('#gaura-birth')).toHaveValue('1992-05-18');
 await expect.poll(()=>page.evaluate(()=>window.gauraCameraCalls)).toBe(0);
 await expect.poll(()=>Array.from(new Set(modelRequests)).sort()).toEqual(['face','seg']);
 await openMenu(page);const nav=page.getByRole('button',{name:'Партнери',exact:true});await expect(nav).toBeVisible();const delta=await nav.evaluate(el=>{const a=el.getBoundingClientRect(),b=el.querySelector('svg').getBoundingClientRect();return Math.abs((a.top+a.height/2)-(b.top+b.height/2));});expect(delta).toBeLessThanOrEqual(1);await page.keyboard.press('Escape');
 const start=page.getByRole('button',{name:'Почати сканування',exact:true});await start.click();
 await expect(page.getByText('Колір для споглядання',{exact:true})).toBeVisible({timeout:30000});
 const reading=page.getByText('Колір для споглядання',{exact:true}).locator('..').getByRole('heading');const color=await reading.innerText();
 await expect(page.getByRole('heading',{name:'Ваші біоритми сьогодні'})).toBeVisible();
 await expect(page.getByRole('img',{name:'Портрет аури'})).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>window.gauraTracks.every(t=>t.readyState==='ended'))).toBe(true);
 await page.getByText('Технічні дані сеансу',{exact:true}).click();await expect(page.locator('details[open]').getByText(/Випадковий резервний вибір/)).toBeVisible();
 await page.getByRole('button',{name:'Новий сеанс',exact:true}).click();
 await expect(page.getByText('Колір для споглядання',{exact:true})).toBeVisible({timeout:30000});
 await expect(reading).toHaveText(color);
 await page.getByText('Технічні дані сеансу',{exact:true}).click();await expect(page.locator('details[open]').getByText(/Повтор попереднього кольору сеансу/)).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>window.gauraTracks.every(t=>t.readyState==='ended'))).toBe(true);
 await page.emulateMedia({media:'print'});await expect(page.getByRole('heading',{name:'Наступні 7 днів'})).toBeVisible();await expect(page.getByRole('heading',{name:'Наступні 30 днів'})).toBeVisible();
 const pages=page.locator('[data-gaura-print-page]');await expect(pages).toHaveCount(3);
 const bounds=await pages.evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().height));expect(Math.max(...bounds)).toBeLessThan(273*96/25.4);
 const dir=mkdtempSync(join(tmpdir(),'gaura-pdf-'));try{
  const file=join(dir,'report.pdf');const pdf=await page.pdf({path:file,format:'A4',preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false});expect(pdf.subarray(0,4).toString()).toBe('%PDF');
  expect(execFileSync('pdfinfo',[file],{encoding:'utf8'})).toMatch(/Pages:\s+3\b/);
  const extract=n=>execFileSync('pdftotext',['-f',String(n),'-l',String(n),file,'-'],{encoding:'utf8'});
  expect(extract(1)).toContain('Aura Reader');expect(extract(1)).toContain('El Holístico');
  expect(extract(2)).toContain('Практичні рекомендації');
  expect(extract(3)).toContain('Наступні 7 днів');expect(extract(3)).toContain('Наступні 30 днів');
  expect([1,2,3].map(extract).join(' ')).not.toMatch(/Метод вибору: аналіз міміки|Selection: facial-expression analysis/);
 }finally{rmSync(dir,{recursive:true,force:true});}
 await page.emulateMedia({media:'screen'});
 await page.getByRole('button',{name:'Очистити',exact:true}).click();await expect(page.getByRole('img',{name:'Портрет аури'})).toHaveCount(0);
 expect(outgoing.filter(url=>/aura|biorhythm/.test(url))).toEqual([]);
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
test('GAURA English and retired routes',async({page,request})=>{
 await page.route('**/aura/vendor/face/face-api.js',r=>r.fulfill({contentType:'application/javascript',body:mockFace}));await page.route('**/aura/vendor/mediapipe/selfie_segmentation.js',r=>r.fulfill({contentType:'application/javascript',body:mockSeg}));
 await page.route('**/api/v1/personal/profile',r=>r.fulfill({status:401,json:{}}));
 await page.goto('/en/aura');await expect(page.getByRole('heading',{name:'GalaxiAura',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Start scan',exact:true})).toBeDisabled();
 for(const p of ['/uk/biorhythm','/embed/v1/aura','/embed/v1/biorhythm'])expect((await request.get(p)).status()).toBe(404);
 const h=await request.get('/en/partners');expect(h.headers()['permissions-policy']).toContain('camera=()');
});

test('GAURA real locally served model initialization',async({page})=>{test.setTimeout(90000);await page.route('**/api/v1/personal/profile',r=>r.fulfill({status:401,json:{}}));await page.goto('/en/aura');await expect(page.getByText('● Models ready',{exact:true})).toBeVisible({timeout:60000});});
