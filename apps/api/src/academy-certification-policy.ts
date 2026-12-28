import {createHash,randomBytes} from 'node:crypto';
import {LEVEL_I,LEVEL_III,LEVEL_IV,LEVEL_V,courseByRevision,type AcademyCourse} from './academy-courses.ts';
export const REVISION=LEVEL_I.revision;
export const LESSON_IDS=LEVEL_I.lessonIds;
export const BANK_SHA256=LEVEL_I.bankHash;
export const NEXT_LEVEL_NOTICE='Return to your Academy account to review your progress or download this document again.';
type Option={id:string;text:string};
type Question={id:string;lesson:number;scene:number;prompt:string;options:Option[];answer:string;explanation:string;caseId?:string;step?:number};
type Case={id:string;title:string;context:string;questionIds:string[]};
type Bank={version:string;questions:Question[];mode?:string;cases?:Case[]};
type PublicQuestion={id:string;prompt:string;options:Option[];case?:{id:string;title:string;context:string;step:number}};
export function readExamBank(bytes:Buffer,course:AcademyCourse=LEVEL_I):Bank{
 if(course.lessonsOnly||createHash('sha256').update(bytes).digest('hex')!==course.bankHash)throw new Error('BANK_INTEGRITY');
 const bank=JSON.parse(bytes.toString('utf8')) as Bank;
 if(bank.version!==course.revision||bank.questions.length!==25||new Set(bank.questions.map(q=>q.id)).size!==25)throw new Error('BANK_INVALID');
 for(let l=1;l<=5;l++)if(bank.questions.filter(q=>q.lesson===l).length!==5)throw new Error('BANK_COVERAGE');
 for(const q of bank.questions)if(q.scene<1||q.scene>10||q.options.length!==4||new Set(q.options.map(o=>o.id)).size!==4||!q.options.some(o=>o.id===q.answer))throw new Error('BANK_INVALID');
 if(isCaseCourse(course.revision))validateCaseBank(bank);
 return bank;
}
// Stable per attempt; never sort by correct answer or expose answer/explanation.
function order<T extends {id:string}>(values:readonly T[],seed:string):T[]{const key=(v:T)=>createHash('sha256').update(JSON.stringify([seed,v.id])).digest('hex');return [...values].sort((a,b)=>key(a).localeCompare(key(b))||a.id.localeCompare(b.id));}
function isCaseCourse(revision:string){return revision===LEVEL_III.revision||revision===LEVEL_IV.revision||revision===LEVEL_V.revision;}
function validateCaseBank(bank:Bank):Case[]{
 const fail=()=>{throw Error('CASE_BANK_INVALID');};
 const cases=bank.cases;
 if(!isCaseCourse(bank.version)||bank.mode!=='case-sequence-v1'||!Array.isArray(cases)||cases.length!==5||bank.questions.length!==25)throw Error('CASE_BANK_INVALID');
 const id=(v:unknown)=>typeof v==='string'&&/^[a-z0-9-]{1,64}$/.test(v);
 const str=(v:unknown)=>typeof v==='string'&&v.trim().length>0;
 // The narrative on V has a fixed chronology. III and IV retain case shuffling.
 if(bank.version===LEVEL_V.revision&&cases.some((c,i)=>bank.questions.find(q=>q.id===c.questionIds?.[0])?.lesson!==i+1))fail();
 const map=new Map(bank.questions.map(q=>[q.id,q])),seen=new Set<string>(),caseIds=new Set<string>(),lessons=new Set<number>();
 if(map.size!==25)fail();
 for(const c of cases){
  if(!id(c.id)||caseIds.has(c.id)||!str(c.title)||!str(c.context)||!Array.isArray(c.questionIds)||c.questionIds.length!==5)fail();
  caseIds.add(c.id);let lesson:number|undefined;
  for(const [i,qid] of c.questionIds.entries()){
   const q=map.get(qid);
   if(!q||!id(q.id)||seen.has(qid)||q.caseId!==c.id||q.step!==i+1||!Number.isInteger(q.lesson)||q.lesson<1||q.lesson>5||!Number.isInteger(q.scene)||q.scene<1||q.scene>10||!str(q.prompt)||!str(q.explanation)||!Array.isArray(q.options)||q.options.length!==4||new Set(q.options.map(o=>o.id)).size!==4||new Set(q.options.map(o=>o.text.trim().toLowerCase())).size!==4||q.options.some(o=>!/^[A-D]$/.test(o.id)||!str(o.text))||!q.options.some(o=>o.id===q.answer)||(lesson!==undefined&&lesson!==q.lesson))throw Error('CASE_BANK_INVALID');
   lesson=q.lesson;seen.add(qid);
  }
  if(lesson===undefined||lessons.has(lesson))throw Error('CASE_BANK_INVALID');
  lessons.add(lesson);
 }
 if(seen.size!==25||lessons.size!==5)fail();
 return cases;
}
export function publicExam(bank:Bank,attemptId?:string):{version:string;questions:PublicQuestion[]}{
 const publicQ=(q:Question)=>({id:q.id,prompt:q.prompt,options:(attemptId?order(q.options,JSON.stringify([attemptId,q.id])):q.options).map(o=>({id:o.id,text:o.text}))});
 if(isCaseCourse(bank.version)){
  const cases=validateCaseBank(bank);
  if(!attemptId||attemptId.length>100)throw Error('ATTEMPT_INVALID');
  const map=new Map(bank.questions.map(q=>[q.id,q]));
  return {version:bank.version,questions:(bank.version===LEVEL_V.revision?cases:order(cases,JSON.stringify(['ga6-case-order-v1',attemptId]))).flatMap(c=>c.questionIds.map((id,i)=>({...publicQ(map.get(id)!),case:{id:c.id,title:c.title,context:c.context,step:i+1}})))};
 }
 return {version:bank.version,questions:[...bank.questions].sort((a,b)=>a.lesson-b.lesson||a.id.localeCompare(b.id)).map(publicQ)};
}
export function completeCourse(completed:readonly string[],course:AcademyCourse=LEVEL_I){return course.lessonIds.every(id=>completed.includes(id));}
export function gradeExam(bank:Bank,answers:unknown){
 if(isCaseCourse(bank.version))validateCaseBank(bank);
 if(!Array.isArray(answers)||answers.length!==25)throw new Error('ANSWERS_INVALID');
 const map=new Map<string,string>();
 for(const a of answers){if(!a||typeof a!=='object'||(isCaseCourse(bank.version)&&Object.keys(a).some(k=>k!=='id'&&k!=='option'))||typeof a.id!=='string'||typeof a.option!=='string'||map.has(a.id))throw new Error('ANSWERS_INVALID');map.set(a.id,a.option);}
 let score=0;
 for(const q of bank.questions){const choice=map.get(q.id);if(!q.options.some(o=>o.id===choice))throw new Error('ANSWERS_INVALID');if(choice===q.answer)score++;}
 return {correct:score,total:25,percent:score*4,passed:score>=20};
}
export function certificateName(value:unknown){
 if(typeof value!=='string'||/[\p{Cc}\p{Cf}]/u.test(value))throw new Error('NAME_INVALID');
 const name=value.normalize('NFC').trim().replace(/\s+/gu,' ');
 if([...name].length<2||[...name].length>100||!/[\p{L}]/u.test(name)||!/^[-\p{L}\p{M} .’'·]+$/u.test(name))throw new Error('NAME_INVALID');return name;
}
export function certificateEmail(value:unknown){if(typeof value!=='string')throw new Error('EMAIL_INVALID');const email=value.trim().toLowerCase();if(email.length>150||!/^[-a-z0-9.!#$%&'*+/=?^_`{|}~]+@[a-z0-9.-]+\.[a-z]{2,63}$/i.test(email)||email.includes('..'))throw new Error('EMAIL_INVALID');return email;}
export function newCertificateId(course:AcademyCourse=LEVEL_I){if(course.lessonsOnly)throw Error('LESSONS_ONLY');return course.certificatePrefix+randomBytes(16).toString('hex').toUpperCase();}
export function validCertificateId(value:unknown):value is string{return typeof value==='string'&&/^GA-JY-(?:I|II|III|IV|V)-[0-9A-F]{32}$/.test(value);}
type Enrollment={userId:string;revision:string;completed:readonly string[];passedAt:Date|null};
type EmailProof={userId:string;email:string;verifiedAt:Date;expiresAt:Date};
export function authorizeCertificate(enrollment:Enrollment,actor:string,name:unknown,email:unknown,publicName:unknown,proof:EmailProof,now=new Date(),course:AcademyCourse=LEVEL_I){
 if(course.lessonsOnly||enrollment.userId!==actor||enrollment.revision!==course.revision||!completeCourse(enrollment.completed,course)||!enrollment.passedAt)throw new Error('CERTIFICATE_NOT_ELIGIBLE');
 const deliveryEmail=certificateEmail(email),displayName=certificateName(name);
 if(proof.userId!==actor||proof.email!==deliveryEmail||proof.verifiedAt>now||proof.expiresAt<=now)throw new Error('EMAIL_NOT_VERIFIED');
 if(typeof publicName!=='boolean')throw new Error('CONSENT_REQUIRED');
 return {displayName,deliveryEmail,publicName};
}
type Certificate={id:string;displayName:string;publicName:boolean;issuedAt:Date;revokedAt:Date|null;revision:string};
export function publicCertificate(cert:Certificate|null){
 const course=cert&&courseByRevision(cert.revision);
 if(!cert||!course||!validCertificateId(cert.id)||!cert.id.startsWith(course.certificatePrefix))return {status:'not_found'} as const;
 if(cert.revokedAt)return {status:'revoked',id:cert.id} as const;
 return {status:'valid',id:cert.id,issuer:'Galaxiora Academy',course:course.title,level:course.level,issuedAt:cert.issuedAt.toISOString().slice(0,10),...(cert.publicName?{displayName:cert.displayName}:{})} as const;
}
// Older Level I–III records retain their original file and document label.
export function documentKind(id:string,bytes:Uint8Array){
 return id.startsWith('GA-JY-IV-')||id.startsWith('GA-JY-V-')||Buffer.from(bytes).includes(Buffer.from('/Subject (Galaxiora-Academy-Diploma-v1)'))?'diploma':'certificate';
}
export function certificateMail(cert:Certificate,recipient:string,pdf:Buffer){
 const course=courseByRevision(cert.revision);
 if(!course||!validCertificateId(cert.id)||!cert.id.startsWith(course.certificatePrefix)||cert.revokedAt||pdf.length>2_000_000||pdf.subarray(0,5).toString()!=='%PDF-')throw new Error('MAIL_INVALID');
 const url='https://galaxiora.com/en/academy/verify?number='+encodeURIComponent(cert.id);
 const diploma=documentKind(cert.id,pdf)==='diploma';
 const kind=diploma?'diploma':'certificate',label=diploma?'Diploma':'Certificate';
 return {to:[certificateEmail(recipient)],subject:'Your Galaxiora Academy '+course.level+' '+kind+' · Vedic Astrology (Jyotish)',text:'Congratulations, '+certificateName(cert.displayName)+'!\n\nYou have completed '+course.title+' and passed the '+course.level+' final assessment. Your personal '+kind+' is attached.\n\n'+label+' number: '+cert.id+'\nVerify your '+kind+': '+url+'\n\n'+NEXT_LEVEL_NOTICE+'\n\nThank you for learning with us.\nGalaxiora Academy',attachments:[{filename:'Galaxiora-'+course.level.replace(' ','-')+'-'+cert.id+'.pdf',content:pdf.toString('base64')}]};
}
