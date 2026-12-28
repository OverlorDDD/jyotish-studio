// Private exact-assets acceptance only. Never run against production DB or public site.
import {chromium,expect} from '@playwright/test';
import {PrismaClient} from '@prisma/client';
import {sessionToken} from '../apps/api/src/auth.ts';
import {LEVEL_III,LEVEL_IV,LEVEL_V} from '../apps/api/src/academy-courses.ts';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {installAcademyRoute,finalizeAcademyBrowser} from './academy-browser-route.mjs';
// Keep the original Level III command intact. IV runs the same full journey.
const fifth=process.argv.includes('--level-v'),fourth=process.argv.includes('--level-iv'),course=fifth?LEVEL_V:fourth?LEVEL_IV:LEVEL_III;
const level=fifth?'V':fourth?'IV':'III',kind='diploma',prefix='ACADEMY_LEVEL_'+level;
const dir=process.env[prefix+'_DIR'];
const dbUrl=new URL(process.env.DATABASE_URL||'invalid:');
if(process.env.GALAXIORA_INTEGRATION_TEST!=='1'||dbUrl.hostname!=='127.0.0.1'||dbUrl.port!=='55435'||dbUrl.pathname!=='/galaxiora_a1_test'||process.env.RESEND_API_KEY!=='ga45-mock-not-real'||process.env.GA45_WEB_PORT!=='3114'||!dir||process.env[prefix+'_ENABLED']!=='1')throw Error('ISOLATION_REQUIRED');
const origin='https://galaxiora.com',target='http://127.0.0.1:3114',api='/api/v1/academy',q='?course='+course.slug,ids=course.lessonIds;
const bank=JSON.parse(readFileSync(join(dir,course.slug+'-exam-private.json'),'utf8'));
const guide=readFileSync(join(dir,'reference-guide.pdf'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const db=new PrismaClient(),users=[],contexts=[];let browser,step='startup',primaryError;
const pass=s=>console.log('PASS: '+s);
async function context(width,height){
 const c=await browser.newContext({viewport:{width,height},serviceWorkers:'block',acceptDownloads:true});
 // Keep loopback-only transport installed during shutdown.
 try{contexts.push(await installAcademyRoute(c,{origin,target}));}catch(e){await c.close();throw e;}
 return c;
}
async function user(role){const u=await db.user.create({data:{email:'ga62-'+randomUUID()+'@example.invalid',role}});users.push(u.id);return u;}
async function signIn(c,u){await c.clearCookies();await c.addCookies([{name:'jyotish_session',value:sessionToken(u.id),domain:'galaxiora.com',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);}
async function go(page,path){const r=await page.goto(origin+path,{waitUntil:'domcontentloaded',timeout:60000});assert.equal(r?.status(),200);}
async function status(page,path){return page.evaluate(async url=>(await fetch(url,{credentials:'same-origin',cache:'no-store'})).status,path);}
async function state(page,course=true){return page.evaluate(async url=>{const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw Error('STATE_UNAVAILABLE');return r.json();},api+'/state'+(course?q:''));}
const lessonPath=(i,locale='en')=>'/'+locale+'/academy?language=en&lesson='+ids[i]+'&course='+course.slug;
async function lesson(page,i,locale='en'){
 await go(page,lessonPath(i,locale));const frame=page.locator('iframe[title^="OpenMAIC"]');
 await expect(frame).toHaveCount(1,{timeout:45000});
 await expect(frame).toHaveAttribute('src',new RegExp('/private/lesson/'+ids[i]+'\\?course='+course.slug+'(?:#scene-\\d+)?$'));
 await expect(frame).toHaveAttribute('sandbox','allow-scripts');
 const native=frame.contentFrame();await expect(native.locator('#openmaic-player')).toBeVisible({timeout:60000});
 assert.equal(await frame.evaluate(e=>{try{return !!e.contentWindow.document.body;}catch{return false;}}),false);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 return native;
}
async function quiz(native,i){
 const html=readFileSync(join(dir,'lesson-0'+(i+1)+'.html'),'utf8');
 const manifest=JSON.parse(/<script type="application\/json" id="openmaic-classroom">([\s\S]*?)<\/script>/.exec(html)[1]);
 const scene=native.getByTestId('scene');
 await expect(scene).toHaveAttribute('data-scene-index','0');
 for(let n=0;n<10;n++)await native.getByTestId('next').click();
 const questions=native.getByTestId('quiz-question');await expect(questions).toHaveCount(10);
 for(let n=0;n<10;n++){
  const key=manifest.scenes[10].content.questions[n].answer[0];
  const radio=questions.nth(n).locator('input[type=radio]').filter({visible:true});
  const selected=await radio.evaluateAll((all,v)=>all.findIndex(x=>x.value===v),key);assert.ok(selected>=0);
  await radio.nth(selected).check();
 }
 await native.getByTestId('quiz-submit').click();await expect(native.getByTestId('quiz-score')).toContainText(/10\s*\/\s*10/);
}
try{
 browser=await chromium.launch({headless:true});
 const admin=await user('ADMIN'),member=await user('MEMBER'),other=await user('ADMIN');
 const c=await context(1440,900),page=await c.newPage();page.setDefaultTimeout(30000);
 step='guest_member';await go(page,'/en/academy'+q);
 await expect(page.getByRole('link',{name:'Sign in to the Academy',exact:true})).toBeVisible();await expect(page.locator('iframe')).toHaveCount(0);
 for(const path of ['/state','/private/guide','/private/lesson/'+ids[0],'/private/transcript/'+ids[0]])assert.equal(await status(page,api+path+q),401);
 await signIn(c,member);await page.reload();await expect(page.getByText('This course is not yet available.')).toBeVisible();
 for(const path of ['/state','/private/guide','/private/lesson/'+ids[0],'/private/transcript/'+ids[0]])assert.equal(await status(page,api+path+q),403);
 await go(page,'/en/academy');await expect(page.getByRole('link',{name:new RegExp('Level '+level+':')})).toHaveCount(0);pass('GUEST_MEMBER_PRIVATE_DENIAL');
 step='admin_catalog';await signIn(c,admin);await page.reload();await page.getByRole('link',{name:new RegExp('Level '+level+':')}).click();
 await expect(page.getByRole('heading',{level:1})).toContainText(course.title);await expect(page.getByText('5 English lessons · Exam and diploma',{exact:true})).toBeVisible();
 const old=await state(page,false);assert.equal(old.enrollment,null);
 const oldII=await page.evaluate(async url=>{const r=await fetch(url);if(!r.ok)throw Error('II state unavailable');return r.json();},api+'/state?course=beginner-ii');assert.equal(oldII.enrollment,null);
 const progress=page.getByRole('region',{name:'Course progress'});await expect(progress.getByRole('button')).toHaveCount(1);await progress.getByRole('button',{name:'Start learning',exact:true}).click();await expect(page).toHaveURL(origin+lessonPath(0));await expect(progress).toContainText('0 / 5');
 const downloadPromise=page.waitForEvent('download');await page.getByRole('link',{name:fifth?'Download Level V Reference Guide (EN + UK, PDF)':'Download Level '+level+' Reference Guide (EN, PDF)'}).click();const download=await downloadPromise;assert.equal(hash(readFileSync(await download.path())),hash(guide));await download.delete();
 pass('ADMIN_CATALOG_ENROLL_AND_PRIVATE_GUIDE');
 step='native_quizzes';for(let i=0;i<ids.length;i++){
  const native=await lesson(page,i);await expect(page.getByText('Read the full lesson transcript')).toBeVisible();
  if(i===0){
   await native.getByTestId('next').click();await expect.poll(async()=> (await state(page)).enrollment.learningState[ids[0]]?.scene).toBe(2);
   await page.reload();await expect(page.locator('iframe[title^="OpenMAIC"]')).toHaveAttribute('src',/#scene-2$/);
   await expect(native.getByTestId('scene')).toHaveAttribute('data-scene-index','1');
   await native.getByTestId('previous').click();
  }
  await quiz(native,i);
  await expect.poll(async()=> (await state(page)).enrollment.learningState[ids[i]]?.practice?.correct,{timeout:20000}).toBe(10);
  await expect(page.getByRole('region',{name:'Course progress'})).toContainText((i+1)+' / 5');
  if(i===0){
   const action=native.getByTestId('academy-return-to-course');await expect(action).toHaveAccessibleName('Return to course — next step →');
   await native.getByRole('button',{name:'Fullscreen',exact:true}).click();
   await expect.poll(()=>page.evaluate(()=>!!document.fullscreenElement)).toBe(true);
   await expect.poll(()=>action.evaluate(b=>!!document.fullscreenElement?.contains(b))).toBe(true);await action.click();
   await expect.poll(()=>page.evaluate(()=>!!document.fullscreenElement)).toBe(false);
   await expect(page.getByRole('region',{name:'Finish lesson'})).toBeFocused();
   await page.getByRole('button',{name:'Next unfinished lesson →'}).click();
   await expect(page).toHaveURL(origin+lessonPath(1));
  }
 }
 assert.deepEqual(await state(page,false),old);assert.deepEqual(await page.evaluate(async url=>(await fetch(url)).json(),api+'/state?course=beginner-ii'),oldII);pass('FIVE_REAL_QUIZZES_PROGRESS_RESUME_FULLSCREEN_LEVEL_I_ISOLATION');
 step='exam';const panel=page.locator('#academy-assessment');
 async function exam(n){
  await panel.getByRole('button',{name:'Start final exam'}).click();await expect(panel.locator('fieldset')).toHaveCount(25);await expect(panel.getByRole('radio')).toHaveCount(100);
  if(fifth){
   const drafts=panel.getByRole('textbox');await expect(drafts).toHaveCount(3);
   await drafts.first().fill('V_LOCAL_DRAFT_CHECK');
   await expect(drafts.first()).toHaveValue('V_LOCAL_DRAFT_CHECK');
  }
  if(fourth||fifth){
   const nav=panel.getByRole('navigation',{name:'Jump to a case'});
   await expect(nav.getByRole('link')).toHaveCount(5);
   await expect(panel.getByRole('button',{name:'Submit final assessment'})).toBeDisabled();
   await panel.getByRole('button',{name:'Go to first unanswered question'}).click();
   await expect(panel.getByRole('radio').first()).toBeFocused();
  }
  const groups=panel.locator('[data-exam-case]');await expect(groups).toHaveCount(5);await expect(panel.locator('details')).toHaveCount(0);for(let i=0;i<5;i++){const group=groups.nth(i),caseId=await group.getAttribute('data-exam-case'),entry=bank.cases.find(c=>c.id===caseId);assert.ok(entry);await expect(group.getByText(entry.context,{exact:true})).toBeVisible();await expect(group.locator('fieldset')).toHaveCount(5);}
   const ordering=await panel.locator('fieldset').evaluateAll(rows=>rows.map(r=>({id:r.getAttribute('data-case-id'),step:Number(r.getAttribute('data-case-step')),question:r.querySelector('input')?.name})));
  if(fifth)assert.deepEqual(ordering.filter((_,idx)=>idx%5===0).map(item=>item.id),bank.cases.map(c=>c.id));
  assert.equal(new Set(ordering.map(r=>r.id)).size,5);
  for(let i=0;i<25;i+=5){const group=ordering.slice(i,i+5),c=bank.cases.find(c=>c.id===group[0].id);assert.ok(c);assert.deepEqual(group.map(x=>x.step),[1,2,3,4,5]);assert.deepEqual(group.map(x=>x.question),c.questionIds);}

  for(const [width,height] of [[1440,900],[768,900],[390,844],[320,720]]){
   await page.setViewportSize({width,height});
   const dimensions=await panel.locator('fieldset label').evaluateAll(rows=>rows.map(row=>{const a=row.querySelector('input').getBoundingClientRect(),t=row.querySelector('span').getBoundingClientRect();return [a.width,a.height,t.width];}));
   assert.equal(dimensions.length,100);assert.ok(dimensions.every(([w,h,t])=>w>=18&&w<=22&&h>=18&&h<=22&&t>80));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  }
  await page.setViewportSize({width:1440,height:900});
  for(let i=0;i<bank.questions.length;i++){const item=bank.questions[i],o=i<n?item.answer:item.options.find(x=>x.id!==item.answer).id;
   const radio=panel.getByRole('radio').filter({visible:true});const index=await radio.evaluateAll((all,x)=>all.findIndex(v=>v.name===x.id&&v.value===x.option),{id:item.id,option:o});assert.ok(index>=0);await radio.nth(index).check();
  }
  if(fourth||fifth)await expect(panel.locator('nav a[data-complete=true]')).toHaveCount(5);
  const posted=fifth?page.waitForRequest(req=>req.url().includes('/exam/submit')&&req.method()==='POST'):null;
  await panel.getByRole('button',{name:'Submit final assessment'}).click();
  if(posted){
   const body=(await posted).postDataJSON();
   assert.deepEqual(Object.keys(body).sort(),['answers','attemptId']);
   assert.equal(JSON.stringify(body).includes('V_LOCAL_DRAFT_CHECK'),false);
  }
  await expect(panel.getByRole('status').filter({hasText:n+'/25 ('+(n*4)+'%)'})).toBeVisible();
 }
 await exam(19);await exam(20);pass('EXACT_BANK_19_FAIL_20_PASS_REAL_GLOBAL_CSS');
 step='certificate';await panel.getByLabel('Full name as it should appear on your '+kind).fill('Level '+level+' Browser Fixture');await panel.getByLabel('Email address',{exact:true}).fill(admin.email);await panel.getByRole('button',{name:'Send verification code'}).click();await expect(panel.getByLabel('Email verification code')).toBeVisible();
 const messages=()=>{try{return readFileSync(process.env.GA45_MAIL_CAPTURE,'utf8').trim().split('\n').map(x=>JSON.parse(x)).filter(x=>x.to[0]===admin.email);}catch{return [];}};
 await expect.poll(()=>!!messages().find(x=>x.code)).toBe(true);
 await panel.getByLabel('Email verification code').fill(messages().find(x=>x.code).code);await panel.getByRole('button',{name:'Verify email & issue '+kind}).click();await expect(panel.getByRole('link',{name:'Download '+kind+' (PDF)'})).toBeVisible();
 const cert=await db.academyCertificate.findFirst({where:{enrollment:{userId:admin.id,revision:course.revision}}});assert.ok(cert);assert.match(cert.id,new RegExp('^GA-JY-'+level+'-[0-9A-F]{32}$'));
 await expect.poll(()=>!!messages().find(x=>x.pdf)).toBe(true);assert.equal(hash(Buffer.from(messages().find(x=>x.pdf).pdf,'base64')),hash(Buffer.from(cert.pdf)));
 const certPromise=page.waitForEvent('download');await panel.getByRole('link',{name:'Download '+kind+' (PDF)'}).click();const certDownload=await certPromise;assert.equal(hash(readFileSync(await certDownload.path())),hash(Buffer.from(cert.pdf)));await certDownload.delete();
 if(fourth||fifth){
  step='account';await go(page,'/en/account');
  await expect(page.getByRole('link',{name:'Download diploma',exact:true})).toHaveAttribute('href',api+'/certificate/pdf'+q);
  await expect(page.getByRole('link',{name:'Exam and diploma',exact:true})).toHaveAttribute('href',lessonPath(4)+'#academy-assessment');
 }
 await c.clearCookies();await go(page,'/en/academy/verify?number='+cert.id);await expect(page.getByRole('heading',{name:'Valid '+kind})).toBeVisible();await expect(page.getByText(course.title+' · '+course.level)).toBeVisible();await expect(page.getByText('The holder’s name is private.')).toBeVisible();pass(fifth?'LEVEL_V_DIPLOMA_PUBLIC_VERIFICATION_AND_MOCK_MAIL':fourth?'LEVEL_IV_DIPLOMA_PUBLIC_VERIFICATION_AND_MOCK_MAIL':'LEVEL_III_DIPLOMA_PUBLIC_VERIFICATION_AND_MOCK_MAIL');
 step='mobile_isolation';const m=await context(390,844),phone=await m.newPage();await signIn(m,other);
 for(let i=0;i<ids.length;i++)await lesson(phone,i,'uk');
 assert.equal((await state(phone)).enrollment,null);assert.equal(await status(phone,api+'/certificate/pdf'+q),404);
 await db.user.update({where:{id:other.id},data:{role:'MEMBER'}});for(const path of ['/state','/private/guide','/private/lesson/'+ids[0],'/private/transcript/'+ids[0],'/certificate/pdf'])assert.equal(await status(phone,api+path+q),403);
 await phone.reload();await expect(phone.getByText('Курс поки закритий або недоступний.')).toBeVisible();await expect(phone.locator('iframe')).toHaveCount(0);pass('FIVE_MOBILE_PLAYERS_ACCOUNT_ISOLATION_DEMOTION');
 step='teardown';for(const lifecycle of contexts)lifecycle.assertHealthy();
}catch(e){primaryError=e;console.error('STOP: BROWSER_STEP='+step+'; '+String(e?.name||'Error'));}
try{await finalizeAcademyBrowser({contexts,browser,db,users,primaryError});}
catch(e){console.error('STOP: BROWSER_STEP=finalize; '+String(e?.name||'Error'));throw e;}
pass(fifth?'GA8_PRIVATE_BROWSER_ACCEPTANCE_COMPLETE':fourth?'GA7_PRIVATE_BROWSER_ACCEPTANCE_COMPLETE':'GA62_PRIVATE_BROWSER_ACCEPTANCE_COMPLETE');
