import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {LESSON_IDS,PRACTICE_TOTALS,parsePlayerProgress,nextLesson,resumeLesson} from '../apps/web/lib/academy-learning.ts';
import {updateLearningProgress,learningProgress} from '../apps/api/src/academy-learning-progress.ts';
import {bridgeSource,deriveMedia} from './academy-progress-media.mjs';
const id=LESSON_IDS[0];
const message=(patch={})=>({type:'galaxiora:academy-progress:v1',lesson:id,scene:11,practice:{correct:8,total:8},...patch});
test('client protocol rejects malformed, wrong lesson, navigation and unbounded messages',()=>{
 assert.deepEqual(parsePlayerProgress(message(),id),{scene:11,practice:{correct:8,total:8}});
 assert.deepEqual(parsePlayerProgress(message({action:'continue'}),id),{scene:11,practice:{correct:8,total:8},action:'continue'});
 assert.deepEqual(parsePlayerProgress({type:'galaxiora:academy-progress:v1',lesson:id,scene:4},id),{scene:4});
 for(const v of [null,[],message({lesson:LESSON_IDS[1]}),message({scene:12}),message({scene:4}),message({practice:{correct:9,total:8}}),message({practice:{correct:8,total:9}}),message({practice:{correct:7.5,total:8}}),message({url:'https://example.org'}),message({action:'navigate'}),{type:'galaxiora:academy-progress:v1',lesson:id,scene:4,action:'continue'}])assert.equal(parsePlayerProgress(v,id),null);
});
test('course navigation prefers unfinished current/next and never hides incomplete earlier lessons',()=>{
 assert.equal(resumeLesson([],null),id);assert.equal(resumeLesson([id],id),LESSON_IDS[1]);
 assert.equal(resumeLesson([],LESSON_IDS[2]),LESSON_IDS[2]);
 assert.equal(resumeLesson(LESSON_IDS,id),LESSON_IDS[4]);
 assert.equal(nextLesson([id],id),LESSON_IDS[1]);
 assert.equal(nextLesson([LESSON_IDS[4]],LESSON_IDS[4]),id);
 assert.equal(nextLesson(LESSON_IDS,LESSON_IDS[4]),null);
});
test('server persists scene, best advisory score and automatic 80% practice completion without altering final exam',()=>{
 let s=updateLearningProgress({},id,{complete:false,scene:6});assert.deepEqual(s,{progress:{[id]:{scene:6}},complete:false});
 s=updateLearningProgress(s.progress,id,{complete:false,scene:11,practice:{correct:6,total:8}});assert.equal(s.complete,false);
 s=updateLearningProgress(s.progress,id,{complete:false,scene:11,practice:{correct:7,total:8}});assert.equal(s.complete,true);
 s=updateLearningProgress(s.progress,id,{complete:false,scene:11,practice:{correct:2,total:8}});assert.equal(s.complete,false);assert.equal(s.progress[id].practice.correct,7);
 s=updateLearningProgress(s.progress,id,{complete:false,scene:3});assert.deepEqual(s.progress[id],{scene:3,practice:{correct:7,total:8}});
 const another=updateLearningProgress(s.progress,LESSON_IDS[1],{complete:true});assert.equal(another.complete,true);assert.deepEqual(another.progress,s.progress);
 for(let i=0;i<5;i++){const total=PRACTICE_TOTALS[i],pass=Math.ceil(total*.8);assert.equal(updateLearningProgress({},LESSON_IDS[i],{complete:false,scene:11,practice:{correct:pass,total}}).complete,true);assert.equal(updateLearningProgress({},LESSON_IDS[i],{complete:false,scene:11,practice:{correct:pass-1,total}}).complete,false);}
});
test('legacy and malformed records are sanitized and requests cannot inject other fields',()=>{
 assert.deepEqual(learningProgress(null),{});assert.deepEqual(learningProgress({bad:{scene:1},[id]:{scene:50,practice:{correct:100,total:8}}}),{});
 assert.deepEqual(updateLearningProgress({},id,{complete:true}),{progress:{},complete:true});
 for(const p of [{complete:false,scene:0},{complete:false,scene:1.5},{complete:false,scene:12},{complete:false,scene:4,practice:{correct:8,total:8}},{complete:false,scene:11,practice:{correct:8,total:9}},{complete:false,scene:11,practice:{correct:9,total:8}},{complete:false,passedAt:'fake'},{complete:'true'}])assert.throws(()=>updateLearningProgress({},id,p),/INVALID/);
 assert.throws(()=>updateLearningProgress({},'level-ii',{complete:true}),/INVALID/);
});
test('media derivative pins original bytes and preserves all original HTML except one appended bridge',()=>{
 const questions=Array.from({length:8},()=>({type:'single',points:1,answer:['A']}));
 const manifest={scenes:[...Array.from({length:10},()=>({type:'slide'})),{type:'quiz',content:{questions}}]};
 const original=Buffer.from('<html><body><div id="openmaic-player" data-scene-index="0">quiz-score</div><script type="application/json" id="openmaic-classroom">'+JSON.stringify(manifest)+'</script></body></html>\n');
 const lesson={id,file:'lesson-01.html',hash:createHash('sha256').update(original).digest('hex')};
 const bridge=bridgeSource(id,8),output=deriveMedia(original,lesson,0).toString();
 assert.equal(output.replace('<script>'+bridge+'</script>',''),original.toString());
 assert.doesNotThrow(()=>new Function(bridge));assert.ok(bridge.includes('https://galaxiora.com')&&bridge.includes('quiz-score'));
 assert.throws(()=>deriveMedia(Buffer.concat([original,Buffer.from('x')]),lesson,0),/HASH_MISMATCH/);
 assert.throws(()=>deriveMedia(original,lesson,1),/PRACTICE_CONTRACT_MISMATCH/);
});
test('Academy migration is additive; no rewritten existing completion or credentials',async()=>{
 const sql=await readFile(new URL('../apps/api/prisma/migrations/20261208170000_academy_learning_progress/migration.sql',import.meta.url),'utf8');
 assert.match(sql,/ALTER TABLE "AcademyEnrollment" ADD COLUMN "learningState" JSONB NOT NULL DEFAULT '\{\}';/);
 assert.doesNotMatch(sql,/\b(?:DROP|DELETE|TRUNCATE|UPDATE)\b/i);
});

