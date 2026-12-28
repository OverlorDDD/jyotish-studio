import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as a from '../apps/api/src/academy-certification-policy.ts';
const bankPath=process.env.ACADEMY_EXAM_BANK_PATH;
// Public CI uses synthetic questions. Actual bank is an optional private acceptance fixture.
const bytes=bankPath?readFileSync(bankPath):null;
const bank=bytes?a.readExamBank(bytes):{version:a.REVISION,questions:Array.from({length:25},(_,i)=>({id:'fixture-'+i,lesson:Math.floor(i/5)+1,scene:1,prompt:'Synthetic test question '+i,options:['A','B','C','D'].map(id=>({id,text:id})),answer:'B',explanation:'fixture'}))};
const answers=bank.questions.map(q=>({id:q.id,option:q.answer}));
const grade=n=>a.gradeExam(bank,answers.map((v,i)=>i<n?v:{id:v.id,option:bank.questions[i].options.find(o=>o.id!==v.option).id}));
const now=new Date('2026-12-06T12:00:00Z');const actor='student-a';const enrollment={userId:actor,revision:a.REVISION,completed:[...a.LESSON_IDS],passedAt:now};const proof={userId:actor,email:'student@example.com',verifiedAt:now,expiresAt:new Date(now.getTime()+60_000)};
const cert={id:a.newCertificateId(),displayName:'Student Example',publicName:false,issuedAt:now,revokedAt:null,revision:a.REVISION,deliveryEmail:proof.email,userId:actor};
test('private exam bank integrity, coverage, 25 questions',()=>{assert.equal(bank.questions.length,25);assert.throws(()=>a.readExamBank(Buffer.from('{}')),/BANK_INTEGRITY/);});
test('student exam never contains key or explanations',()=>{const p=a.publicExam(bank);assert.equal(p.questions.length,25);assert.deepEqual(Object.keys(p.questions[0]),['id','prompt','options']);assert.ok(p.questions.every(q=>!('answer'in q)&&!('explanation'in q)));});
test('19/25 fails and 20/25 passes exactly',()=>{assert.deepEqual(grade(19),{correct:19,total:25,percent:76,passed:false});assert.deepEqual(grade(20),{correct:20,total:25,percent:80,passed:true});assert.equal(grade(25).percent,100);assert.equal(grade(0).passed,false);});
test('reject missing duplicate invalid and forged answers',()=>{for(const x of [[],answers.slice(1),[...answers.slice(1),answers[1]],[{id:'fake',option:'A'},...answers.slice(1)],[{id:answers[0].id,option:'X'},...answers.slice(1)],{score:100}])assert.throws(()=>a.gradeExam(bank,x),/ANSWERS_INVALID/);});
test('all five distinct lesson identifiers required',()=>{assert.equal(a.completeCourse(a.LESSON_IDS),true);assert.equal(a.completeCourse(Array(5).fill(a.LESSON_IDS[0])),false);});
test('certificate requires owned completed passed revision',()=>{const call=(e=enrollment,who=actor)=>a.authorizeCertificate(e,who,'Student Example',proof.email,false,proof,now);assert.equal(call().displayName,'Student Example');for(const e of [{...enrollment,passedAt:null},{...enrollment,completed:[]},{...enrollment,revision:'other'}])assert.throws(()=>call(e),/NOT_ELIGIBLE/);assert.throws(()=>call(enrollment,'student-b'),/NOT_ELIGIBLE/);});
test('certificate email requires matching live proof and actor',()=>{for(const p of [{...proof,userId:'student-b'},{...proof,email:'else@example.com'},{...proof,expiresAt:now}])assert.throws(()=>a.authorizeCertificate(enrollment,actor,'Student Example',proof.email,false,p,now),/NOT_VERIFIED/);});
test('normalize international names, reject controls and markup',()=>{assert.equal(a.certificateName('  Марія  О’Браєн  '),'Марія О’Браєн');assert.equal(a.certificateName('José García'),'José García');for(const n of ['<script>','A\nB','123','A'.repeat(101)])assert.throws(()=>a.certificateName(n),/NAME_INVALID/);});
test('ID is random and format checked',()=>{const ids=Array.from({length:1000},()=>a.newCertificateId());assert.equal(new Set(ids).size,1000);assert.ok(ids.every(a.validCertificateId));assert.equal(a.validCertificateId('GA-JY-I-DEMO'),false);});
test('public lookup discloses only consented fields; revoked and absent distinct',()=>{let p=a.publicCertificate(cert);assert.equal(p.status,'valid');assert.equal('displayName'in p,false);assert.equal('deliveryEmail'in p,false);assert.equal('userId'in p,false);assert.equal(a.publicCertificate({...cert,publicName:true}).displayName,cert.displayName);assert.equal(a.publicCertificate({...cert,revokedAt:now}).status,'revoked');assert.equal(a.publicCertificate(null).status,'not_found');});
test('mail includes private attachment and verification link, return link instructions',()=>{const pdf=Buffer.from('%PDF-test fixture');const m=a.certificateMail(cert,proof.email,pdf);assert.equal(m.to[0],proof.email);assert.ok(m.text.includes(cert.id)&&m.text.includes(a.NEXT_LEVEL_NOTICE));assert.equal(m.attachments[0].content,pdf.toString('base64'));assert.throws(()=>a.certificateMail({...cert,revokedAt:now},proof.email,pdf),/MAIL_INVALID/);});

