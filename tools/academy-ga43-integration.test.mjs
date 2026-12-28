import {LEVEL_III,LEVEL_IV,LEVEL_V} from '../apps/api/src/academy-courses.ts';
import {loadPrivateExam,LEVEL_III_GUIDE_SHA256,LEVEL_IV_GUIDE_SHA256,LEVEL_V_GUIDE_SHA256} from '../apps/api/src/academy-level-ii-private.ts';
import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Module} from '@nestjs/common';
import {NestFactory} from '@nestjs/core';
import {PrismaService} from '../apps/api/src/prisma.ts';
import {AcademyController,ACADEMY_EXAM_SOURCE,loadAcademyExamBank} from '../apps/api/src/academy-controller.ts';
import {LEVEL_II} from '../apps/api/src/academy-courses.ts';
import {createHash} from 'node:crypto';
import {loadLevelIIExam,LEVEL_II_GUIDE_SHA256} from '../apps/api/src/academy-level-ii-private.ts';
import {REVISION,LESSON_IDS} from '../apps/api/src/academy-certification-policy.ts';
import {sessionToken} from '../apps/api/src/auth.ts';

const db=new URL(process.env.DATABASE_URL||'invalid:');
if(process.env.GALAXIORA_INTEGRATION_TEST!=='1'||!['postgres:','postgresql:'].includes(db.protocol)||!['localhost','127.0.0.1'].includes(db.hostname)||db.pathname!=='/galaxiora_a1_test')throw Error('Only disposable localhost galaxiora_a1_test is allowed');
if(!process.env.ACADEMY_PDF_PYTHON)throw Error('PDF renderer prerequisite required');
const source=process.env.ACADEMY_EXAM_BANK_PATH?await loadAcademyExamBank():{version:REVISION,questions:Array.from({length:25},(_,i)=>({id:'fixture-'+i,lesson:Math.floor(i/5)+1,scene:1,prompt:'Synthetic item '+i,options:['A','B','C','D'].map(id=>({id,text:id})),answer:'B',explanation:'test only'}))};
const env={NODE_ENV:'development',ACADEMY_PREVIEW_ENABLED:'1',ACADEMY_MAIL_ENABLED:'1',RESEND_API_KEY:'mock-only-not-a-real-key',RESEND_FROM_EMAIL:'Academy <academy@example.invalid>',AUTH_SECRET:'academy-disposable-test-signing-secret-2026'};
Object.assign(process.env,env);
const originalFetch=globalThis.fetch;
const sent=[];let failCertificate=true;
globalThis.fetch=async(input,init)=>{
 const url=String(input);
 if(url==='https://api.resend.com/emails'){
  const payload=JSON.parse(init.body);
  assert.equal(init.headers.Authorization,'Bearer '+env.RESEND_API_KEY);
  assert.ok(payload.to.every(x=>x.endsWith('@example.invalid')));
  sent.push({payload,key:init.headers['Idempotency-Key']});
  if(payload.attachments&&failCertificate)return new Response('{}',{status:503});
  return new Response(JSON.stringify({id:'mock-'+sent.length}),{status:200});
 }
 if(!/^http:\/\/127\.0\.0\.1:\d+\//.test(url))throw Error('Unexpected network request blocked');
 return originalFetch(input,init);
};
class TestModule{}
Module({controllers:[AcademyController],providers:[PrismaService,{provide:ACADEMY_EXAM_SOURCE,useValue:async()=>source}]})(TestModule);
test('GA4.3 real Nest HTTP + disposable PostgreSQL; simulated Resend', {timeout:120000},async t=>{
 let app,prisma;const ids=[];const nonce=randomUUID().slice(0,8);
 try{
  app=await NestFactory.create(TestModule,{logger:false});await app.listen(0,'127.0.0.1');prisma=app.get(PrismaService);
  const base='http://127.0.0.1:'+app.getHttpServer().address().port;
  async function user(label){const u=await prisma.user.create({data:{email:'ga43-'+label+'-'+nonce+'@example.invalid'},select:{id:true,email:true}});ids.push(u.id);return {...u,cookie:'jyotish_session='+sessionToken(u.id)};}
  const a=await user('a'),b=await user('b');
  async function req(path,u,data,origin=base){
   const headers={};if(u)headers.Cookie=u.cookie;
   if(data!==undefined){headers['Content-Type']='application/json';headers.Origin=origin;}
   const r=await fetch(base+'/api/v1/academy/'+path,{headers,method:data===undefined?'GET':'POST',body:data===undefined?undefined:JSON.stringify(data)});
   const raw=Buffer.from(await r.arrayBuffer());let result;try{result=JSON.parse(raw.toString());}catch{result=null;}
   return {status:r.status,data:result,raw,headers:r.headers};
  }
  const post=async(path,u,data={},status=201)=>{const r=await req(path,u,data);assert.equal(r.status,status,'Unexpected HTTP status at '+path);return r.data;};
  const get=async(path,u,status=200)=>{const r=await req(path,u);assert.equal(r.status,status,'Unexpected HTTP status at '+path);return r.data;};
  let attempt,certificate;
  const answers=n=>source.questions.map((q,i)=>({id:q.id,option:i<n?q.answer:q.options.find(o=>o.id!==q.answer).id}));
  await t.test('signed session, CSRF, production gate, enrollment and locked level',async()=>{
   await get('state',undefined,401);assert.equal((await req('enroll',a,{},'https://evil.example')).status,403);
   process.env.NODE_ENV='production';try{await get('state',a,404);}finally{process.env.NODE_ENV='development';}
   await post('enroll',a);await post('enroll',a);await post('enroll',b);
   assert.equal(await prisma.academyEnrollment.count({where:{userId:a.id}}),1);
   await post('progress/level-ii',a,{complete:true},400);
   await post('exam/start',a,{},409);await post('certificate/code',a,{email:a.email},403);
  });

  await t.test('GA5.1 real HTTP denies private preview to guests and members and missing assets to admins',async()=>{
   const q='?course=beginner-ii',paths=['state','private/lesson/planetary-dignity','private/transcript/planetary-dignity','private/guide','certificate/pdf'];
   const posts=['enroll','progress/planetary-dignity','exam/start','exam/submit','certificate/code','certificate/claim','certificate/send'];
   const flag=process.env.ACADEMY_LEVEL_II_ENABLED,dir=process.env.ACADEMY_LEVEL_II_DIR;
   try{
    delete process.env.ACADEMY_LEVEL_II_ENABLED;delete process.env.ACADEMY_LEVEL_II_DIR;
    for(const p of paths)await get(p+q,a,404);
    process.env.ACADEMY_LEVEL_II_ENABLED='1';
    for(const p of paths){await get(p+q,undefined,401);await get(p+q,a,403);}
    for(const p of posts)await post(p+q,a,{},403);
    await prisma.user.update({where:{id:b.id},data:{role:'ADMIN'}});
    for(const p of paths)await get(p+q,b,503);
    await post('enroll'+q,b,{},503);
    await get('state?course=beginner-iii',b,404);
    await get('state?course=beginner-i&course=beginner-ii',b,404);
    await prisma.user.update({where:{id:b.id},data:{role:'MEMBER'}});
    await get('state'+q,b,403);
    assert.equal(await prisma.academyEnrollment.count({where:{userId:{in:[a.id,b.id]}}}),2);
    assert.equal((await get('state',a)).enrollment.completed.length,0);
   }finally{
    if(flag===undefined)delete process.env.ACADEMY_LEVEL_II_ENABLED;else process.env.ACADEMY_LEVEL_II_ENABLED=flag;
    if(dir===undefined)delete process.env.ACADEMY_LEVEL_II_DIR;else process.env.ACADEMY_LEVEL_II_DIR=dir;
    await prisma.user.update({where:{id:b.id},data:{role:'MEMBER'}});
   }
  });
  await t.test('persist scene and practice score across state fetch, legacy completion, owner isolation and input rejection',async()=>{
   const id=LESSON_IDS[0];const route='progress/'+id;
   await post(route,a,{complete:false,scene:6});let state=await get('state',a);assert.equal(state.enrollment.learningState[id].scene,6);assert.equal(state.enrollment.completed.length,0);
   await post(route,a,{complete:false,scene:11,practice:{correct:6,total:8}});state=await get('state',a);assert.equal(state.enrollment.learningState[id].practice.correct,6);assert.equal(state.enrollment.completed.length,0);
   for(const input of [{complete:false,scene:12},{complete:false,scene:10,practice:{correct:8,total:8}},{complete:false,scene:11,practice:{correct:8,total:9}},{complete:false,scene:11,practice:{correct:9,total:8}},{complete:false,passedAt:'forged'}])await post(route,a,input,400);
   await post(route,a,{complete:false,scene:11,practice:{correct:7,total:8}});await post(route,a,{complete:false,scene:11,practice:{correct:1,total:8}});
   await post(route,a,{complete:false,scene:3});state=await get('state',a);assert.deepEqual(state.enrollment.learningState[id],{scene:3,practice:{correct:7,total:8}});assert.deepEqual(state.enrollment.completed,[id]);assert.equal(state.enrollment.passedAt,null);
   const other=await get('state',b);assert.deepEqual(other.enrollment.learningState,{});assert.equal(other.enrollment.completed.length,0);
   await post('exam/start',a,{},409);
  });
  await t.test('all five progress records, concurrent completion, ownership and resume',async()=>{
   await Promise.all(LESSON_IDS.slice(0,2).map(id=>post('progress/'+id,a,{complete:true})));
   for(const id of LESSON_IDS.slice(2))await post('progress/'+id,a,{complete:true});
   const state=await get('state',a);assert.equal(state.enrollment.completed.length,5);assert.equal(state.enrollment.lastLesson,LESSON_IDS[4]);
   assert.equal((await get('state',b)).enrollment.completed.length,0);
   for(const id of LESSON_IDS)await post('progress/'+id,b,{complete:true});
  });
  await t.test('25 questions, no answer key, forged score and cross-account denial',async()=>{
   attempt=await post('exam/start',a);assert.equal(attempt.questions.length,25);
   assert.ok(attempt.questions.every(q=>!('answer'in q)&&!('explanation'in q)));
   assert.equal((await post('exam/start',a)).attemptId,attempt.attemptId);
   await post('exam/submit',a,{attemptId:attempt.attemptId,score:100},400);
   await post('exam/submit',b,{attemptId:attempt.attemptId,answers:answers(25)},404);
  });
  await t.test('19/25 fails; retry does not overwrite grade; 20/25 passes',async()=>{
   const first=await post('exam/submit',a,{attemptId:attempt.attemptId,answers:answers(19)});
   assert.deepEqual(first,{correct:19,total:25,percent:76,passed:false});
   assert.deepEqual(await post('exam/submit',a,{attemptId:attempt.attemptId,answers:answers(25)}),first);
   await post('certificate/code',a,{email:a.email},403);
   const next=await post('exam/start',a);
   assert.deepEqual(await post('exam/submit',a,{attemptId:next.attemptId,answers:answers(20)}),{correct:20,total:25,percent:80,passed:true});
   assert.ok((await get('state',a)).enrollment.passedAt);
  });
  await t.test('email proof: wrong code, wrong recipient, foreign owner and expiry',async()=>{
   const challenge=await post('certificate/code',a,{email:a.email});
   const code=sent.at(-1).payload.text.match(/\b\d{6}\b/)[0];
   const fields={displayName:'Alex Test',email:a.email,publicName:false,challengeId:challenge.challengeId,code};
   await post('certificate/claim',a,{...fields,code:code==='000000'?'111111':'000000'},400);
   await post('certificate/claim',a,{...fields,email:b.email},400);
   await post('certificate/claim',b,fields,403);
   await prisma.academyEmailChallenge.update({where:{id:challenge.challengeId},data:{expiresAt:new Date(0),createdAt:new Date(Date.now()-61000)}});
   await post('certificate/claim',a,fields,400);
  });
  await t.test('concurrent certificate claims; PDF persists even if mail fails',async()=>{
   const challenge=await post('certificate/code',a,{email:a.email});
   const code=sent.at(-1).payload.text.match(/\b\d{6}\b/)[0];
   const fields={displayName:'Alex Test',email:a.email,publicName:false,challengeId:challenge.challengeId,code};
   const results=await Promise.all([post('certificate/claim',a,fields),post('certificate/claim',a,fields)]);
   assert.equal(results[0].id,results[1].id);certificate=await prisma.academyCertificate.findUnique({where:{id:results[0].id}});
   assert.equal(await prisma.academyCertificate.count({where:{enrollmentId:certificate.enrollmentId}}),1);
   assert.equal(certificate.deliveryState,'failed');assert.equal(certificate.deliveryAttempts,1);
   assert.equal(sent.filter(x=>x.payload.attachments).length,1);
   const r=await req('certificate/pdf',a);assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'application/pdf');assert.equal(r.raw.subarray(0,5).toString(),'%PDF-');assert.deepEqual(r.raw,Buffer.from(certificate.pdf));
   const info=(await get('state',a)).enrollment.certificate;assert.equal(info.kind,'diploma');assert.equal(info.pdf,undefined);
   await get('certificate/pdf',b,404);await get('certificate/pdf',undefined,401);
  });
  await t.test('idempotent email retry, attachment byte identity, public verification and revocation',async()=>{
   const first=sent.find(x=>x.payload.attachments);assert.equal(first.payload.to[0],a.email);assert.deepEqual(Buffer.from(first.payload.attachments[0].content,'base64'),Buffer.from(certificate.pdf));
   await post('certificate/send',a,{},429);failCertificate=false;
   await prisma.academyCertificate.update({where:{id:certificate.id},data:{lastSendAt:new Date(Date.now()-61000)}});
   assert.equal((await post('certificate/send',a)).deliveryState,'accepted');
   assert.equal((await post('certificate/send',a)).deliveryState,'accepted');
   const mails=sent.filter(x=>x.payload.attachments);assert.equal(mails.length,2);assert.equal(mails[0].key,mails[1].key);assert.deepEqual(mails[0].payload,mails[1].payload);
   const verify='verify?number='+certificate.id;const pub=await get(verify);assert.equal(pub.status,'valid');assert.equal(pub.kind,'diploma');assert.equal(pub.pdf,undefined);assert.equal(pub.displayName,undefined);assert.equal(pub.deliveryEmail,undefined);assert.equal(pub.userId,undefined);
   await prisma.academyCertificate.update({where:{id:certificate.id},data:{publicName:true}});assert.equal((await get(verify)).displayName,'Alex Test');
   assert.equal((await get('verify?number=GA-JY-I-'+'0'.repeat(32))).status,'not_found');
   await post('admin/revoke',a,{number:certificate.id},403);await post('admin/cleanup-challenges',a,{},403);await prisma.user.update({where:{id:b.id},data:{role:'ADMIN'}});await post('admin/revoke',b,{number:certificate.id});await post('admin/revoke',b,{number:certificate.id});assert.equal((await get(verify)).status,'revoked');await get('certificate/pdf',a,404);
   assert.equal((await prisma.user.findUnique({where:{id:a.id}})).role,'MEMBER');const result=await post('admin/cleanup-challenges',b);assert.equal(typeof result.deleted,'number');
  });

  await t.test('GA5.1 positive private-asset HTTP, two courses/accounts, exact exam and certificate', {skip:!process.env.ACADEMY_LEVEL_II_DIR?'Private asset directory not installed in public CI':false},async()=>{
   const q='?course=beginner-ii',oldFlag=process.env.ACADEMY_LEVEL_II_ENABLED;
   const oldA=await get('state',a),oldB=await get('state',b);
   try{
    process.env.ACADEMY_LEVEL_II_ENABLED='1';
    await prisma.user.update({where:{id:b.id},data:{role:'ADMIN'}});
    await get('state'+q,a,403);await get('private/lesson/'+LEVEL_II.lessonIds[0]+q,a,403);
    await prisma.user.update({where:{id:a.id},data:{role:'ADMIN'}});
    await get('private/guide'+q,undefined,401);await get('private/guide',a,404);
    const guide=await req('private/guide'+q,a);assert.equal(guide.status,200);assert.equal(guide.headers.get('content-type'),'application/pdf');assert.match(guide.headers.get('content-disposition'),/attachment/);assert.match(guide.headers.get('cache-control'),/private, no-store/);assert.match(guide.headers.get('x-robots-tag'),/noindex/);assert.equal(createHash('sha256').update(guide.raw).digest('hex'),LEVEL_II_GUIDE_SHA256);
    await post('enroll'+q,a);await post('enroll'+q,b);
    assert.equal((await get('state'+q,a)).enrollment.completed.length,0);
    for(const id of LEVEL_II.lessonIds){
     const m=await req('private/lesson/'+id+q,a);assert.equal(m.status,200);
     assert.match(m.headers.get('content-type'),/text\/html; charset=utf-8/i);
     assert.match(m.headers.get('cache-control'),/private, no-store/i);
     assert.equal(m.headers.get('x-frame-options'),'SAMEORIGIN');assert.match(m.headers.get('content-security-policy'),/sandbox allow-scripts;/);
     assert.doesNotMatch(m.headers.get('content-security-policy'),/allow-same-origin/);
     assert.ok(m.raw.includes(Buffer.from('galaxiora:academy-progress:v1')));
     const transcript=await get('private/transcript/'+id+q,a);assert.equal(transcript.length,10);
     await post('progress/'+id+q,a,{complete:false,scene:11,practice:{correct:8,total:10}});
    }
    await get('private/lesson/beginner-ii-exam-private.json'+q,a,404);
    await post('progress/'+LESSON_IDS[0]+q,a,{complete:true},400);
    assert.equal((await get('state'+q,a)).enrollment.completed.length,5);
    assert.equal((await get('state'+q,b)).enrollment.completed.length,0);
    await post('exam/start'+q,b,{},409);
    const realBank=await loadLevelIIExam();
    const answersII=n=>realBank.questions.map((item,i)=>({id:item.id,option:i<n?item.answer:item.options.find(o=>o.id!==item.answer).id}));
    const exam=await post('exam/start'+q,a);assert.equal(exam.questions.length,25);assert.ok(exam.questions.every(x=>!('answer'in x)&&!('explanation'in x)));
    assert.deepEqual(await post('exam/start'+q,a),exam);
    const fail=await post('exam/submit'+q,a,{attemptId:exam.attemptId,answers:answersII(19)});assert.equal(fail.passed,false);assert.equal(fail.correct,19);
    const next=await post('exam/start'+q,a);assert.notEqual(next.attemptId,exam.attemptId);
    const pass=await post('exam/submit'+q,a,{attemptId:next.attemptId,answers:answersII(20)});assert.equal(pass.passed,true);assert.equal(pass.correct,20);
    const challenge=await post('certificate/code'+q,a,{email:a.email});
    const code=sent.at(-1).payload.text.match(/\b\d{6}\b/)[0];
    const c=await post('certificate/claim'+q,a,{displayName:'Level Two Fixture',email:a.email,publicName:false,challengeId:challenge.challengeId,code});
    assert.match(c.id,/^GA-JY-II-[0-9A-F]{32}$/);
    const pdf=await req('certificate/pdf'+q,a);assert.equal(pdf.status,200);assert.equal(pdf.raw.subarray(0,5).toString(),'%PDF-');
    const mail=sent.find(x=>x.payload.attachments?.[0]?.filename.includes(c.id));assert.ok(mail);assert.deepEqual(Buffer.from(mail.payload.attachments[0].content,'base64'),pdf.raw);
    const verified=await get('verify?number='+c.id);assert.equal(verified.course,LEVEL_II.title);assert.equal(verified.level,LEVEL_II.level);assert.equal(verified.displayName,undefined);assert.equal(verified.kind,'diploma');assert.equal(verified.pdf,undefined);
    await get('certificate/pdf'+q,b,404);
    assert.deepEqual(await get('state',a),oldA);assert.deepEqual(await get('state',b),oldB);
    await prisma.user.update({where:{id:a.id},data:{role:'MEMBER'}});
    await get('state'+q,a,403);await get('private/lesson/'+LEVEL_II.lessonIds[0]+q,a,403);await get('certificate/pdf'+q,a,403);await get('private/guide'+q,a,403);
   }finally{
    if(oldFlag===undefined)delete process.env.ACADEMY_LEVEL_II_ENABLED;else process.env.ACADEMY_LEVEL_II_ENABLED=oldFlag;
    await prisma.user.update({where:{id:a.id},data:{role:'MEMBER'}});
   }
  });
  const accounts=[a,b];
  for(const [course,level,guideHash,title] of [
   [LEVEL_III,'III',LEVEL_III_GUIDE_SHA256,'GA6.2 positive private-asset HTTP, three courses/accounts, ordered case exam and certificate'],
   [LEVEL_IV,'IV',LEVEL_IV_GUIDE_SHA256,'GA7 positive private-asset HTTP, four courses, ordered case exam and diploma'],
   [LEVEL_V,'V',LEVEL_V_GUIDE_SHA256,'V consultation, access, grading, mail, diploma and public verification']
  ]){
   const flag='ACADEMY_LEVEL_'+level+'_ENABLED',dir='ACADEMY_LEVEL_'+level+'_DIR';
   await t.test(title,{skip:!process.env[dir]||!process.env.ACADEMY_LEVEL_II_DIR||!process.env.ACADEMY_LEVEL_III_DIR?'Private fixture directories not installed in public CI':false},async()=>{
   // Use the second enrolled account for IV. A single synthetic user would
   // otherwise exhaust the real per-user hourly write limit across four courses.
   const [a,b]=course===LEVEL_V?[await user('v-owner'),await user('v-peer')]:course===LEVEL_IV?[accounts[1],await user('fourth-peer')]:accounts;
   if(course===LEVEL_IV)await prisma.user.update({where:{id:a.id},data:{role:'MEMBER'}});
   const q='?course='+course.slug,oldFlag=process.env[flag];
   const oldA=await get('state',a),oldB=await get('state',b);
   try{
    process.env[flag]='1';
    await prisma.user.update({where:{id:b.id},data:{role:'ADMIN'}});
    await get('state'+q,a,403);await get('private/lesson/'+course.lessonIds[0]+q,a,403);
    await prisma.user.update({where:{id:a.id},data:{role:'ADMIN'}});
    const oldIII=course===LEVEL_IV?await get('state?course=practitioner-iii',a):null;
    delete process.env[flag];await get('state'+q,a,404);process.env[flag]='1';
    const oldIIA=await get('state?course=beginner-ii',a),oldIIB=await get('state?course=beginner-ii',b);
    await get('private/guide'+q,undefined,401);await get('private/guide',a,404);
    const guide=await req('private/guide'+q,a);assert.equal(guide.status,200);assert.equal(guide.headers.get('content-type'),'application/pdf');assert.match(guide.headers.get('content-disposition'),/attachment/);assert.match(guide.headers.get('cache-control'),/private, no-store/);assert.match(guide.headers.get('x-robots-tag'),/noindex/);assert.equal(createHash('sha256').update(guide.raw).digest('hex'),guideHash);
    await post('enroll'+q,a);await post('enroll'+q,b);
    assert.equal((await get('state'+q,a)).enrollment.completed.length,0);
    for(const id of course.lessonIds){
     const m=await req('private/lesson/'+id+q,a);assert.equal(m.status,200);
     assert.match(m.headers.get('content-type'),/text\/html; charset=utf-8/i);
     assert.match(m.headers.get('cache-control'),/private, no-store/i);
     assert.equal(m.headers.get('x-frame-options'),'SAMEORIGIN');assert.match(m.headers.get('content-security-policy'),/sandbox allow-scripts;/);
     assert.doesNotMatch(m.headers.get('content-security-policy'),/allow-same-origin/);
     assert.ok(m.raw.includes(Buffer.from('galaxiora:academy-progress:v1')));
     const transcript=await get('private/transcript/'+id+q,a);assert.equal(transcript.length,10);
     await post('progress/'+id+q,a,{complete:false,scene:11,practice:{correct:8,total:10}});
    }
    await get('private/lesson/'+course.slug+'-exam-private.json'+q,a,404);
    await post('progress/'+LESSON_IDS[0]+q,a,{complete:true},400);
    assert.equal((await get('state'+q,a)).enrollment.completed.length,5);
    assert.equal((await get('state'+q,b)).enrollment.completed.length,0);
    await post('exam/start'+q,b,{},409);
    const realBank=await loadPrivateExam(course);
    const caseAnswers=n=>realBank.questions.map((item,i)=>({id:item.id,option:i<n?item.answer:item.options.find(o=>o.id!==item.answer).id}));
    const exam=await post('exam/start'+q,a);assert.equal(exam.questions.length,25);assert.ok(exam.questions.every(x=>!('answer'in x)&&!('explanation'in x)));
    assert.deepEqual(await post('exam/start'+q,a),exam);
    for(let i=0;i<25;i+=5){const group=exam.questions.slice(i,i+5),c=realBank.cases.find(x=>x.id===group[0].case.id);assert.ok(c);assert.deepEqual(group.map(x=>x.id),c.questionIds);assert.deepEqual(group.map(x=>x.case.step),[1,2,3,4,5]);}
    await post('exam/submit?course=beginner-ii',a,{attemptId:exam.attemptId,answers:caseAnswers(25)},400);
    const fail=await post('exam/submit'+q,a,{attemptId:exam.attemptId,answers:caseAnswers(19)});assert.equal(fail.passed,false);assert.equal(fail.correct,19);
    await post('certificate/code'+q,a,{email:a.email},403);
    const next=await post('exam/start'+q,a);assert.notEqual(next.attemptId,exam.attemptId);
    const pass=await post('exam/submit'+q,a,{attemptId:next.attemptId,answers:caseAnswers(20)});assert.equal(pass.passed,true);assert.equal(pass.correct,20);
    const challenge=await post('certificate/code'+q,a,{email:a.email});
    const code=sent.at(-1).payload.text.match(/\b\d{6}\b/)[0];
    const c=await post('certificate/claim'+q,a,{displayName:'Level '+level+' Fixture',email:a.email,publicName:false,challengeId:challenge.challengeId,code});
    assert.match(c.id,new RegExp('^GA-JY-'+level+'-[0-9A-F]{32}$'));
    const pdf=await req('certificate/pdf'+q,a);assert.equal(pdf.status,200);assert.equal(pdf.raw.subarray(0,5).toString(),'%PDF-');
    const mail=sent.find(x=>x.payload.attachments?.[0]?.filename.includes(c.id));assert.ok(mail);assert.deepEqual(Buffer.from(mail.payload.attachments[0].content,'base64'),pdf.raw);
    const verified=await get('verify?number='+c.id);assert.equal(verified.course,course.title);assert.equal(verified.level,course.level);assert.equal(verified.displayName,undefined);assert.equal(verified.kind,'diploma');assert.equal(verified.pdf,undefined);
    if(course===LEVEL_V){
     assert.match(mail.payload.subject,/V diploma/);
     assert.deepEqual(exam.questions.map(row=>row.id),realBank.cases.flatMap(row=>row.questionIds));
    }
    if(course===LEVEL_IV){
     assert.deepEqual(await get('state?course=practitioner-iii',a),oldIII);
     assert.match(mail.payload.subject,/IV diploma/);
     assert.ok(mail.payload.text.includes('verify?number='+c.id));
    }
    await get('certificate/pdf'+q,b,404);
    assert.deepEqual(await get('state',a),oldA);assert.deepEqual(await get('state',b),oldB);assert.deepEqual(await get('state?course=beginner-ii',a),oldIIA);assert.deepEqual(await get('state?course=beginner-ii',b),oldIIB);
    await prisma.user.update({where:{id:a.id},data:{role:'MEMBER'}});
    await get('state'+q,a,403);await get('private/lesson/'+course.lessonIds[0]+q,a,403);await get('certificate/pdf'+q,a,403);await get('private/guide'+q,a,403);
   }finally{
    if(oldFlag===undefined)delete process.env[flag];else process.env[flag]=oldFlag;
    await prisma.user.update({where:{id:a.id},data:{role:'MEMBER'}});
   }
  });
  }
  await t.test('V is gated and does not issue a diploma for lesson completion alone', {skip:!process.env.ACADEMY_LEVEL_V_DIR},async()=>{
   const actor=await user('level-five'),q='?course='+LEVEL_V.slug,prior=process.env.ACADEMY_LEVEL_V_ENABLED;
   try{
    delete process.env.ACADEMY_LEVEL_V_ENABLED;await get('state'+q,actor,404);
    process.env.ACADEMY_LEVEL_V_ENABLED='1';await get('state'+q,actor,403);
    await prisma.user.update({where:{id:actor.id},data:{role:'ADMIN'}});
    await post('enroll'+q,actor);
    assert.equal((await req('private/guide'+q,actor)).status,200);
    for(const id of LEVEL_V.lessonIds){
     const result=await req('private/lesson/'+id+q,actor);
     assert.equal(result.status,200);assert.ok(result.raw.includes(Buffer.from('galaxiora:academy-progress:v1')));
     assert.equal((await get('private/transcript/'+id+q,actor)).length,10);
     await post('progress/'+id+q,actor,{complete:false,scene:11,practice:{correct:8,total:10}});
    }
    const progress=(await get('state'+q,actor)).enrollment;
    assert.equal(progress.completed.length,5);assert.equal(progress.certificate,null);assert.equal(progress.passedAt,null);
    assert.equal((await get('state',actor)).enrollment,null);
    await post('certificate/code'+q,actor,{email:actor.email},403);
    assert.equal((await post('exam/start'+q,actor)).questions.length,25);
    await get('certificate/pdf'+q,actor,404);
    await prisma.user.update({where:{id:actor.id},data:{role:'MEMBER'}});await get('state'+q,actor,403);
   }finally{if(prior===undefined)delete process.env.ACADEMY_LEVEL_V_ENABLED;else process.env.ACADEMY_LEVEL_V_ENABLED=prior;}
  });
  await t.test('existing revision, quiz high score, last scene, exam history and original credential survive refresh',async()=>{
   const legacy=await user('legacy'),other=await user('other');
   const revision='jyotish-beginner-i-en-v1',lesson='your-first-birth-chart';
   const progress={scene:7,practice:{correct:8,total:8}};
   const old=await prisma.academyEnrollment.create({data:{userId:legacy.id,revision,completed:[lesson],lastLesson:lesson,learningState:{[lesson]:progress}}});
   await post('enroll',legacy);
   const snapshot=(await get('state',legacy)).enrollment;
   assert.deepEqual(snapshot.completed,[lesson]);assert.equal(snapshot.lastLesson,lesson);assert.deepEqual(snapshot.learningState[lesson],progress);
   await post('progress/'+lesson,legacy,{complete:false,scene:11,practice:{correct:3,total:8}});
   assert.deepEqual((await get('state',legacy)).enrollment.learningState[lesson].practice,progress.practice);
   const passedAt=new Date('2026-12-01T11:00:00Z');
   await prisma.academyEnrollment.update({where:{id:old.id},data:{passedAt,completed:[...LESSON_IDS]}});
   const attempt=await prisma.academyExamAttempt.create({data:{enrollmentId:old.id,correct:22,createdAt:passedAt,submittedAt:passedAt}});
   const bytes=Buffer.from('%PDF-1.4 legacy fixture'),id='GA-JY-I-'+randomUUID().replaceAll('-','').toUpperCase();
   await prisma.academyCertificate.create({data:{id,enrollmentId:old.id,displayName:'Old Student',deliveryEmail:legacy.email,pdf:bytes,issuedAt:passedAt}});
   await post('enroll',legacy);await post('exam/start',legacy,{},409);
   const after=(await get('state',legacy)).enrollment;
   assert.equal(after.passedAt,passedAt.toISOString());assert.equal(after.certificate.kind,'certificate');assert.equal(after.certificate.id,id);
   assert.deepEqual((await req('certificate/pdf',legacy)).raw,bytes);await get('certificate/pdf',other,404);
   assert.equal((await get('verify?number='+id)).displayName,undefined);
   assert.deepEqual(await prisma.academyExamAttempt.findUnique({where:{id:attempt.id}}),attempt);
  });
  await t.test('published courses retain authentication, progress ownership, staff boundaries and individual course gates',{skip:!process.env.ACADEMY_LEVEL_V_DIR},async()=>{
   const student=await user('student'),other=await user('peer');
   const before=process.env.ACADEMY_STUDENT_ACCESS;
   try{
    process.env.ACADEMY_STUDENT_ACCESS='students';
    for(const course of [LEVEL_II,LEVEL_III,LEVEL_IV,LEVEL_V]){
     const q='?course='+course.slug,id=course.lessonIds[0];
     await get('state'+q,undefined,401);await get('private/guide'+q,undefined,401);
     await get('private/lesson/'+id+q,undefined,401);await post('enroll'+q,student);
     await post('progress/'+id+q,student,{scene:4,complete:false});
     assert.equal((await get('state'+q,student)).enrollment.learningState[id].scene,4);
     assert.equal((await get('state'+q,other)).enrollment,null);
     assert.equal((await req('private/lesson/'+id+q,student)).status,200);
     await post('exam/start'+q,student,{},409);await get('certificate/pdf'+q,other,404);
     await post('admin/revoke'+q,student,{},403);
    }
    delete process.env.ACADEMY_STUDENT_ACCESS;await get('state?course=integrated-v',student,403);
    process.env.ACADEMY_STUDENT_ACCESS='students';assert.equal((await get('state?course=integrated-v',student)).enrollment.lastLesson,LEVEL_V.lessonIds[0]);
   }finally{if(before===undefined)delete process.env.ACADEMY_STUDENT_ACCESS;else process.env.ACADEMY_STUDENT_ACCESS=before;}
  });
  await t.test('account deletion cascades only its Academy records',async()=>{
   await prisma.user.delete({where:{id:a.id}});assert.equal(await prisma.academyCertificate.count({where:{id:certificate.id}}),0);assert.equal((await get('state',b)).enrollment.completed.length,5);
  });
 }finally{
  if(prisma&&ids.length)await prisma.user.deleteMany({where:{id:{in:ids}}});
  if(app)await app.close();globalThis.fetch=originalFetch;
 }
});