import {LEVEL_II_IDS,LEVEL_II_TOTALS,lessonHref} from '../apps/web/lib/academy-learning.ts';
import {LEVEL_II} from '../apps/api/src/academy-courses.ts';
import {levelIIFlag,levelIIMediaLesson,requireLevelIIAssets,readLevelIILesson,PRIVATE_PLAYER_CSP} from '../apps/api/src/academy-level-ii-private.ts';
test('GA5.1 client and server use independent synchronized lesson IDs and totals',()=>{
 assert.deepEqual(LEVEL_II_IDS,LEVEL_II.lessonIds);assert.deepEqual(LEVEL_II_TOTALS,LEVEL_II.practiceTotals);
 const id=LEVEL_II_IDS[0],data={type:'galaxiora:academy-progress:v1',lesson:id,scene:11,practice:{correct:8,total:10}};
 assert.equal(parsePlayerProgress(data,id),null);
 assert.deepEqual(parsePlayerProgress(data,id,'beginner-ii'),{scene:11,practice:{correct:8,total:10}});
 assert.equal(parsePlayerProgress({...data,practice:{correct:8,total:8}},id,'beginner-ii'),null);
 assert.throws(()=>updateLearningProgress({},id,{complete:true}),/PROGRESS_INVALID/);
 assert.equal(updateLearningProgress({},id,{complete:false,scene:11,practice:{correct:8,total:10}},LEVEL_II).complete,true);
 assert.equal(updateLearningProgress({},id,{complete:false,scene:11,practice:{correct:7,total:10}},LEVEL_II).complete,false);
 assert.equal(nextLesson([id],id,'beginner-ii'),LEVEL_II_IDS[1]);
 assert.equal(resumeLesson([id],id,'beginner-ii'),LEVEL_II_IDS[1]);
 assert.ok(lessonHref('en',id,'beginner-ii').includes('course=beginner-ii'));
 assert.equal(lessonHref('en',LESSON_IDS[0]),'/en/academy?language=en&lesson='+LESSON_IDS[0]);
});
test('GA5.1 private asset gate defaults closed and accepts only fixed IDs',async()=>{
 assert.equal(levelIIFlag({}),false);assert.equal(levelIIFlag({ACADEMY_LEVEL_II_ENABLED:'1'}),true);
 for(const id of ['../lesson-01.html','lesson-01.html','beginner-ii-exam-private.json',LESSON_IDS[0],''])assert.equal(levelIIMediaLesson(id),undefined);
 await assert.rejects(requireLevelIIAssets({}),/PREVIEW_DISABLED/);
 await assert.rejects(readLevelIILesson('../lesson-01.html',{}),/LESSON_UNKNOWN/);
 assert.match(PRIVATE_PLAYER_CSP,/sandbox allow-scripts;/);assert.doesNotMatch(PRIVATE_PLAYER_CSP,/allow-same-origin/);
});