import {LEVEL_I,LEVEL_II,academyCourse,courseFromRequestUrl,permitsCourse} from '../apps/api/src/academy-courses.ts';
test('GA5.1 explicit course allowlist and ADMIN-only entitlement',()=>{
 assert.equal(courseFromRequestUrl('/api/v1/academy/state'),LEVEL_I);
 assert.equal(courseFromRequestUrl('/api/v1/academy/state?course=beginner-ii'),LEVEL_II);
 for(const input of ['','beginner-iii','../../beginner-i','BEGINNER-II'])assert.equal(academyCourse(input),null);
 assert.equal(courseFromRequestUrl('/state?course=beginner-i&course=beginner-ii'),null);
 for(const role of [undefined,'MEMBER','EXPERT','SUPPORT','admin'])assert.equal(permitsCourse(LEVEL_II,role),false);
 assert.equal(permitsCourse(LEVEL_II,'ADMIN'),true);
 assert.equal(permitsCourse(LEVEL_I,'MEMBER'),true);
 assert.equal(a.completeCourse(LEVEL_I.lessonIds,LEVEL_II),false);
 assert.equal(a.completeCourse(LEVEL_II.lessonIds,LEVEL_II),true);
 assert.equal(a.completeCourse(LEVEL_II.lessonIds),false);
});
test('GA5.1 question and option order stable per attempt and graded by IDs',()=>{
 const second={...bank,version:LEVEL_II.revision};
 const first=a.publicExam(second,'attempt-a'),same=a.publicExam(second,'attempt-a'),different=a.publicExam(second,'attempt-b');
 assert.deepEqual(first,same);assert.notDeepEqual(first,different);
 assert.equal(first.questions.length,25);
 assert.ok(first.questions.every(q=>!('answer'in q)&&!('explanation'in q)&&q.options.length===4));
 const keys=new Map(second.questions.map(q=>[q.id,q.answer]));
 const responses=first.questions.map(q=>({id:q.id,option:keys.get(q.id)}));
 assert.equal(a.gradeExam(second,responses).correct,25);
 assert.equal(a.gradeExam(second,responses.reverse()).correct,25);
});
test('GA5.1 course-specific certificate cannot use Level I progress or identity',()=>{
 const second={...enrollment,revision:LEVEL_II.revision,completed:[...LEVEL_II.lessonIds]};
 assert.throws(()=>a.authorizeCertificate(second,actor,'Student Example',proof.email,false,proof,now),/NOT_ELIGIBLE/);
 assert.equal(a.authorizeCertificate(second,actor,'Student Example',proof.email,false,proof,now,LEVEL_II).displayName,'Student Example');
 assert.throws(()=>a.authorizeCertificate({...second,completed:[...LEVEL_I.lessonIds]},actor,'Student Example',proof.email,false,proof,now,LEVEL_II),/NOT_ELIGIBLE/);
 const id=a.newCertificateId(LEVEL_II),c={...cert,id,revision:LEVEL_II.revision};
 assert.match(id,/^GA-JY-II-[0-9A-F]{32}$/);
 assert.equal(a.publicCertificate(c).course,LEVEL_II.title);
 assert.equal(a.publicCertificate(c).level,LEVEL_II.level);
 assert.equal(a.publicCertificate({...c,id:cert.id}).status,'not_found');
 assert.ok(a.certificateMail(c,proof.email,Buffer.from('%PDF-test')).subject.includes('Beginner II'));
});

