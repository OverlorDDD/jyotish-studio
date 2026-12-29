import {BadRequestException,Controller,ForbiddenException,Get,Header,HttpException,Inject,NotFoundException,Param,Post,Req,StreamableFile,UnauthorizedException} from '@nestjs/common';
import {ApiTags} from '@nestjs/swagger';
import {Prisma} from '@prisma/client';
import type {IncomingMessage} from 'node:http';
import sharp from 'sharp';
import {PrismaService} from './prisma.ts';
import {cookieUser,sameOrigin} from './auth.ts';
import {createKeyedHourlyLimiter} from './ai.ts';
import {courseByRevision} from './academy-courses.ts';
import {billingConfig} from './billing-domain.ts';
import {consultationsMode} from './consultations-domain.ts';
import {referralsMode} from './referrals-domain.ts';
import {decodeFile,ExpertInputError,expertsMode,missingForReview,parseDiploma,parseProfile,slugify} from './experts-domain.ts';
type Req=IncomingMessage&{body?:unknown};
const allowWrite=createKeyedHourlyLimiter(120);
const PRIVATE='private, no-store',UUID=/^[0-9a-f-]{36}$/i,SLUG=/^[a-z0-9-]{2,64}$/;
const diplomaFields={id:true,title:true,school:true,year:true,status:true} as const;
const profileFields={id:true,userId:true,slug:true,status:true,nameUk:true,nameEn:true,bioUk:true,bioEn:true,practiceSince:true,specialties:true,languages:true,offers:true,commissionPercent:true,
 submittedAt:true,publishedAt:true,reviewedAt:true,editedAt:true,reviewNote:true,updatedAt:true,diplomas:{select:diplomaFields,orderBy:{year:'desc'}}} as const;
function checked<T>(fn:()=>T):T{try{return fn();}catch(e){if(e instanceof ExpertInputError)throw new BadRequestException(e.code);throw e;}}
async function picture(bytes:Buffer,size:number,square:boolean){
 try{
  const image=sharp(bytes,{limitInputPixels:40_000_000,failOn:'error'}),meta=await image.metadata();
  if(!meta.format||!['jpeg','png','webp'].includes(meta.format)||(meta.pages??1)!==1)throw new Error();
  return await image.rotate().resize(square?{width:size,height:size,fit:'cover'}:{width:size,height:size,fit:'inside',withoutEnlargement:true}).webp({quality:82}).toBuffer();
 }catch{throw new BadRequestException('file');}
}

/** Public list of experts, the expert's own cabinet and the administrator's review. */
@ApiTags('Experts')
@Controller('api/v1/experts')
export class ExpertsController{
 constructor(@Inject(PrismaService)private readonly prisma:PrismaService){}
 private async user(req:IncomingMessage){const id=cookieUser(req);return id?this.prisma.user.findUnique({where:{id},select:{id:true,role:true}}):null;}
 private async visible(req:IncomingMessage){
  const mode=expertsMode(process.env);
  if(mode==='off'||(mode==='preview'&&(await this.user(req))?.role!=='ADMIN'))throw new NotFoundException();
  return mode;
 }
 private async staff(req:Req,role:'EXPERT'|'ADMIN',write=false){
  const user=await this.user(req);
  if(!user)throw new UnauthorizedException('Sign in required');
  if(user.role!==role)throw new ForbiddenException('This section needs the '+role+' role');
  if(write){if(!sameOrigin(req))throw new ForbiddenException('Cross-origin request denied');if(!allowWrite(user.id))throw new HttpException('Too many requests',429);}
  return user;
 }
 /** Diplomas of our own Academy come from its register, nobody types them by hand. */
 private async academy(userIds:string[]){
  const rows=await this.prisma.academyCertificate.findMany({where:{revokedAt:null,enrollment:{userId:{in:userIds}}},select:{id:true,issuedAt:true,enrollment:{select:{userId:true,revision:true}}}});
  return (userId:string)=>rows.filter(r=>r.enrollment.userId===userId).flatMap(r=>{const c=courseByRevision(r.enrollment.revision);return c?[{id:r.id,title:c.title,level:c.level,year:r.issuedAt.getUTCFullYear()}]:[];});
 }
 private async hasPhoto(ids:string[]){return new Set((await this.prisma.expertProfile.findMany({where:{id:{in:ids},photo:{not:null}},select:{id:true}})).map(r=>r.id));}
 private async published(where:Prisma.ExpertProfileWhereInput={}){
  // Losing the EXPERT role hides the profile at once.
  const rows=await this.prisma.expertProfile.findMany({where:{status:'PUBLISHED',user:{role:'EXPERT'},...where},orderBy:{publishedAt:'asc'},take:200,select:profileFields});
  const [certificates,photos]=await Promise.all([this.academy(rows.map(r=>r.userId)),this.hasPhoto(rows.map(r=>r.id))]);
  return rows.map(r=>({slug:r.slug,nameUk:r.nameUk,nameEn:r.nameEn,bioUk:r.bioUk,bioEn:r.bioEn,practiceSince:r.practiceSince,specialties:r.specialties,languages:r.languages,offers:r.offers,
   photo:photos.has(r.id)?'/api/v1/experts/'+r.slug+'/photo?v='+r.updatedAt.getTime():null,academy:certificates(r.userId),
   diplomas:r.diplomas.filter(d=>d.status==='VERIFIED').map(({title,school,year})=>({title,school,year}))}));
 }
 @Get() @Header('Cache-Control',PRIVATE)
 async list(@Req()req:Req){const mode=await this.visible(req);return {mode,experts:await this.published()};}

