// Target-host gate: run only against a fresh, private derivative directory.
// No live site requests, no production account, no final exam bank.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium,expect} from '@playwright/test';
import {ACADEMY_LESSONS_EN,academyMediaFilename,academyMediaUrl} from '../apps/web/lib/academy-preview.ts';
import {PRACTICE_TOTALS} from '../apps/web/lib/academy-learning.ts';
import {deriveMedia} from './academy-progress-media.mjs';
const input=process.env.ACADEMY_PROGRESS_PRIVATE_SOURCE,staged=process.env.ACADEMY_PROGRESS_MEDIA_FIXTURE_DIR;
if(!input||!staged||input===staged)throw Error('Set separate reviewed private source and staged derivative directories');
const site='https://galaxiora.com',media='https://academy-media.galaxiora.com';
test('all five actual reviewed media derivatives: restore, practice score and return signal on desktop/mobile',{timeout:240000},async()=>{
 const assets=[];
 for(let i=0;i<ACADEMY_LESSONS_EN.length;i++){
  const lesson=ACADEMY_LESSONS_EN[i],original=await readFile(join(input,lesson.file)),derived=await readFile(join(staged,academyMediaFilename(lesson.file,true)));
  assert.deepEqual(derived,deriveMedia(original,lesson,i),'Derivative bytes '+lesson.file);
  const manifest=JSON.parse(/<script type="application\/json" id="openmaic-classroom">([\s\S]*?)<\/script>/.exec(original.toString())[1]);
  assets.push({lesson,derived,questions:manifest.scenes[10].content.questions});
 }
 const browser=await chromium.launch({headless:true});
 try{
  for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
   const ctx=await browser.newContext({viewport,serviceWorkers:'block'});
   await ctx.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.origin===media){const asset=assets.find(a=>academyMediaUrl(a.lesson.file,true)===u.href);if(asset)return route.fulfill({contentType:'text/html; charset=utf-8',headers:{'Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' data: blob:; style-src 'unsafe-inline' data:; img-src data: blob:; media-src data: blob:; font-src data:; frame-src data: blob:; worker-src data: blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; sandbox allow-scripts; frame-ancestors https://galaxiora.com"},body:asset.derived});return route.abort();}
    if(u.origin===site&&u.pathname==='/academy-fixture'){
     const i=Number(u.searchParams.get('lesson')),scene=Number(u.searchParams.get('scene'));assert.ok(Number.isInteger(i)&&i>=1&&i<=5&&[4,11].includes(scene));
     return route.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><script>window.received=[];addEventListener('message',e=>{if(e.origin==='null'&&e.source===document.querySelector('iframe')?.contentWindow)received.push(e.data)})</script><iframe title="Reviewed OpenMAIC" sandbox="allow-scripts" referrerpolicy="no-referrer" allowfullscreen src="${academyMediaUrl(assets[i-1].lesson.file,true)}#scene-${scene}" style="width:100%;height:80vh;border:0"></iframe></body></html>`});
    }
    return route.abort();
   });
   const page=await ctx.newPage();
   for(let i=0;i<assets.length;i++){
    const {lesson,questions}=assets[i],frame=page.frameLocator('iframe');
    await page.goto(site+'/academy-fixture?lesson='+(i+1)+'&scene=4');
    await expect(frame.getByTestId('scene')).toHaveAttribute('data-scene-index','3',{timeout:30000});
    await expect.poll(()=>page.evaluate(id=>received.some(x=>x.lesson===id&&x.scene===4),lesson.id)).toBe(true);
    assert.equal(await page.locator('iframe').evaluate(e=>{try{return !!e.contentWindow.document}catch{return false}}),false);
    await page.goto(site+'/academy-fixture?lesson='+(i+1)+'&scene=11');
    await expect(frame.getByTestId('quiz-question')).toHaveCount(PRACTICE_TOTALS[i],{timeout:30000});
    // Cold deep-link navigation restores the quiz but does not dismiss OpenMAIC's start overlay.
    // Use its native backdrop dismissal (no forced click, injected events or DOM edits).
    const overlay=frame.getByTestId('start-overlay');
    await expect(frame.getByTestId('start-playback')).toBeVisible();
    await expect(overlay).toBeVisible();
    await overlay.click({position:{x:8,y:8}});
    await expect(overlay).toHaveCount(0);
    await expect(frame.getByTestId('scene')).toHaveAttribute('data-scene-index','10');
    for(const q of questions){const choice=frame.locator('input[type=radio][name='+JSON.stringify(q.id)+'][value='+JSON.stringify(q.answer[0])+']');await choice.check();}
    await frame.getByTestId('quiz-submit').click();await expect(frame.getByTestId('quiz-score')).toContainText(PRACTICE_TOTALS[i]+' / '+PRACTICE_TOTALS[i]);
    await expect.poll(()=>page.evaluate(({id,total})=>received.some(x=>x.lesson===id&&x.scene===11&&x.practice?.correct===total&&x.practice?.total===total),{id:lesson.id,total:PRACTICE_TOTALS[i]})).toBe(true);
    await expect.poll(()=>frame.locator('html').evaluate(()=>document.characterSet)).toBe('UTF-8');
    const returnAction=frame.getByTestId('academy-return-to-course');await expect(returnAction).toHaveAccessibleName('Return to course — next step →');await returnAction.click();
    await expect.poll(()=>page.evaluate(id=>received.some(x=>x.lesson===id&&x.action==='continue'),lesson.id)).toBe(true);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
    console.log('PASS: REAL_REVIEWED_MEDIA_PROGRESS '+lesson.file+' '+viewport.width);
   }
   await ctx.close();
  }
 }finally{await browser.close();}
});