import {LEVEL_III,LEVEL_IV,courseByRevision} from '../apps/api/src/academy-courses.ts';
const syntheticIII={version:LEVEL_III.revision,mode:'case-sequence-v1',cases:[],questions:[]};
for(let l=1;l<=5;l++){const cid='case-'+l,questionIds=[];for(let step=1;step<=5;step++){const id=cid+'-q'+step;questionIds.push(id);syntheticIII.questions.push({id,lesson:l,scene:step,caseId:cid,step,prompt:'Synthetic '+id,options:['A','B','C','D'].map(id=>({id,text:'Synthetic option '+id})),answer:'B',explanation:'Synthetic private key'});}syntheticIII.cases.push({id:cid,title:'Synthetic '+cid,context:'Synthetic context '+cid,questionIds});}
function checkCaseBank(bank,ordered=false){
 const permutations=new Set(),options=new Set(),answers=bank.questions.map(q=>({id:q.id,option:q.answer}));
 for(let i=0;i<128;i++){const seed='case-attempt-'+i,p=a.publicExam(bank,seed);assert.deepEqual(p,a.publicExam(bank,seed));assert.equal(p.questions.length,25);const caseIds=[];for(let j=0;j<25;j+=5){const group=p.questions.slice(j,j+5),c=bank.cases.find(c=>c.id===group[0].case.id);assert.ok(c);caseIds.push(c.id);assert.deepEqual(group.map(q=>q.id),c.questionIds);assert.deepEqual(group.map(q=>q.case.step),[1,2,3,4,5]);for(const q of group){assert.deepEqual(Object.keys(q).sort(),['case','id','options','prompt']);assert.deepEqual(Object.keys(q.case).sort(),['context','id','step','title']);assert.ok(q.options.every(o=>Object.keys(o).sort().join()==='id,text'));}}permutations.add(caseIds.join());options.add(p.questions.find(q=>q.id===bank.questions[0].id).options.map(o=>o.id).join());}
 assert.ok(options.size>1);
 if(ordered)assert.deepEqual([...permutations],[bank.cases.map(c=>c.id).join()]);
 else assert.ok(permutations.size>1);
 for(let n=0;n<=25;n++)assert.deepEqual(a.gradeExam(bank,answers.map((x,i)=>i<n?x:{id:x.id,option:bank.questions[i].options.find(o=>o.id!==x.option).id})),{correct:n,total:25,percent:n*4,passed:n>=20});
 for(let i=0;i<25;i++){const x=structuredClone(answers);x[i].option=bank.questions[i].options.find(o=>o.id!==x[i].option).id;assert.equal(a.gradeExam(bank,x).correct,24);}
 assert.throws(()=>a.gradeExam(bank,answers.map((x,i)=>i===0?{...x,score:100}:x)),/ANSWERS_INVALID/);
 assert.throws(()=>a.publicExam(bank),/ATTEMPT_INVALID/);
}
test('GA6.2 case order, private DTO and independent grading',()=>checkCaseBank(syntheticIII));
test('GA6.2 malformed case grouping rejected',()=>{for(const mutate of [b=>b.cases.pop(),b=>b.cases[0].questionIds.reverse(),b=>b.cases[0].questionIds[0]=b.cases[1].questionIds[0],b=>b.questions[0].step=5,b=>b.questions[0].answer='X',b=>b.questions[0].options[1].id=b.questions[0].options[0].id,b=>b.cases[0].context='']){const b=structuredClone(syntheticIII);mutate(b);assert.throws(()=>a.publicExam(b,'fixture'),/CASE_BANK_INVALID/);}});
test('GA6.2 registered III independent roles, progress and certificate prefix',()=>{assert.equal(academyCourse('practitioner-iii'),LEVEL_III);assert.equal(courseFromRequestUrl('/state?course=practitioner-iii&course=beginner-ii'),null);assert.equal(permitsCourse(LEVEL_III,'ADMIN'),true);for(const role of ['MEMBER','EXPERT',undefined])assert.equal(permitsCourse(LEVEL_III,role),false);assert.equal(a.completeCourse(LEVEL_II.lessonIds,LEVEL_III),false);const third={...enrollment,revision:LEVEL_III.revision,completed:[...LEVEL_III.lessonIds]};assert.equal(a.authorizeCertificate(third,actor,'Student Example',proof.email,false,proof,now,LEVEL_III).displayName,'Student Example');const c={...cert,id:a.newCertificateId(LEVEL_III),revision:LEVEL_III.revision};assert.match(c.id,/^GA-JY-III-[0-9A-F]{32}$/);assert.equal(a.publicCertificate(c).course,LEVEL_III.title);assert.equal(a.publicCertificate({...c,revision:LEVEL_II.revision}).status,'not_found');});
test('GA6.2 exact private case bank', {skip:!process.env.ACADEMY_LEVEL_III_DIR?'Private fixtures intentionally absent in public CI':false},()=>{const b=a.readExamBank(readFileSync(process.env.ACADEMY_LEVEL_III_DIR+'/practitioner-iii-exam-private.json'),LEVEL_III);checkCaseBank(b);});