 /** Tells the site menu whether to show the link. Always 200, so closed lists leave no errors in the browser. */
 @Get('menu') @Header('Cache-Control',PRIVATE)
 async menu(@Req()req:Req){const program=referralsMode(process.env)==='live',shop=billingConfig(process.env),report=shop.mode==='live'&&shop.ready;try{await this.visible(req);}catch{return {open:false,program,report};}return {program,report,open:await this.prisma.expertProfile.count({where:{status:'PUBLISHED',user:{role:'EXPERT'}}})>0};}
 private async cabinet(userId:string){
  const profile=await this.prisma.expertProfile.findUnique({where:{userId},select:profileFields}),academy=(await this.academy([userId]))(userId);
  if(!profile)return {profile:null,academy,missing:[]};
  const hasPhoto=(await this.hasPhoto([profile.id])).has(profile.id);
  return {profile:{...profile,hasPhoto},academy,missing:missingForReview({...profile,hasPhoto,diplomas:profile.diplomas.filter(d=>d.status!=='REJECTED').length,academy:academy.length})};
 }
 private async own(userId:string){const p=await this.prisma.expertProfile.findUnique({where:{userId},select:{id:true,status:true}});if(!p)throw new BadRequestException('Save the profile first');return p;}
 private touch(id:string){return this.prisma.expertProfile.update({where:{id},data:{editedAt:new Date()},select:{id:true}});}
 @Get('me') @Header('Cache-Control',PRIVATE)
 async me(@Req()req:Req){return this.cabinet((await this.staff(req,'EXPERT')).id);}
 @Post('me') @Header('Cache-Control',PRIVATE)
 async save(@Req()req:Req){
  const {id:userId}=await this.staff(req,'EXPERT',true),input=checked(()=>parseProfile(req.body)),existing=await this.prisma.expertProfile.findUnique({where:{userId},select:{id:true}});
  const data={...input,offers:input.offers as unknown as Prisma.InputJsonValue,editedAt:new Date()};
  if(existing)await this.prisma.expertProfile.update({where:{userId},data});
  else{
   if((req.body as Record<string,unknown>).consent!==true)throw new BadRequestException('consent');
   const base=slugify(input.nameEn||input.nameUk);let created=false;
   for(let i=1;i<=20&&!created;i++)try{await this.prisma.expertProfile.create({data:{...data,userId,consentAt:new Date(),slug:i===1?base:base+'-'+i}});created=true;}
    catch(e){if(!(e instanceof Prisma.PrismaClientKnownRequestError)||e.code!=='P2002')throw e;if(await this.prisma.expertProfile.count({where:{userId}}))break;}
  }
  return this.cabinet(userId);
 }
 @Post('me/photo') @Header('Cache-Control',PRIVATE)
 async photo(@Req()req:Req){
  const {id:userId}=await this.staff(req,'EXPERT',true),own=await this.own(userId),file=checked(()=>decodeFile((req.body as Record<string,unknown>|undefined)?.data));
  if(file.kind!=='image')throw new BadRequestException('file');
  const photo=await picture(file.bytes,640,true);
  await this.prisma.expertProfile.update({where:{id:own.id},data:{photo:new Uint8Array(photo),editedAt:new Date()}});return this.cabinet(userId);
 }
 @Post('me/diplomas') @Header('Cache-Control',PRIVATE)
 async addDiploma(@Req()req:Req){
  const {id:userId}=await this.staff(req,'EXPERT',true),own=await this.own(userId),d=checked(()=>parseDiploma(req.body));
  if(await this.prisma.expertDiploma.count({where:{profileId:own.id}})>=8)throw new BadRequestException('diplomaLimit');
  const bytes=d.kind==='pdf'?d.bytes:await picture(d.bytes,2000,false);
  await this.prisma.expertDiploma.create({data:{profileId:own.id,title:d.title,school:d.school,year:d.year,file:new Uint8Array(bytes),mime:d.kind==='pdf'?'application/pdf':'image/webp'}});
  await this.touch(own.id);return this.cabinet(userId);
 }
 @Post('me/diplomas/:id/delete') @Header('Cache-Control',PRIVATE)
 async removeDiploma(@Param('id')id:string,@Req()req:Req){
  const {id:userId}=await this.staff(req,'EXPERT',true),own=await this.own(userId);if(!UUID.test(id))throw new NotFoundException();
  await this.prisma.expertDiploma.deleteMany({where:{id,profileId:own.id}});return this.cabinet(userId);
 }
 @Post('me/submit') @Header('Cache-Control',PRIVATE)
 async submit(@Req()req:Req){
  const {id:userId}=await this.staff(req,'EXPERT',true),state=await this.cabinet(userId);
  if(!state.profile||state.missing.length)throw new BadRequestException('incomplete');
  await this.prisma.expertProfile.updateMany({where:{userId,status:{in:['DRAFT','PAUSED']}},data:{status:'SUBMITTED',submittedAt:new Date(),reviewNote:null}});return this.cabinet(userId);
 }
 @Post('me/pause') @Header('Cache-Control',PRIVATE)
 async pause(@Req()req:Req){
  const {id:userId}=await this.staff(req,'EXPERT',true);
  await this.prisma.expertProfile.updateMany({where:{userId,status:{in:['PUBLISHED','SUBMITTED']}},data:{status:'PAUSED'}});return this.cabinet(userId);
 }

