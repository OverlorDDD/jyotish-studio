import {Controller,Get,Post,Req,Res,Param,Query,Header,Inject,BadRequestException,UnauthorizedException,ForbiddenException,NotFoundException,ConflictException,ServiceUnavailableException,HttpException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {createHmac,randomInt,randomUUID,timingSafeEqual} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {PrismaService} from './prisma.ts';
import {cookieUser,sameOrigin} from './auth.ts';
import {createHourlyLimiter,createKeyedHourlyLimiter} from './ai.ts';
import {readExamBank,publicExam,gradeExam,completeCourse,certificateName,certificateEmail,authorizeCertificate,newCertificateId,validCertificateId,publicCertificate,certificateMail,documentKind} from './academy-certification-policy.ts';
import {courseFromRequestUrl,permitsCourse,LEVEL_IV,type AcademyCourse} from './academy-courses.ts';
import {courseEntitlement} from './billing-domain.ts';
import {privateCourseFlag,requirePrivateAssets,loadPrivateExam,readPrivateLesson,readPrivateGuide,privateMediaLesson,PRIVATE_PLAYER_CSP} from './academy-level-ii-private.ts';
import {updateLearningProgress} from './academy-learning-progress.ts';
import {academyMailReady,sendAcademyMail} from './academy-mail.ts';
type ReqBody=IncomingMessage&{body?:unknown};
export function academyApiEnabled(env:NodeJS.ProcessEnv=process.env){
 return (env.NODE_ENV==='development'&&env.ACADEMY_PREVIEW_ENABLED==='1')||
 (env.NODE_ENV==='production'&&env.ACADEMY_PUBLIC_ENABLED==='1'&&env.ACADEMY_MEDIA_ORIGIN==='https://academy-media.galaxiora.com'&&!!env.ACADEMY_EXAM_BANK_PATH&&isAbsolute(env.ACADEMY_EXAM_BANK_PATH)&&!!env.ACADEMY_PDF_PYTHON&&isAbsolute(env.ACADEMY_PDF_PYTHON)&&academyMailReady(env)&&(env.AUTH_SECRET?.trim().length||0)>=32);
}
const enabled=()=>academyApiEnabled();
const allowVerify=createHourlyLimiter(300),allowWrite=createKeyedHourlyLimiter(90);
const certSelect={id:true,displayName:true,deliveryEmail:true,publicName:true,issuedAt:true,revokedAt:true,deliveryState:true} as const;
function gate(){if(!enabled())throw new NotFoundException();}
function body(req:ReqBody){if(!req.body||typeof req.body!=='object'||Array.isArray(req.body))throw new BadRequestException('Invalid body');return req.body as Record<string,unknown>;}
function actor(req:IncomingMessage,write=false){gate();const id=cookieUser(req);if(!id)throw new UnauthorizedException('Sign in to Academy');if(write){if(!sameOrigin(req))throw new ForbiddenException();if(!allowWrite(id))throw new HttpException('Too many requests',429);}return id;}
function utcDay(){const d=new Date();d.setUTCHours(0,0,0,0);return d;}
function validated<T>(fn:()=>T):T{try{return fn();}catch{throw new BadRequestException('Invalid Academy request');}}
export async function loadAcademyExamBank(){const p=process.env.ACADEMY_EXAM_BANK_PATH;if(!p||!isAbsolute(p))throw new ServiceUnavailableException('Exam is unavailable');try{return readExamBank(await readFile(p));}catch{throw new ServiceUnavailableException('Exam is unavailable');}}
export const ACADEMY_EXAM_SOURCE=Symbol('ACADEMY_EXAM_SOURCE');
function digest(id:string,email:string,code:string){const secret=process.env.AUTH_SECRET;if(!secret||secret.length<32)throw new ServiceUnavailableException('Verification unavailable');return createHmac('sha256',secret).update('academy-email-v1:'+id+':'+email+':'+code).digest('hex');}
function equalCode(a:string,b:string){return a.length===64&&b.length===64&&timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));}
async function pdf(data:{id:string;displayName:string;issuedAt:string}):Promise<Buffer>{
 const python=process.env.ACADEMY_PDF_PYTHON;
 if(!python||!isAbsolute(python))throw new ServiceUnavailableException('Certificate rendering unavailable');
 return new Promise((resolve,reject)=>{
  const child=spawn(python,[fileURLToPath(new URL('./academy-certificate-pdf.py',import.meta.url))],{stdio:['pipe','pipe','ignore'],windowsHide:true});
  let chunks:Buffer[]=[],size=0;
  const fail=()=>{child.kill();reject(new ServiceUnavailableException('Certificate rendering unavailable'));};
  const timer=setTimeout(fail,10000);
  child.on('error',()=>{clearTimeout(timer);fail();});
  child.stdin.on('error',()=>{clearTimeout(timer);fail();});
  child.stdout.on('data',(part:Buffer)=>{size+=part.length;if(size>2_000_000){clearTimeout(timer);fail();}else chunks.push(part);});
  child.on('close',code=>{clearTimeout(timer);const b=Buffer.concat(chunks);if(code!==0||b.subarray(0,5).toString()!=='%PDF-')reject(new ServiceUnavailableException('Certificate rendering unavailable'));else resolve(b);});
  child.stdin.end(JSON.stringify(data));
 });
}
@Controller('api/v1/academy')
export class AcademyController{
 constructor(@Inject(PrismaService)private readonly prisma:PrismaService,@Inject(ACADEMY_EXAM_SOURCE)private readonly examSource:typeof loadAcademyExamBank){}
 private async serial<T>(fn:(tx:Prisma.TransactionClient)=>Promise<T>):Promise<T>{
  for(let i=0;i<3;i++)try{return await this.prisma.$transaction(fn,{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});}catch(e){if(!(e instanceof Prisma.PrismaClientKnownRequestError)||!['P2034','P2002'].includes(e.code))throw e;}
  throw new ConflictException('Please retry');
 }
 private async courseActor(req:IncomingMessage,write=false){
  const id=actor(req,write),course=courseFromRequestUrl(req.url);if(!course)throw new NotFoundException();
  if(course.adminOnly){if(!privateCourseFlag(course))throw new NotFoundException();const user=await this.prisma.user.findUnique({where:{id},select:{role:true}});if(!user)throw new UnauthorizedException();if(!permitsCourse(course,user.role,process.env.ACADEMY_STUDENT_ACCESS)&&!await this.prisma.billingEntitlement.findFirst({where:{userId:id,key:courseEntitlement(course.slug),revokedAt:null},select:{id:true}}))throw new ForbiddenException('Course access denied');try{await requirePrivateAssets(course);}catch{throw new ServiceUnavailableException('Course preview is unavailable');}}
  return {id,course};
 }
 private async bank(course:AcademyCourse){if(!course.adminOnly)return this.examSource();try{return await loadPrivateExam(course);}catch{throw new ServiceUnavailableException('Exam is unavailable');}}
 private async enrolled(tx:Prisma.TransactionClient,userId:string,course:AcademyCourse){
  const e=await tx.academyEnrollment.findUnique({where:{userId_revision:{userId,revision:course.revision}}});if(!e)throw new ConflictException('Enroll first');return e;
 }
 private async qualified(tx:Prisma.TransactionClient,userId:string,course:AcademyCourse){
  const e=await this.enrolled(tx,userId,course);if(!e.passedAt||!completeCourse(e.completed,course))throw new ForbiddenException('Pass the final exam first');return e;
 }
 @Get('private/lesson/:lesson') @Header('Cache-Control','private, no-store') @Header('X-Robots-Tag','noindex, nofollow')
 async privateLesson(@Req()req:IncomingMessage,@Param('lesson')lesson:string,@Res()res:ServerResponse){
  const {course}=await this.courseActor(req);if(!course.adminOnly||!privateMediaLesson(course,lesson))throw new NotFoundException();
  let html:string;try{html=(await readPrivateLesson(course,lesson)).html;}catch{throw new ServiceUnavailableException('Lesson unavailable');}
  res.setHeader('Cache-Control','private, no-store');res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',PRIVATE_PLAYER_CSP);res.setHeader('X-Frame-Options','SAMEORIGIN');res.setHeader('X-Robots-Tag','noindex, nofollow');res.end(html);
 }
 @Get('private/transcript/:lesson') @Header('Cache-Control','private, no-store') @Header('X-Robots-Tag','noindex, nofollow')
 async privateTranscript(@Req()req:IncomingMessage,@Param('lesson')lesson:string){
  const {course}=await this.courseActor(req);if(!course.adminOnly||!privateMediaLesson(course,lesson))throw new NotFoundException();try{return (await readPrivateLesson(course,lesson)).transcript;}catch{throw new ServiceUnavailableException('Lesson unavailable');}
 }
 @Get('private/guide') @Header('Cache-Control','private, no-store') @Header('X-Robots-Tag','noindex, nofollow')
 async privateGuide(@Req()req:IncomingMessage,@Res()res:ServerResponse){
  const {course}=await this.courseActor(req);if(!course.adminOnly)throw new NotFoundException();
  let bytes:Buffer;try{bytes=await readPrivateGuide(course);}catch{throw new ServiceUnavailableException('Guide unavailable');}
  res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Robots-Tag','noindex, nofollow');res.setHeader('Content-Type','application/pdf');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Disposition','attachment; filename="Galaxiora-'+(course.slug==='integrated-v'?'Level-V':course===LEVEL_IV?'Level-IV':course.slug==='practitioner-iii'?'Level-III':'Level-II')+'-Reference-Guide.pdf"');res.end(bytes);
 }
 @Get('state') @Header('Cache-Control','private, no-store')
 async state(@Req()req:IncomingMessage){
  const {id,course}=await this.courseActor(req);const user=await this.prisma.user.findUnique({where:{id},select:{email:true}});if(!user)throw new UnauthorizedException();
  const e=await this.prisma.academyEnrollment.findUnique({where:{userId_revision:{userId:id,revision:course.revision}},select:{completed:true,lastLesson:true,learningState:true,passedAt:true,certificate:{select:{...certSelect,pdf:true}}}});
  if(e?.certificate){
   const {pdf,...record}=e.certificate;
   return {email:user.email,enrollment:{...e,certificate:{...record,kind:documentKind(record.id,pdf)}}};
  }
  return {email:user.email,enrollment:e};
 }
 @Post('enroll') @Header('Cache-Control','private, no-store')
 async enroll(@Req()req:ReqBody){
  const {id:userId,course}=await this.courseActor(req,true);if(!await this.prisma.user.findUnique({where:{id:userId},select:{id:true}}))throw new UnauthorizedException();
  await this.prisma.academyEnrollment.upsert({where:{userId_revision:{userId,revision:course.revision}},create:{userId,revision:course.revision},update:{}});return {ok:true};
 }
 @Post('progress/:lesson') @Header('Cache-Control','private, no-store')
 async progress(@Param('lesson')lesson:string,@Req()req:ReqBody){
  const {id,course}=await this.courseActor(req,true),b=body(req);if(!course.lessonIds.some(x=>x===lesson)||typeof b.complete!=='boolean')throw new BadRequestException();
  return this.serial(async tx=>{const e=await this.enrolled(tx,id,course);const update=validated(()=>updateLearningProgress(e.learningState,lesson,b,course));const completed=update.complete?[...new Set([...e.completed,lesson])]:e.completed;return tx.academyEnrollment.update({where:{id:e.id},data:{completed,lastLesson:lesson,learningState:update.progress},select:{completed:true,lastLesson:true,learningState:true}});});
 }
 private async assessmentActor(req:IncomingMessage,write=false){
  const context=await this.courseActor(req,write);
  if(context.course.lessonsOnly)throw new NotFoundException();
  return context;
 }
 @Post('exam/start') @Header('Cache-Control','private, no-store')
 async start(@Req()req:ReqBody){
  const {id,course}=await this.assessmentActor(req,true),exam=await this.bank(course);
  const attempt=await this.serial(async tx=>{const e=await this.enrolled(tx,id,course);if(!completeCourse(e.completed,course)||e.passedAt)throw new ConflictException('Complete all lessons before an unfinished exam');
   const prior=await tx.academyExamAttempt.findFirst({where:{enrollmentId:e.id,submittedAt:null,createdAt:{gte:new Date(Date.now()-3600000)}},orderBy:{createdAt:'desc'}});if(prior)return prior;
   if(await tx.academyExamAttempt.count({where:{enrollmentId:e.id,createdAt:{gte:utcDay()}}})>=5)throw new HttpException('Five free attempts per UTC day',429);
   return tx.academyExamAttempt.create({data:{enrollmentId:e.id}});
  });return {attemptId:attempt.id,...publicExam(exam,attempt.id)};
 }
 @Post('exam/submit') @Header('Cache-Control','private, no-store')
 async submit(@Req()req:ReqBody){
  const {id,course}=await this.assessmentActor(req,true),b=body(req);if(typeof b.attemptId!=='string'||b.attemptId.length>60)throw new BadRequestException();
  const attemptId=b.attemptId,exam=await this.bank(course),score=validated(()=>gradeExam(exam,b.answers));
  return this.serial(async tx=>{
   const e=await this.enrolled(tx,id,course);if(!completeCourse(e.completed,course))throw new ForbiddenException();
   const attempt=await tx.academyExamAttempt.findFirst({where:{id:attemptId,enrollmentId:e.id}});if(!attempt)throw new NotFoundException();
   if(attempt.submittedAt&&attempt.correct!==null)return {correct:attempt.correct,total:25,percent:attempt.correct*4,passed:attempt.correct>=20};
   if(Date.now()-attempt.createdAt.getTime()>3600000)throw new ConflictException('Attempt expired');
   const now=new Date();await tx.academyExamAttempt.update({where:{id:attempt.id},data:{correct:score.correct,submittedAt:now}});
   if(score.passed&&!e.passedAt)await tx.academyEnrollment.update({where:{id:e.id},data:{passedAt:now}});
   return score;
  });
 }
 @Post('certificate/code') @Header('Cache-Control','private, no-store')
 async code(@Req()req:ReqBody){
  const {id:userId,course}=await this.assessmentActor(req,true),email=validated(()=>certificateEmail(body(req).email));if(!academyMailReady()||!process.env.ACADEMY_PDF_PYTHON)throw new ServiceUnavailableException('Certificate service not enabled');
  const id=randomUUID(),code=String(randomInt(0,1000000)).padStart(6,'0'),now=new Date();
  await this.serial(async tx=>{const e=await this.qualified(tx,userId,course);if(await tx.academyCertificate.findUnique({where:{enrollmentId:e.id},select:{id:true}}))throw new ConflictException('Certificate already issued');
   const prior=await tx.academyEmailChallenge.findFirst({where:{enrollmentId:e.id},orderBy:{createdAt:'desc'}});if(prior&&now.getTime()-prior.createdAt.getTime()<60000)throw new HttpException('Wait before requesting another code',429);
   if(await tx.academyEmailChallenge.count({where:{enrollmentId:e.id,createdAt:{gte:utcDay()}}})>=3||await tx.academyEmailChallenge.count({where:{email,createdAt:{gte:utcDay()}}})>=5)throw new HttpException('Daily verification limit reached',429);
   await tx.academyEmailChallenge.updateMany({where:{enrollmentId:e.id,expiresAt:{gt:now}},data:{expiresAt:now}});
   await tx.academyEmailChallenge.create({data:{id,enrollmentId:e.id,email,digest:digest(id,email,code),expiresAt:new Date(now.getTime()+900000)}});
  });
  try{await sendAcademyMail({to:[email],subject:'Galaxiora Academy — verify diploma email',text:'Your diploma verification code: '+code+'\nValid for 15 minutes. Ignore this email if you did not request it.'},'academy-code-'+id);}
  catch{await this.prisma.academyEmailChallenge.update({where:{id},data:{expiresAt:new Date()}});throw new ServiceUnavailableException('Verification email could not be sent');}
  return {challengeId:id};
 }
 @Post('certificate/claim') @Header('Cache-Control','private, no-store')
 async claim(@Req()req:ReqBody){
  const {id:userId,course}=await this.assessmentActor(req,true),b=body(req);
  const displayName=validated(()=>certificateName(b.displayName)),email=validated(()=>certificateEmail(b.email));
  if(typeof b.challengeId!=='string'||b.challengeId.length>60||typeof b.code!=='string'||!/^[0-9]{6}$/.test(b.code)||typeof b.publicName!=='boolean')throw new BadRequestException();
  const challengeId=b.challengeId,code=b.code,publicName=b.publicName;
  const proof=await this.serial(async tx=>{
   const e=await this.qualified(tx,userId,course);
   const old=await tx.academyCertificate.findUnique({where:{enrollmentId:e.id},select:certSelect});if(old)return {old} as const;
   const c=await tx.academyEmailChallenge.findFirst({where:{id:challengeId,enrollmentId:e.id,email,expiresAt:{gt:new Date()},attempts:{lt:5}}});if(!c)return null;
   if(!equalCode(c.digest,digest(c.id,email,code))){await tx.academyEmailChallenge.update({where:{id:c.id},data:{attempts:{increment:1}}});return null;}
   const verifiedAt=new Date();await tx.academyEmailChallenge.update({where:{id:c.id},data:{verifiedAt}});return {e,c,verifiedAt} as const;
  });
  if(!proof)throw new BadRequestException('Invalid or expired verification code');if('old'in proof)return proof.old;
  const fields=validated(()=>authorizeCertificate(proof.e,userId,displayName,email,publicName,{userId,email,verifiedAt:proof.verifiedAt,expiresAt:proof.c.expiresAt},new Date(),course));
  const id=newCertificateId(course),issuedAt=new Date(),bytes=await pdf({id,displayName:fields.displayName,issuedAt:issuedAt.toISOString().slice(0,10)});
  const pdfBytes=new Uint8Array(bytes.byteLength);pdfBytes.set(bytes);
  const cert=await this.serial(async tx=>{
   const e=await this.qualified(tx,userId,course),existing=await tx.academyCertificate.findUnique({where:{enrollmentId:e.id},select:certSelect});if(existing)return existing;
   const c=await tx.academyEmailChallenge.findFirst({where:{id:challengeId,enrollmentId:e.id,email,expiresAt:{gt:new Date()},verifiedAt:{not:null}}});if(!c)throw new ForbiddenException('Email proof expired');
   const created=await tx.academyCertificate.create({data:{id,enrollmentId:e.id,...fields,issuedAt,pdf:pdfBytes},select:certSelect});
   await tx.academyEmailChallenge.deleteMany({where:{enrollmentId:e.id}});return created;
  });
  try{await this.deliver(userId,course);}catch{/* Certificate remains issued even if delivery is unavailable. */}
  return this.prisma.academyCertificate.findUnique({where:{id:cert.id},select:certSelect});
 }
 private async deliver(userId:string,course:AcademyCourse){
  if(!academyMailReady())throw new ServiceUnavailableException('Email disabled');
  const cert=await this.serial(async tx=>{
   const e=await this.qualified(tx,userId,course),c=await tx.academyCertificate.findUnique({where:{enrollmentId:e.id}});
   if(!c||c.revokedAt)throw new NotFoundException();
   if(c.deliveryState==='accepted')return null;
   const now=new Date();if(c.deliveryAttempts>=3||(c.lastSendAt&&now.getTime()-c.lastSendAt.getTime()<60000)||(c.firstSendAt&&now.getTime()-c.firstSendAt.getTime()>23*3600000))throw new HttpException('Email retry limit reached; download the PDF instead',429);
   return tx.academyCertificate.update({where:{id:c.id},data:{deliveryState:'sending',deliveryAttempts:{increment:1},firstSendAt:c.firstSendAt||now,lastSendAt:now}});
  });
  if(!cert)return {deliveryState:'accepted'};
  try{const providerId=await sendAcademyMail(certificateMail({...cert,revision:course.revision},cert.deliveryEmail,Buffer.from(cert.pdf)),'academy-cert-'+cert.id);
   await this.prisma.academyCertificate.update({where:{id:cert.id},data:{deliveryState:'accepted',providerId}});return {deliveryState:'accepted'};
  }catch{await this.prisma.academyCertificate.update({where:{id:cert.id},data:{deliveryState:'failed'}});return {deliveryState:'failed'};}
 }
 @Post('certificate/send') @Header('Cache-Control','private, no-store')
 async resend(@Req()req:ReqBody){const {id,course}=await this.assessmentActor(req,true);return this.deliver(id,course);}
 @Get('certificate/pdf')
 async download(@Req()req:IncomingMessage,@Res()res:ServerResponse){
  const {id:userId,course}=await this.assessmentActor(req);const c=await this.prisma.academyCertificate.findFirst({where:{enrollment:{userId,revision:course.revision},revokedAt:null},select:{id:true,pdf:true}});if(!c)throw new NotFoundException();
  res.setHeader('Cache-Control','private, no-store');res.setHeader('Content-Type','application/pdf');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Disposition','attachment; filename="'+c.id+'.pdf"');res.end(Buffer.from(c.pdf));
 }
 private async requireAdmin(req:IncomingMessage){const id=actor(req,true);const user=await this.prisma.user.findUnique({where:{id},select:{role:true}});if(user?.role!=='ADMIN')throw new ForbiddenException();return id;}
 @Post('admin/revoke') @Header('Cache-Control','private, no-store')
 async revoke(@Req()req:ReqBody){
  await this.requireAdmin(req);const id=body(req).number;if(!validCertificateId(id))throw new BadRequestException();
  const changed=await this.prisma.academyCertificate.updateMany({where:{id,revokedAt:null},data:{revokedAt:new Date()}});
  if(!changed.count&&!await this.prisma.academyCertificate.findUnique({where:{id},select:{id:true}}))throw new NotFoundException();return {status:'revoked'};
 }
 @Post('admin/cleanup-challenges') @Header('Cache-Control','private, no-store')
 async cleanup(@Req()req:ReqBody){
  await this.requireAdmin(req);const cutoff=new Date(Date.now()-48*3600000);
  const result=await this.prisma.academyEmailChallenge.deleteMany({where:{createdAt:{lt:cutoff},expiresAt:{lt:cutoff}}});return {deleted:result.count};
 }
 @Get('verify') @Header('Cache-Control','no-store') @Header('X-Robots-Tag','noindex, nofollow')
 async verify(@Query('number')number:unknown){
  gate();if(!allowVerify())throw new HttpException('Too many requests',429);const id=typeof number==='string'?number.trim().toUpperCase():null;if(!validCertificateId(id))return publicCertificate(null);
  const c=await this.prisma.academyCertificate.findUnique({where:{id},select:{id:true,displayName:true,publicName:true,issuedAt:true,revokedAt:true,pdf:true,enrollment:{select:{revision:true}}}});
  const result=publicCertificate(c?{...c,revision:c.enrollment.revision}:null);
  return c&&result.status!=='not_found'?{...result,kind:documentKind(c.id,c.pdf)}:result;
 }
}