test('GA7 independent IV registry, case policy and diploma privacy',()=>{
 const bank={...structuredClone(syntheticIII),version:LEVEL_IV.revision};
 checkCaseBank(bank);
 bank.cases[0].questionIds.reverse();
 assert.throws(()=>a.publicExam(bank,'fixture'),/CASE_BANK_INVALID/);
 assert.throws(()=>a.gradeExam(bank,[]),/CASE_BANK_INVALID/);
 assert.equal(academyCourse('timing-iv'),LEVEL_IV);
 assert.equal(courseByRevision(LEVEL_IV.revision),LEVEL_IV);
 assert.equal(courseFromRequestUrl('/state?course=timing-iv&course=beginner-i'),null);
 assert.equal(permitsCourse(LEVEL_IV,'ADMIN'),true);
 for(const role of ['MEMBER','EXPERT','SUPPORT',undefined])assert.equal(permitsCourse(LEVEL_IV,role),false);
 const fourth={...enrollment,revision:LEVEL_IV.revision,completed:[...LEVEL_IV.lessonIds]};
 const claim=e=>a.authorizeCertificate(e,actor,'Student Example',proof.email,false,proof,now,LEVEL_IV);
 assert.equal(claim(fourth).displayName,'Student Example');
 for(const old of [LEVEL_I,LEVEL_II,LEVEL_III]){
  assert.throws(()=>claim({...fourth,revision:old.revision}),/NOT_ELIGIBLE/);
  assert.throws(()=>claim({...fourth,completed:old.lessonIds}),/NOT_ELIGIBLE/);
 }
 assert.throws(()=>claim({...fourth,passedAt:null}),/NOT_ELIGIBLE/);
 const c={...cert,id:a.newCertificateId(LEVEL_IV),revision:LEVEL_IV.revision,publicName:false};
 assert.match(c.id,/^GA-JY-IV-[0-9A-F]{32}$/);
 assert.equal(a.publicCertificate(c).course,LEVEL_IV.title);
 assert.equal(a.publicCertificate(c).displayName,undefined);
 assert.equal(a.publicCertificate({...c,publicName:true}).displayName,c.displayName);
 assert.equal(a.publicCertificate({...c,revision:LEVEL_III.revision}).status,'not_found');
 assert.equal(a.publicCertificate({...c,revokedAt:now}).status,'revoked');
 assert.match(a.certificateMail(c,proof.email,Buffer.from('%PDF-fixture')).subject,/IV diploma/);
});
test('GA7 exact IV case bank', {skip:!process.env.ACADEMY_LEVEL_IV_DIR?'Private fixtures intentionally absent in public CI':false},()=>{
 const bytes=readFileSync(process.env.ACADEMY_LEVEL_IV_DIR+'/timing-iv-exam-private.json');
 checkCaseBank(a.readExamBank(bytes,LEVEL_IV));
 assert.throws(()=>a.readExamBank(bytes,LEVEL_III),/BANK_INTEGRITY/);
 assert.throws(()=>a.readExamBank(Buffer.concat([bytes,Buffer.from(' ')]),LEVEL_IV),/BANK_INTEGRITY/);
});

