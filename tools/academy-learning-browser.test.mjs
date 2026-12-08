import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {chromium,expect} from '@playwright/test';
import {bridgeSource} from './academy-progress-media.mjs';
import {updateLearningProgress} from '../apps/api/src/academy-learning-progress.ts';
import {LESSON_IDS,PRACTICE_TOTALS,lessonHref} from '../apps/web/lib/academy-learning.ts';
const require=createRequire(import.meta.url);
const {build}=require(require.resolve('esbuild',{paths:[dirname(require.resolve('tsx'))]}));
const site='https://galaxiora.com',media='https://academy-media.galaxiora.com';
async function bundle(){
 const result=await build({stdin:{contents:`
 import React from 'react';import {createRoot} from 'react-dom/client';
 import {AcademyStudentPanel} from './apps/web/app/[locale]/academy/AcademyStudentPanel.tsx';
 import {LESSON_IDS} from './apps/web/lib/academy-learning.ts';
 const url=new URL(location.href),id=url.searchParams.get('lesson')||LESSON_IDS[0],i=LESSON_IDS.indexOf(id),locale=url.pathname.startsWith('/uk/')?'uk':'en';
 createRoot(document.getElementById('root')).render(<AcademyStudentPanel key={id} lessonId={id} canMark={true} locale={locale} outline={LESSON_IDS.map(id=>({id,title:id}))} frame={{title:'OpenMAIC fixture',tracked:true,src:'https://academy-media.galaxiora.com/beginner-i/en/lesson-0'+(i+1)+'-progress-v1.html'}} resources={null} future={null}><h2>{id}</h2></AcademyStudentPanel>);
 `,resolveDir:process.cwd(),sourcefile:'academy-ui-fixture.tsx',loader:'tsx'},bundle:true,write:false,outdir:'academy-fixture-build',entryNames:'fixture',format:'iife',platform:'browser',jsx:'automatic',loader:{'.css':'local-css'},define:{'process.env.NODE_ENV':'"production"'},plugins:[{name:'fixture-only',setup(b){
  b.onResolve({filter:/^next\/(?:link|navigation)$/},args=>({path:args.path,namespace:'fixture'}));
  b.onResolve({filter:/first-party-analytics$/},()=>({path:'analytics',namespace:'fixture'}));
  b.onLoad({filter:/.*/,namespace:'fixture'},args=>({loader:'jsx',resolveDir:process.cwd(),contents:args.path==='next/link'?`import React from 'react';export default function Link({href,children,...props}){return <a href={href} {...props}>{children}</a>;}`:args.path==='next/navigation'?`export function useRouter(){return {push(url){location.assign(url);}};}`:`export function emitAcademyMetric(){}`}));
 }}]});
 const js=result.outputFiles.find(f=>f.path.endsWith('.js')),css=result.outputFiles.find(f=>f.path.endsWith('.css'));assert.ok(js&&css);return {js:js.text,css:css.text};
}
function fixtureMedia(i){
 const id=LESSON_IDS[i],total=PRACTICE_TOTALS[i];
 return `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="openmaic-player"><div data-testid="scene" data-scene-index="0" data-scene-type="slide"><button id="advance">Advance to slide 4</button><button id="fullscreen">Fullscreen</button><button id="quiz">Go to quiz</button><button id="low">Submit low</button><button id="pass">Submit pass</button><div id="result"></div></div></div><script>
 const scene=document.querySelector('[data-testid="scene"]'),result=document.getElementById('result');function go(n){scene.dataset.sceneIndex=String(n-1);scene.dataset.sceneType=n===11?'quiz':'slide';result.replaceChildren();}function score(n){go(11);const x=document.createElement('span');x.dataset.testid='quiz-score';x.textContent='Score: '+n+' / '+${total};result.append(x);}
 go(Number(location.hash.match(/#scene-(\\d+)/)?.[1]||1));document.getElementById('fullscreen').onclick=()=>document.getElementById('openmaic-player').requestFullscreen();document.getElementById('advance').onclick=()=>go(4);document.getElementById('quiz').onclick=()=>go(11);document.getElementById('low').onclick=()=>score(2);document.getElementById('pass').onclick=()=>score(${total});
 </script><script>${bridgeSource(id,total)}</script></body></html>`;
}
test('real React workspace + sandboxed Chromium bridge: guest, persist, reload, low/pass, failure/retry, return, continue, mobile', {timeout:90000},async()=>{
 const assets=await bundle(),browser=await chromium.launch({headless:true});
 try{
  const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'}),page=await context.newPage();
  let signedIn=false,enrollment=null,failNext=false,writes=0;const id=LESSON_IDS[0];
  await context.route('**/*',async route=>{
   const u=new URL(route.request().url()),path=u.pathname;
   if(u.origin===media){const match=/^\/beginner-i\/en\/lesson-0([1-5])-progress-v1\.html$/.exec(path);if(match)return route.fulfill({contentType:'text/html; charset=utf-8',headers:{'Content-Security-Policy':"sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'"},body:fixtureMedia(Number(match[1])-1)});return route.abort();}
   if(u.origin!==site)return route.abort();
   if(path==='/fixture.js')return route.fulfill({contentType:'application/javascript; charset=utf-8',body:assets.js});
   if(path==='/fixture.css')return route.fulfill({contentType:'text/css',body:assets.css});
   if(path==='/api/v1/academy/state')return route.fulfill({status:signedIn?200:401,json:signedIn?{email:'fixture@example.invalid',enrollment}:{message:'Sign in'}});
   if(path==='/api/v1/academy/enroll'){assert.ok(signedIn);enrollment={completed:[],lastLesson:null,learningState:{},passedAt:null,certificate:null};return route.fulfill({status:201,json:{ok:true}});}
   if(path.startsWith('/api/v1/academy/progress/')){
    assert.ok(signedIn&&enrollment);writes++;if(failNext){failNext=false;return route.fulfill({status:503,json:{message:'Fixture save failure'}});}
    const lesson=decodeURIComponent(path.split('/').at(-1)),data=route.request().postDataJSON(),r=updateLearningProgress(enrollment.learningState,lesson,data);
    enrollment={...enrollment,lastLesson:lesson,learningState:r.progress,completed:r.complete?[...new Set([...enrollment.completed,lesson])]:enrollment.completed};
    return route.fulfill({status:201,json:{completed:enrollment.completed,lastLesson:lesson,learningState:enrollment.learningState}});
   }
   if(/^\/(?:en|uk)\/academy$/.test(path))return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/fixture.css"></head><body style="margin:0;background:#101a30;color:#f4efe3"><main style="max-width:1200px;margin:auto;padding:12px"><div id="root"></div></main><script src="/fixture.js"></script></body></html>'});
   return route.abort();
  });
  const url=site+lessonHref('en',id);await page.goto(url);
  const header=page.getByRole('region',{name:'Course progress'}),frame=page.frameLocator('iframe'),finish=page.getByRole('region',{name:'Finish lesson'});
  await expect(header.getByRole('link',{name:'Sign in to save progress and earn your certificate.'})).toBeVisible();
  await frame.getByRole('button',{name:'Advance to slide 4'}).click();assert.equal(writes,0);
  signedIn=true;await page.reload();await header.getByRole('button',{name:'Enroll for free'}).click();
  await expect(header).toContainText('0 / 5');await frame.getByRole('button',{name:'Advance to slide 4'}).click();
  await expect.poll(()=>enrollment?.learningState[id]?.scene).toBe(4);await expect(finish).toContainText('Progress saved');
  await page.reload();await expect(page.locator('iframe')).toHaveAttribute('src',/#scene-4$/);await expect(page.getByRole('progressbar',{name:'Position in lesson'})).toHaveAttribute('value','4');
  await expect(finish).toContainText('Progress saved');
  await page.evaluate(id=>window.postMessage({type:'galaxiora:academy-progress:v1',lesson:id,scene:11,practice:{correct:8,total:8}},location.origin),id);
  await page.waitForTimeout(300);assert.equal(enrollment.completed.length,0);
  await frame.getByRole('button',{name:'Submit low'}).click();await expect(finish).toContainText('2/8');assert.equal(enrollment.completed.length,0);
  failNext=true;await frame.getByRole('button',{name:'Submit pass'}).click();await expect(finish).toContainText('Could not save');assert.equal(enrollment.completed.length,0);
  await finish.getByRole('button',{name:'Retry saving'}).click();await expect(header).toContainText('1 / 5');await expect(finish).toContainText('8/8');await expect(finish).toContainText('Progress saved');
  await expect.poll(()=>frame.locator('html').evaluate(()=>document.characterSet)).toBe('UTF-8');
  const returnAction=frame.getByTestId('academy-return-to-course');await expect(returnAction).toHaveAccessibleName('Return to course — next step →');await expect(returnAction).toBeVisible();
  await frame.getByRole('button',{name:'Fullscreen',exact:true}).click();await expect.poll(()=>page.evaluate(()=>!!document.fullscreenElement)).toBe(true);
  await expect.poll(()=>returnAction.evaluate(b=>!!document.fullscreenElement?.contains(b))).toBe(true);
  await returnAction.click();await expect.poll(()=>page.evaluate(()=>!!document.fullscreenElement)).toBe(false);await expect(finish).toBeFocused();
  await page.reload();await expect(header).toContainText('1 / 5');await expect(page.locator('iframe')).toHaveAttribute('src',/#scene-11$/);await expect(finish).toContainText('8/8');
  await expect(page.getByRole('navigation',{name:'Course outline'})).toContainText('Completed · Quiz 8/8');
  await finish.getByRole('button',{name:'Next unfinished lesson →'}).click();await expect(page).toHaveURL(site+lessonHref('en',LESSON_IDS[1]));
  await expect(header).toContainText('1 / 5');await expect(page.getByRole('button',{name:'Complete all five lessons first'})).toBeDisabled();
  await page.setViewportSize({width:390,height:844});await page.goto(site+lessonHref('uk',LESSON_IDS[1]));
  await expect(page.getByRole('region',{name:'Прогрес курсу'})).toContainText('1 / 5');await expect(page.getByRole('navigation',{name:'Програма курсу'})).toContainText('Завершено · Тест 8/8');
  await expect(page.getByRole('button',{name:'Завершити урок і продовжити →'})).toBeVisible();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  await context.close();
 }finally{await browser.close();}
});