 @Get('admin') @Header('Cache-Control',PRIVATE)
 async review(@Req()req:Req){
  await this.staff(req,'ADMIN');
  const [rows,waiting]=await Promise.all([
   this.prisma.expertProfile.findMany({orderBy:{updatedAt:'desc'},take:200,select:{...profileFields,user:{select:{email:true,role:true}}}}),
   this.prisma.user.findMany({where:{role:'EXPERT',expertProfile:null},take:100,select:{email:true}})]);
  const [certificates,photos]=await Promise.all([this.academy(rows.map(r=>r.userId)),this.hasPhoto(rows.map(r=>r.id))]);
  return {mode:expertsMode(process.env),waiting:waiting.map(u=>u.email),profiles:rows.map(({userId,user,...r})=>({...r,email:user.email,role:user.role,hasPhoto:photos.has(r.id),academy:certificates(userId),
   changed:!!(r.status==='PUBLISHED'&&r.editedAt&&r.reviewedAt&&r.editedAt>r.reviewedAt)}))};
 }
 @Get('admin/diplomas/:id/file') @Header('Cache-Control',PRIVATE) @Header('X-Robots-Tag','noindex') @Header('Content-Security-Policy',"default-src 'none'; sandbox")
 async file(@Param('id')id:string,@Req()req:Req){
  await this.staff(req,'ADMIN');const d=UUID.test(id)?await this.prisma.expertDiploma.findUnique({where:{id},select:{file:true,mime:true}}):null;if(!d)throw new NotFoundException();
  return new StreamableFile(Buffer.from(d.file),{type:d.mime,disposition:'attachment; filename="diploma.'+(d.mime==='application/pdf'?'pdf':'webp')+'"'});
 }
 @Post('admin/diplomas/:id') @Header('Cache-Control',PRIVATE)
 async reviewDiploma(@Param('id')id:string,@Req()req:Req){
  await this.staff(req,'ADMIN',true);const status=(req.body as Record<string,unknown>|undefined)?.status;
  if(!UUID.test(id)||(status!=='VERIFIED'&&status!=='REJECTED'))throw new BadRequestException();
  return {updated:(await this.prisma.expertDiploma.updateMany({where:{id},data:{status,reviewedAt:new Date()}})).count===1};
 }
 /** publish, return with a note, confirm later edits, hide, or set the platform share. */
 @Post('admin/:id') @Header('Cache-Control',PRIVATE)
 async decide(@Param('id')id:string,@Req()req:Req){
  await this.staff(req,'ADMIN',true);const b=(req.body||{}) as Record<string,unknown>,now=new Date();if(!UUID.test(id))throw new BadRequestException();
  const p=await this.prisma.expertProfile.findUnique({where:{id},select:{...profileFields,user:{select:{role:true}}}});if(!p)throw new NotFoundException();
  if(b.action==='publish'){
   const state=await this.cabinet(p.userId),verified=p.diplomas.some(d=>d.status==='VERIFIED')||state.academy.length>0;
   if(p.user.role!=='EXPERT'||state.missing.length)throw new BadRequestException('incomplete');
   if(!verified)throw new BadRequestException('verifyDiploma');
   await this.prisma.expertProfile.update({where:{id},data:{status:'PUBLISHED',publishedAt:p.publishedAt??now,reviewedAt:now,reviewNote:null}});
  }else if(b.action==='return'){
   const note=typeof b.note==='string'?b.note.trim().slice(0,500):'';if(note.length<5)throw new BadRequestException('note');
   await this.prisma.expertProfile.update({where:{id},data:{status:'DRAFT',reviewedAt:now,reviewNote:note}});
  }else if(b.action==='confirm')await this.prisma.expertProfile.update({where:{id},data:{reviewedAt:now}});
  else if(b.action==='hide')await this.prisma.expertProfile.update({where:{id},data:{status:'PAUSED',reviewedAt:now}});
  else if(b.action==='share'){
   const percent=b.commissionPercent;if(!Number.isInteger(percent)||(percent as number)<0||(percent as number)>50)throw new BadRequestException('share');
   await this.prisma.expertProfile.update({where:{id},data:{commissionPercent:percent as number}});
  }else throw new BadRequestException();
  return {ok:true};
 }
 private async picked(slug:string){return SLUG.test(slug)?this.prisma.expertProfile.findFirst({where:{slug,status:'PUBLISHED',user:{role:'EXPERT'}},select:{photo:true}}):null;}
 @Get(':slug/photo') @Header('X-Robots-Tag','noindex')
 async publicPhoto(@Param('slug')slug:string,@Req()req:Req){
  const user=await this.user(req);let photo:Uint8Array|null|undefined;
  // The owner sees the photo in the cabinet before publication, the administrator during review.
  if(user&&SLUG.test(slug)&&['ADMIN','EXPERT'].includes(user.role))photo=(await this.prisma.expertProfile.findFirst({where:{slug,...(user.role==='EXPERT'?{userId:user.id}:{})},select:{photo:true}}))?.photo;
  if(!photo){await this.visible(req);photo=(await this.picked(slug))?.photo;}
  if(!photo)throw new NotFoundException();return new StreamableFile(Buffer.from(photo),{type:'image/webp'});
 }
 @Get(':slug') @Header('Cache-Control',PRIVATE)
 async one(@Param('slug')slug:string,@Req()req:Req){
  const mode=await this.visible(req);if(!SLUG.test(slug))throw new NotFoundException();
  const [expert]=await this.published({slug});if(!expert)throw new NotFoundException();
  return {mode,expert,ordering:consultationsMode(process.env,billingConfig(process.env).ready),signedIn:!!await this.user(req)};
 }
}