import {LEVEL_V} from '../apps/api/src/academy-courses.ts';
test('education edition respects legacy certificate PDFs and verifies V consent and completion',()=>{
 const legacy=Buffer.from('%PDF-1.4 archival asset');
 for(const course of [LEVEL_I,LEVEL_II,LEVEL_III]){
  const id=a.newCertificateId(course);
  assert.equal(a.documentKind(id,legacy),'certificate');
  assert.equal(a.documentKind(id,Buffer.from('%PDF-1.4 /Subject (Galaxiora-Academy-Diploma-v1)')),'diploma');
 }
 assert.equal(a.documentKind(a.newCertificateId(LEVEL_IV),legacy),'diploma');
 const fifth={...enrollment,revision:LEVEL_V.revision,completed:[...LEVEL_V.lessonIds]};
 const claim=e=>a.authorizeCertificate(e,actor,'Student Example',proof.email,false,proof,now,LEVEL_V);
 assert.equal(claim(fifth).displayName,'Student Example');
 for(const other of [{...fifth,passedAt:null},{...fifth,completed:fifth.completed.slice(1)},{...fifth,revision:LEVEL_IV.revision}])assert.throws(()=>claim(other),/NOT_ELIGIBLE/);
 const v={...cert,id:a.newCertificateId(LEVEL_V),revision:LEVEL_V.revision,publicName:false};
 assert.match(v.id,/^GA-JY-V-[A-F0-9]{32}$/);
 assert.equal(a.validCertificateId('GA-JY-VI-'+'F'.repeat(32)),false);
 assert.equal(a.publicCertificate(v).displayName,undefined);
 assert.equal(a.publicCertificate({...v,revision:LEVEL_IV.revision}).status,'not_found');
 for(const role of ['MEMBER','SUPPORT','EXPERT',undefined])assert.equal(permitsCourse(LEVEL_V,role),false);
});
test('V preserves all five stages, varies options, rejects swapped stages',()=>{
 const sample={...structuredClone(syntheticIII),version:LEVEL_V.revision};
 checkCaseBank(sample,true);sample.cases.reverse();assert.throws(()=>a.publicExam(sample,'fixture'),/CASE_BANK_INVALID/);
});
test('V actual private bank integrity and grading', {skip:!process.env.ACADEMY_LEVEL_V_DIR},()=>{
 const bytes=readFileSync(process.env.ACADEMY_LEVEL_V_DIR+'/integrated-v-exam-private.json');
 checkCaseBank(a.readExamBank(bytes,LEVEL_V),true);
 assert.throws(()=>a.readExamBank(bytes,LEVEL_IV),/BANK_INTEGRITY/);
 assert.throws(()=>a.readExamBank(Buffer.concat([bytes,Buffer.from(' ')]),LEVEL_V),/BANK_INTEGRITY/);
});
test('first two exams keep topic order and use per-attempt option order',()=>{
 const published=a.publicExam(bank,'draft-one').questions,again=a.publicExam(bank,'draft-two').questions;
 assert.deepEqual(published.map(x=>x.id),again.map(x=>x.id));
 assert.notDeepEqual(published,again);
 assert.deepEqual(published.map(q=>bank.questions.find(x=>x.id===q.id).lesson),Array.from({length:25},(_,i)=>1+Math.floor(i/5)));
});

test('student access explicitly enabled only for current account roles, preview by default',()=>{
 for(const course of [LEVEL_II,LEVEL_III,LEVEL_IV,LEVEL_V]){
  for(const role of ['MEMBER','EXPERT','SUPPORT']){
   assert.equal(permitsCourse(course,role,'students'),true);
   assert.equal(permitsCourse(course,role,'1'),false);
  }
  for(const role of [undefined,'','guest','member','ROOT'])assert.equal(permitsCourse(course,role,'students'),false);
 }
});