import {mkdtemp,copyFile,writeFile,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {LEVEL_II_MEDIA} from '../apps/api/src/academy-courses.ts';
import {readLevelIIGuide,loadLevelIIExam,LEVEL_II_GUIDE_SHA256} from '../apps/api/src/academy-level-ii-private.ts';
import {gradeExam,publicExam} from '../apps/api/src/academy-certification-policy.ts';
test('GA5.2 exact private files, tamper/missing/symlink denial and stable real-bank grading', {skip:!process.env.ACADEMY_LEVEL_II_DIR?'Private fixtures intentionally absent in public CI':false},async()=>{
 const root=await mkdtemp(join(tmpdir(),'ga52-asset-test-')),env={NODE_ENV:'development',ACADEMY_LEVEL_II_ENABLED:'1',ACADEMY_LEVEL_II_DIR:root};
 const names=[...LEVEL_II_MEDIA.map(x=>x.file),'beginner-ii-exam-private.json','beginner-ii-reference-guide.pdf'];
 const guide=join(root,'beginner-ii-reference-guide.pdf');
 try{
  for(const name of names)await copyFile(join(process.env.ACADEMY_LEVEL_II_DIR,name),join(root,name));
  await requireLevelIIAssets(env);
  assert.equal(createHash('sha256').update(await readLevelIIGuide(env)).digest('hex'),LEVEL_II_GUIDE_SHA256);
  for(const l of LEVEL_II_MEDIA){const v=await readLevelIILesson(l.id,env),old=(await readFile(join(root,l.file))).toString('utf8');assert.equal(v.html.replace('<script>'+bridgeSource(l.id,10)+'</script>',''),old);assert.equal(v.transcript.length,10);}
  const bank=await loadLevelIIExam(env),a=publicExam(bank,'private-fixture-a'),b=publicExam(bank,'private-fixture-b');
  assert.deepEqual(a,publicExam(bank,'private-fixture-a'));assert.notDeepEqual(a,b);
  assert.ok(a.questions.every(x=>!('answer'in x)&&!('explanation'in x)));
  for(const n of [0,19,20,25]){const score=gradeExam(bank,bank.questions.map((x,i)=>({id:x.id,option:i<n?x.answer:x.options.find(o=>o.id!==x.answer).id})));assert.equal(score.correct,n);assert.equal(score.passed,n>=20);}
  await writeFile(guide,Buffer.from('%PDF-tampered'));await assert.rejects(requireLevelIIAssets(env),/PRIVATE_ASSET_INTEGRITY/);
  await rm(guide);await assert.rejects(requireLevelIIAssets(env),/ENOENT/);
  await symlink(join(process.env.ACADEMY_LEVEL_II_DIR,'beginner-ii-reference-guide.pdf'),guide);await assert.rejects(requireLevelIIAssets(env),/PRIVATE_FILE_SYMLINK/);
  await rm(guide);await copyFile(join(process.env.ACADEMY_LEVEL_II_DIR,'beginner-ii-reference-guide.pdf'),guide);await requireLevelIIAssets(env);
  await assert.rejects(requireLevelIIAssets({...env,ACADEMY_LEVEL_II_ENABLED:'0'}),/PREVIEW_DISABLED/);
 }finally{await rm(root,{recursive:true,force:true});}
});

import {LEVEL_III,LEVEL_III_MEDIA} from '../apps/api/src/academy-courses.ts';
import {LEVEL_III_IDS,LEVEL_III_TOTALS} from '../apps/web/lib/academy-learning.ts';
import {privateCourseFlag,privateMediaLesson,requirePrivateAssets,readPrivateLesson,readPrivateGuide,loadPrivateExam,LEVEL_III_GUIDE_SHA256} from '../apps/api/src/academy-level-ii-private.ts';
test('GA6.2 III progress is independent and flag defaults closed',async()=>{
 assert.deepEqual(LEVEL_III_IDS,LEVEL_III.lessonIds);assert.deepEqual(LEVEL_III_TOTALS,LEVEL_III.practiceTotals);const id=LEVEL_III_IDS[0],event={type:'galaxiora:academy-progress:v1',lesson:id,scene:11,practice:{correct:8,total:10}};
 assert.equal(parsePlayerProgress(event,id,'beginner-ii'),null);assert.deepEqual(parsePlayerProgress(event,id,'practitioner-iii'),{scene:11,practice:{correct:8,total:10}});assert.equal(updateLearningProgress({},id,{complete:false,scene:11,practice:{correct:8,total:10}},LEVEL_III).complete,true);assert.ok(lessonHref('en',id,'practitioner-iii').includes('course=practitioner-iii'));assert.equal(privateCourseFlag(LEVEL_III,{ACADEMY_LEVEL_II_ENABLED:'1'}),false);assert.equal(privateMediaLesson(LEVEL_III,LEVEL_II_IDS[0]),undefined);await assert.rejects(requirePrivateAssets(LEVEL_III,{}),/PREVIEW_DISABLED/);
});

import {LEVEL_IV,LEVEL_IV_MEDIA} from '../apps/api/src/academy-courses.ts';
import {LEVEL_IV_GUIDE_SHA256} from '../apps/api/src/academy-level-ii-private.ts';
import {courseLessonIds,coursePracticeTotals} from '../apps/web/lib/academy-learning.ts';
test('GA7 IV keeps the existing enrollment and one complete voice edition',()=>{
 assert.equal(LEVEL_IV.revision,'jyotish-timing-iv-en-v1');
 assert.deepEqual(LEVEL_IV_MEDIA.map(m=>m.id),LEVEL_IV.lessonIds);
 assert.deepEqual(LEVEL_IV_MEDIA.map(m=>m.speech),[31,30,30,30,30]);
 assert.equal(new Set(LEVEL_IV_MEDIA.map(m=>m.hash)).size,5);
 for(const [index,lesson] of LEVEL_IV_MEDIA.entries()){
  assert.equal(lesson.file,'lesson-0'+(index+1)+'.html');
  assert.match(lesson.hash,/^[a-f0-9]{64}$/);
 }
});
test('GA7 IV progress is independent and flag defaults closed',async()=>{
 assert.deepEqual(courseLessonIds('timing-iv'),LEVEL_IV.lessonIds);
 assert.deepEqual(coursePracticeTotals('timing-iv'),LEVEL_IV.practiceTotals);
 for(const id of LEVEL_IV.lessonIds){
  const event={type:'galaxiora:academy-progress:v1',lesson:id,scene:11,practice:{correct:8,total:10}};
  assert.equal(parsePlayerProgress(event,id,'practitioner-iii'),null);
  assert.deepEqual(parsePlayerProgress(event,id,'timing-iv'),{scene:11,practice:{correct:8,total:10}});
  assert.equal(updateLearningProgress({},id,{complete:false,scene:11,practice:event.practice},LEVEL_IV).complete,true);
  assert.ok(lessonHref('en',id,'timing-iv').includes('course=timing-iv'));
 }
 assert.equal(privateCourseFlag(LEVEL_IV,{ACADEMY_LEVEL_III_ENABLED:'1'}),false);
 assert.equal(privateMediaLesson(LEVEL_IV,LEVEL_III.lessonIds[0]),undefined);
 await assert.rejects(requirePrivateAssets(LEVEL_IV,{}),/PREVIEW_DISABLED/);
});
for(const [course,media,guideHash,level,stage] of [[LEVEL_III,LEVEL_III_MEDIA,LEVEL_III_GUIDE_SHA256,'III','GA6.2'],[LEVEL_IV,LEVEL_IV_MEDIA,LEVEL_IV_GUIDE_SHA256,'IV','GA7']]){
 const dir='ACADEMY_LEVEL_'+level+'_DIR',flag='ACADEMY_LEVEL_'+level+'_ENABLED';
test(stage+' exact '+level+' media, guide, tamper and symlink', {skip:!process.env[dir]?'Private fixtures intentionally absent in public CI':false},async()=>{
 const root=await mkdtemp(join(tmpdir(),'ga62-asset-test-')),env={NODE_ENV:'development',[flag]:'1',[dir]:root};const names=[...media.map(x=>x.file),course.slug+'-exam-private.json','reference-guide.pdf'],guide=join(root,'reference-guide.pdf');
 try{for(const name of names)await copyFile(join(process.env[dir],name),join(root,name));await requirePrivateAssets(course,env);assert.equal(createHash('sha256').update(await readPrivateGuide(course,env)).digest('hex'),guideHash);for(const l of media){const v=await readPrivateLesson(course,l.id,env),old=(await readFile(join(root,l.file))).toString('utf8');assert.equal(v.html.replace('<script>'+bridgeSource(l.id,10)+'</script>',''),old);assert.equal(v.transcript.length,10);}assert.equal((await loadPrivateExam(course,env)).questions.length,25);await writeFile(guide,Buffer.from('%PDF-tampered'));await assert.rejects(requirePrivateAssets(course,env),/PRIVATE_ASSET_INTEGRITY/);await rm(guide);await assert.rejects(requirePrivateAssets(course,env),/ENOENT/);await symlink(join(process.env[dir],'reference-guide.pdf'),guide);await assert.rejects(requirePrivateAssets(course,env),/PRIVATE_FILE_SYMLINK/);await rm(guide);await copyFile(join(process.env[dir],'reference-guide.pdf'),guide);await requirePrivateAssets(course,env);await assert.rejects(requirePrivateAssets(course,{...env,[flag]:'0'}),/PREVIEW_DISABLED/);
 }finally{await rm(root,{recursive:true,force:true});}
});
}
