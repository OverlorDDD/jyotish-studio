import {createHash,randomBytes} from 'node:crypto';
export const REVISION='jyotish-beginner-i-en-v1';
export const LESSON_IDS=['your-first-birth-chart','signs-and-grahas','lagna-and-houses','moon-and-nakshatras','first-chart-reading'] as const;
export const BANK_SHA256='9f5a9133bbe80935cf379b6813d2892df251b88371ff0f553d9cb5914dd8babe';
export const NEXT_LEVEL_NOTICE='Beginner I and its certificate are free. Subsequent levels and their certificates will be paid. Prices will be announced when they become available.';
type Option={id:string;text:string};
type Question={id:string;lesson:number;scene:number;prompt:string;options:Option[];answer:string;explanation:string};
type Bank={version:string;questions:Question[]};
export function readExamBank(bytes:Buffer):Bank{
 if(createHash('sha256').update(bytes).digest('hex')!==BANK_SHA256)throw new Error('BANK_INTEGRITY');
 const bank=JSON.parse(bytes.toString('utf8')) as Bank;
 if(bank.version!==REVISION||bank.questions.length!==25||new Set(bank.questions.map(q=>q.id)).size!==25)throw new Error('BANK_INVALID');
 for(let l=1;l<=5;l++)if(bank.questions.filter(q=>q.lesson===l).length!==5)throw new Error('BANK_COVERAGE');
 for(const q of bank.questions)if(q.scene<1||q.scene>10||q.options.length!==4||new Set(q.options.map(o=>o.id)).size!==4||!q.options.some(o=>o.id===q.answer))throw new Error('BANK_INVALID');
 return bank;
}
export function publicExam(bank:Bank){return {version:bank.version,questions:bank.questions.map(q=>({id:q.id,prompt:q.prompt,options:q.options.map(o=>({id:o.id,text:o.text}))}))};}
export function completeCourse(completed:readonly string[]){return LESSON_IDS.every(id=>completed.includes(id));}
export function gradeExam(bank:Bank,answers:unknown){
 if(!Array.isArray(answers)||answers.length!==25)throw new Error('ANSWERS_INVALID');
 const map=new Map<string,string>();
 for(const a of answers){if(!a||typeof a!=='object'||typeof a.id!=='string'||typeof a.option!=='string'||map.has(a.id))throw new Error('ANSWERS_INVALID');map.set(a.id,a.option);}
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
export function newCertificateId(){return 'GA-JY-I-'+randomBytes(16).toString('hex').toUpperCase();}
export function validCertificateId(value:unknown):value is string{return typeof value==='string'&&/^GA-JY-I-[0-9A-F]{32}$/.test(value);}
type Enrollment={userId:string;revision:string;completed:readonly string[];passedAt:Date|null};
type EmailProof={userId:string;email:string;verifiedAt:Date;expiresAt:Date};
export function authorizeCertificate(enrollment:Enrollment,actor:string,name:unknown,email:unknown,publicName:unknown,proof:EmailProof,now=new Date()){
 if(enrollment.userId!==actor||enrollment.revision!==REVISION||!completeCourse(enrollment.completed)||!enrollment.passedAt)throw new Error('CERTIFICATE_NOT_ELIGIBLE');
 const deliveryEmail=certificateEmail(email),displayName=certificateName(name);
 if(proof.userId!==actor||proof.email!==deliveryEmail||proof.verifiedAt>now||proof.expiresAt<=now)throw new Error('EMAIL_NOT_VERIFIED');
 if(typeof publicName!=='boolean')throw new Error('CONSENT_REQUIRED');
 return {displayName,deliveryEmail,publicName};
}
type Certificate={id:string;displayName:string;publicName:boolean;issuedAt:Date;revokedAt:Date|null;revision:string};
export function publicCertificate(cert:Certificate|null){
 if(!cert)return {status:'not_found'} as const;
 if(cert.revokedAt)return {status:'revoked',id:cert.id} as const;
 return {status:'valid',id:cert.id,issuer:'Galaxiora Academy',course:'Foundations of Vedic Astrology',level:'Beginner I',issuedAt:cert.issuedAt.toISOString().slice(0,10),...(cert.publicName?{displayName:cert.displayName}:{})} as const;
}
export function certificateMail(cert:Certificate,recipient:string,pdf:Buffer){
 if(!validCertificateId(cert.id)||cert.revokedAt||cert.revision!==REVISION||pdf.length>2_000_000||pdf.subarray(0,5).toString()!=='%PDF-')throw new Error('MAIL_INVALID');
 const url='https://galaxiora.com/en/academy/verify?number='+encodeURIComponent(cert.id);
 return {to:[certificateEmail(recipient)],subject:'Your Galaxiora Academy Beginner I certificate',text:'Congratulations, '+certificateName(cert.displayName)+'!\n\nYou have completed Foundations of Vedic Astrology and passed the Beginner I final assessment. Your personal certificate is attached.\n\nCertificate number: '+cert.id+'\nVerify your certificate: '+url+'\n\n'+NEXT_LEVEL_NOTICE+'\n\nThank you for learning with us.\nGalaxiora Academy',attachments:[{filename:'Galaxiora-Beginner-I-'+cert.id+'.pdf',content:pdf.toString('base64')}]};
}
