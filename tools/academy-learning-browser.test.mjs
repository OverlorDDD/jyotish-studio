import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {chromium,expect} from '@playwright/test';
import {bridgeSource} from './academy-progress-media.mjs';
import {updateLearningProgress} from '../apps/api/src/academy-learning-progress.ts';
import {LESSON_IDS,courseLessonIds,PRACTICE_TOTALS,lessonHref} from '../apps/web/lib/academy-learning.ts';
const require=createRequire(import.meta.url);
const {build}=require(require.resolve('esbuild',{paths:[dirname(require.resolve('tsx'))]}));
const site='https://galaxiora.com',media='https://academy-media.galaxiora.com';
async function bundle(){
 const result=await build({stdin:{contents:`
 import React from 'react';import {createRoot} from 'react-dom/client';
 import {AcademyStudentPanel} from './apps/web/app/[locale]/academy/AcademyStudentPanel.tsx';
 import academyStyles from './apps/web/app/[locale]/academy/Academy.module.css';
 import {courseLessonIds} from './apps/web/lib/academy-learning.ts';
 const url=new URL(location.href),course=url.searchParams.get('course')==='integrated-v'?'integrated-v':url.searchParams.get('course')==='timing-iv'?'timing-iv':url.searchParams.get('course')==='practitioner-iii'?'practitioner-iii':url.searchParams.get('course')==='beginner-ii'?'beginner-ii':'beginner-i',LESSON_IDS=courseLessonIds(course),id=url.searchParams.get('lesson')||LESSON_IDS[0],i=LESSON_IDS.indexOf(id),locale=url.pathname.startsWith('/uk/')?'uk':'en';
 const examLayout=url.searchParams.has('exam-layout');
 const panel=<AcademyStudentPanel key={id} course={course} lessonId={examLayout?undefined:id} canMark={!examLayout} locale={locale} outline={LESSON_IDS.map(id=>({id,title:id}))} frame={examLayout?undefined:{title:'OpenMAIC fixture',tracked:true,src:'https://academy-media.galaxiora.com/beginner-i/en/lesson-0'+(i+1)+'-progress-v1.html'}} resources={null} future={null}><h2>{id}</h2></AcademyStudentPanel>;
 createRoot(document.getElementById('root')).render(examLayout?<article className={academyStyles.page}>{panel}</article>:panel);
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
  await expect(header.getByRole('link',{name:'Sign in to save progress and earn your diploma.'})).toBeVisible();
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

test('final assessment with actual global CSS: all five courses, 25 readable questions, 100 native choices, four viewport widths and keyboard selection', {timeout:150000},async()=>{
 const assets=await bundle(),globalCSS=await readFile(resolve('apps/web/app/globals.css'),'utf8'),browser=await chromium.launch({headless:true});
 // Deliberately synthetic public payload; never expose the private bank or its keys.
 const options=['Document the uncertainty and check the historical time-zone conversion before interpreting the chart.','Select a reference frame and verify the relevant birth information.','Treat an approximate time as exact when the chart looks plausible.','Use the chart as a traditional interpretive framework rather than a guaranteed prediction.'];
 const questions=Array.from({length:25},(_,i)=>({id:'fixture-'+i,prompt:'A recorded local time is uncertain by an hour. What should you do first?',options:options.map((text,j)=>({id:String(j),text}))}));
 try{
  for(const course of ['beginner-i','beginner-ii','practitioner-iii','timing-iv','integrated-v'])for(const [width,height,locale] of [[1440,900,'en'],[768,900,'uk'],[390,844,'en'],[320,720,'uk']]){
   const ids=courseLessonIds(course),enrollment={completed:[...ids],lastLesson:ids[4],learningState:{},passedAt:null,certificate:null};
   const context=await browser.newContext({viewport:{width,height},serviceWorkers:'block'}),page=await context.newPage();
   try{
    await context.route('**/*',async route=>{
     const u=new URL(route.request().url()),path=u.pathname;
     if(u.origin!==site)return route.abort();
     if(path==='/fixture.js')return route.fulfill({contentType:'application/javascript; charset=utf-8',body:assets.js});
     if(path==='/fixture.css')return route.fulfill({contentType:'text/css; charset=utf-8',body:assets.css});
     if(path==='/global.css')return route.fulfill({contentType:'text/css; charset=utf-8',body:globalCSS});
     if(path==='/api/v1/academy/state'){assert.equal(u.searchParams.get('course'),course==='beginner-i'?null:course);return route.fulfill({json:{email:'fixture@example.invalid',enrollment}});}
     if(path==='/api/v1/academy/exam/start'){assert.equal(u.searchParams.get('course'),course==='beginner-i'?null:course);return route.fulfill({json:{attemptId:'fixture',version:'fixture',questions:['practitioner-iii','timing-iv','integrated-v'].includes(course)?questions.map((q,i)=>({...q,case:{id:'case-'+Math.floor(i/5),title:'Case context '+Math.floor(i/5),context:'All required case facts are visible here.',step:i%5+1}})):questions}});}
     if(path==='/'+locale+'/academy')return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/global.css"><link rel="stylesheet" href="/fixture.css"></head><body><div class="as-shell"><main class="as-main"><div id="root"></div></main></div><script src="/fixture.js"></script></body></html>'});
     return route.abort();
    });
    await page.goto(site+'/'+locale+'/academy?exam-layout=1'+(course==='beginner-i'?'':'&course='+course));
    const panel=page.locator('#academy-assessment');
    await panel.getByRole('button',{name:'Start final exam'}).click();
    await expect(panel.locator('fieldset')).toHaveCount(25);
    await expect(panel.getByRole('radio')).toHaveCount(100);
    if(['practitioner-iii','timing-iv','integrated-v'].includes(course)){const groups=panel.locator('[data-exam-case]');await expect(groups).toHaveCount(5);await expect(panel.locator('details')).toHaveCount(0);for(let i=0;i<5;i++){await expect(groups.nth(i).getByText('All required case facts are visible here.',{exact:true})).toBeVisible();await expect(groups.nth(i).locator('fieldset')).toHaveCount(5);assert.deepEqual(await groups.nth(i).locator('fieldset').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.caseStep))),[1,2,3,4,5]);}}
    const geometry=await panel.locator('fieldset label').evaluateAll(rows=>rows.map(row=>{
     const a=row.querySelector('input').getBoundingClientRect(),span=row.querySelector('span'),t=span.getBoundingClientRect(),r=row.getBoundingClientRect();
     return {radioWidth:a.width,radioHeight:a.height,textWidth:t.width,rowWidth:r.width,rowHeight:r.height,gap:t.left-a.right,rightOverflow:t.right-r.right,textScroll:span.scrollWidth-span.clientWidth,fontSize:parseFloat(getComputedStyle(span).fontSize)};
    }));
    assert.equal(geometry.length,100);
    for(const g of geometry){
     assert.ok(g.radioWidth>=18&&g.radioWidth<=22&&g.radioHeight>=18&&g.radioHeight<=22,JSON.stringify({width,g}));
     assert.ok(g.fontSize>=15&&g.textWidth>=g.rowWidth*.6&&g.rowHeight>=44&&g.gap>=8&&g.rightOverflow<=1&&g.textScroll<=1,JSON.stringify({width,g}));
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflow at '+width);
    const first=panel.locator('fieldset').first(),last=panel.locator('fieldset').last();
    await first.locator('label span').first().click();await expect(first.getByRole('radio').first()).toBeChecked();
    await first.getByRole('radio').first().focus();await page.keyboard.press('ArrowDown');await expect(first.getByRole('radio').nth(1)).toBeChecked();
    await last.locator('label span').last().click();await expect(last.getByRole('radio').last()).toBeChecked();
    await expect(panel).toContainText('2 / 25 answered');
    await expect(panel.getByRole('button',{name:'Submit final assessment'})).toBeDisabled();
    console.log('PASS: FINAL_ASSESSMENT_GEOMETRY_100_CHOICES '+locale+' '+width);
   }finally{await context.close();}
  }
 }finally{await browser.close();}
});

test('private course start is the only primary action and enrolls once on explicit click', {timeout:90000},async()=>{
 const assets=await bundle(),globalCSS=await readFile(resolve('apps/web/app/globals.css'),'utf8'),browser=await chromium.launch({headless:true});
 try{
  for(const course of ['beginner-ii','practitioner-iii','timing-iv','integrated-v'])for(const [width,locale] of [[1440,'en'],[320,'uk']]){
   let enrollment=null,writes=0,failed=false;
   const ids=courseLessonIds(course),context=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'}),page=await context.newPage();
   try{
    await context.route('**/*',async route=>{
     const u=new URL(route.request().url()),p=u.pathname;if(u.origin!==site)return route.abort();
     if(p==='/fixture.js')return route.fulfill({contentType:'application/javascript; charset=utf-8',body:assets.js});
     if(p==='/fixture.css')return route.fulfill({contentType:'text/css',body:assets.css});
     if(p==='/global.css')return route.fulfill({contentType:'text/css',body:globalCSS});
     if(p==='/api/v1/academy/state'){assert.equal(u.searchParams.get('course'),course);return route.fulfill({json:{email:'fixture@example.invalid',enrollment}});}
     if(p==='/api/v1/academy/enroll'){assert.equal(u.searchParams.get('course'),course);writes++;if(!failed){failed=true;return route.fulfill({status:500,json:{message:'Fixture enrollment failure'}});}enrollment={completed:[],lastLesson:null,learningState:{},passedAt:null,certificate:null};return route.fulfill({status:201,json:{ok:true}});}
     if(p==='/api/v1/academy/progress/'+ids[0])return route.fulfill({json:{completed:[],lastLesson:ids[0],learningState:{}}});
     if(p==='/'+locale+'/academy')return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/global.css"><link rel="stylesheet" href="/fixture.css"></head><body><div class="as-shell"><main class="as-main"><div id="root"></div></main></div><script src="/fixture.js"></script></body></html>'});
     return route.abort();
    });
    await page.goto(site+'/'+locale+'/academy?exam-layout=1&course='+course);
    const header=page.getByRole('region',{name:locale==='uk'?'Прогрес курсу':'Course progress'}),start=header.getByRole('button',{name:locale==='uk'?'Почати навчання':'Start learning',exact:true});
    await expect(start).toBeVisible();await expect(header.getByRole('button')).toHaveCount(1);await expect(header.getByRole('link')).toHaveCount(0);assert.equal(writes,0);
    assert.ok(await start.evaluate(b=>b.getBoundingClientRect().height>=48));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await start.click();await expect(page.getByText('Fixture enrollment failure',{exact:true})).toBeVisible();assert.equal(writes,1);assert.equal(enrollment,null);
    await start.click();await expect(page).toHaveURL(site+lessonHref(locale,ids[0],course));await expect(header).toContainText('0 / 5');assert.equal(writes,2);
    await page.reload();await expect(header).toContainText('0 / 5');assert.equal(writes,2);await expect(header.getByRole('button',{name:locale==='uk'?'Почати навчання':'Start learning',exact:true})).toHaveCount(0);
    console.log('PASS: PRIVATE_START_ACTION '+course+' '+locale+' '+width);
   }finally{await context.close();}
  }
 }finally{await browser.close();}
});
