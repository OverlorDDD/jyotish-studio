// Read only. Run with cwd set to the staged role-specific tree, without DB or mail credentials.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';

const load=(file,base='.')=>import(pathToFileURL(resolve(base,file)).href);
const policy='apps/api/src/academy-';
const [mode,previous]=process.argv.slice(2);
const roles=['I','II','III','IV','V'];
async function web(){
 const {ACADEMY_LESSONS_EN,readAcademyPreview,readAcademyNotes}=await load('apps/web/lib/academy-preview.ts');
 assert.equal(ACADEMY_LESSONS_EN.length,5);
 for(const entry of ACADEMY_LESSONS_EN){
  const item=await readAcademyPreview(entry.id);
  assert.equal(item.voiced,item.speechCount);
  assert.equal(item.transcript.length,10);
 }
 assert.equal((await readAcademyNotes()).subarray(0,5).toString(),'%PDF-');
}
async function api(){
 const registry=await load(policy+'courses.ts');
 const old=previous?await load(policy+'courses.ts',previous):null;
 const {readExamBank,publicExam,gradeExam}=await load(policy+'certification-policy.ts');
 const {requirePrivateAssets,loadPrivateExam}=await load(policy+'level-ii-private.ts');
 for(const level of roles){
  const course=registry['LEVEL_'+level];
  if(old && level!=='V'){
   const prior=old['LEVEL_'+level];
   for(const field of ['revision','slug','lessonIds','practiceTotals','certificatePrefix'])assert.deepEqual(course[field],prior[field]);
  }
  if(level!=='I'){
   assert.equal(registry.permitsCourse(course,undefined,process.env.ACADEMY_STUDENT_ACCESS),false);
   assert.equal(registry.permitsCourse(course,'MEMBER',process.env.ACADEMY_STUDENT_ACCESS),process.env.ACADEMY_STUDENT_ACCESS==='students');
   await requirePrivateAssets(course);
  }
  const bank=level==='I'?readExamBank(await readFile(process.env.ACADEMY_EXAM_BANK_PATH)):await loadPrivateExam(course);
  const view=publicExam(bank,'private-release-fixture');
  assert.equal(view.questions.length,25);
  for(const q of view.questions)assert.ok(!('answer'in q)&&!('explanation'in q));
  for(const score of [19,20]){
   const choices=bank.questions.map((q,i)=>({id:q.id,option:i<score?q.answer:q.options.find(o=>o.id!==q.answer).id}));
   const result=gradeExam(bank,choices);
   assert.equal(result.correct,score);assert.equal(result.passed,score===20);
  }
  const data={id:course.certificatePrefix+'0'.repeat(32),displayName:'Тест Академії',issuedAt:'2026-12-28'};
  const pdf=spawnSync(process.env.ACADEMY_PDF_PYTHON,[policy+'certificate-pdf.py'],{input:JSON.stringify(data),timeout:10000,maxBuffer:2000000});
  assert.equal(pdf.status,0);
  assert.equal(pdf.stdout.subarray(0,5).toString(),'%PDF-');
  assert.ok(pdf.stdout.includes('/Subject (Galaxiora-Academy-Diploma-v1)'));
 }
}
try{
 if(mode==='api')await api();
 else if(mode==='web')await web();
 else throw Error('unknown role');
 console.log('PASS GA9_REVIEWED_'+mode.toUpperCase());
}catch(err){
 // Do not log question text, answers, filesystem details or even an assertion diff.
 console.error('STOP GA9_'+mode+'_'+(err.code||err.name));process.exitCode=1;
}
