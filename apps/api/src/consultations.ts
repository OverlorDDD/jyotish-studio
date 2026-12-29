import {BadRequestException,ConflictException,Controller,ForbiddenException,Get,Header,HttpException,Inject,NotFoundException,Param,Post,Req,UnauthorizedException} from '@nestjs/common';
import {ApiTags} from '@nestjs/swagger';
import {Prisma} from '@prisma/client';
import type {IncomingMessage} from 'node:http';
import {PrismaService} from './prisma.ts';
import {cookieUser,sameOrigin} from './auth.ts';
import {createKeyedHourlyLimiter} from './ai.ts';
import {billingConfig,TERMS_VERSION} from './billing-domain.ts';
import {expertsMode,type Offer} from './experts-domain.ts';
import {clientMayCancel,ConsultationInputError,consultationsMode,DAY,expertShare,parseAnswer,parseRequest,plain,PROBLEM_DAYS} from './consultations-domain.ts';
import {notifyConsultation} from './consultations-mail.ts';
type Req=IncomingMessage&{body?:unknown};
const allow=createKeyedHourlyLimiter(120),PRIVATE='private, no-store',UUID=/^[0-9a-f-]{36}$/i;
function checked<T>(fn:()=>T):T{try{return fn();}catch(e){if(e instanceof ConsultationInputError)throw new BadRequestException(e.code);throw e;}}
const shown={id:true,createdAt:true,kind:true,status:true,currency:true,priceMinor:true,free:true,days:true,question:true,birth:true,startedAt:true,acceptedAt:true,dueAt:true,deliveredAt:true,completedAt:true,answerText:true,answerUrl:true,problemNote:true} as const;

/** Client request → payment or a free trial → expert accepts → answer → client confirms.
 * Birth data is visible to the client, the chosen expert after the order starts, and administrators. */
@ApiTags('Consultations')
@Controller('api/v1/consultations')
export class ConsultationsController{
 constructor(@Inject(PrismaService)private readonly prisma:PrismaService){}
 private async who(req:Req,role?:'EXPERT'|'ADMIN',write=false){
  const id=cookieUser(req),user=id?await this.prisma.user.findUnique({where:{id},select:{id:true,role:true}}):null;
  if(!user)throw new UnauthorizedException('Sign in required');
  if(role&&user.role!==role)throw new ForbiddenException('This section needs the '+role+' role');
  if(write){if(!sameOrigin(req))throw new ForbiddenException('Cross-origin request denied');if(!allow(user.id))throw new HttpException('Too many requests',429);}
  return user;
 }
 private mode(){return consultationsMode(process.env,billingConfig(process.env).ready);}
 /** Silence for three days after delivery means the client accepted the answer. */
 private async closeOld(where:Prisma.ConsultationWhereInput){
  const now=new Date();await this.prisma.consultation.updateMany({where:{...where,status:'DELIVERED',deliveredAt:{lt:new Date(now.getTime()-PROBLEM_DAYS*DAY)}},data:{status:'COMPLETED',completedAt:now}});
 }
 /** Every change names the states it may start from, so two clicks or two people cannot both win. */
 private async move(where:Prisma.ConsultationWhereInput,data:Prisma.ConsultationUpdateManyMutationInput){
  if((await this.prisma.consultation.updateMany({where,data})).count!==1)throw new ConflictException('state');
 }
 @Post() @Header('Cache-Control',PRIVATE)
 async create(@Req()req:Req){
  const user=await this.who(req,undefined,true),mode=this.mode(),list=expertsMode(process.env);
  if(mode==='off'||list==='off'||(list==='preview'&&user.role!=='ADMIN'))throw new NotFoundException();
  const input=checked(()=>parseRequest(req.body)),slug=(req.body as Record<string,unknown>).expert;
  const expert=typeof slug==='string'&&/^[a-z0-9-]{2,64}$/.test(slug)?await this.prisma.expertProfile.findFirst({where:{slug,status:'PUBLISHED',user:{role:'EXPERT'}},select:{id:true,userId:true,offers:true,commissionPercent:true}}):null;
  const offer=(expert?.offers as Offer[]|undefined)?.find(o=>o.kind===input.kind);
  if(!expert||!offer)throw new BadRequestException('offer');if(expert.userId===user.id)throw new BadRequestException('self');
  if(await this.prisma.consultation.count({where:{customerId:user.id,createdAt:{gte:new Date(Date.now()-DAY)}}})>=5)throw new HttpException('daily',429);
  const priceMinor=(input.currency==='UAH'?offer.priceUah:offer.priceUsd)*100;
  const row=await this.prisma.consultation.create({data:{customerId:user.id,expertProfileId:expert.id,kind:input.kind,locale:input.locale,currency:input.currency,priceMinor,expertShareMinor:expertShare(priceMinor,expert.commissionPercent),
   days:offer.days,question:input.question,birth:input.birth as unknown as Prisma.InputJsonValue,consentAt:new Date()},select:{id:true}});
  return {id:row.id,mode};
 }
 @Get('mine') @Header('Cache-Control',PRIVATE)
 async mine(@Req()req:Req){
  const user=await this.who(req);await this.closeOld({customerId:user.id});const config=billingConfig(process.env),live=this.mode()==='live'&&(config.mode==='live'||user.role==='ADMIN');
  const rows=await this.prisma.consultation.findMany({where:{customerId:user.id},orderBy:{createdAt:'desc'},take:50,select:{...shown,expert:{select:{slug:true,nameUk:true,nameEn:true}}}});
  return {termsVersion:TERMS_VERSION,items:rows.map(r=>({...r,mayCancel:clientMayCancel(r),mayPay:live&&r.status==='REQUESTED'&&config.currencies.some(c=>c===r.currency)}))};
 }
 @Post(':id/cancel')
 async cancel(@Param('id')id:string,@Req()req:Req){
  const user=await this.who(req,undefined,true),row=UUID.test(id)?await this.prisma.consultation.findFirst({where:{id,customerId:user.id}}):null;if(!row)throw new NotFoundException();
  if(!clientMayCancel(row))throw new ConflictException('state');
  await this.move({id,status:row.status},{status:row.status==='REQUESTED'||row.free?'CANCELLED':'REFUND_DUE'});return {ok:true};
 }
 @Post(':id/confirm')
 async confirm(@Param('id')id:string,@Req()req:Req){
  const user=await this.who(req,undefined,true);if(!UUID.test(id))throw new NotFoundException();
  await this.move({id,customerId:user.id,status:{in:['DELIVERED','PROBLEM']}},{status:'COMPLETED',completedAt:new Date()});return {ok:true};
 }
 @Post(':id/problem')
 async problem(@Param('id')id:string,@Req()req:Req){
  const user=await this.who(req,undefined,true);if(!UUID.test(id))throw new NotFoundException();await this.closeOld({id});
  const problemNote=checked(()=>plain((req.body as Record<string,unknown>|undefined)?.note,10,1000,'note'));
  await this.move({id,customerId:user.id,status:'DELIVERED'},{status:'PROBLEM',problemNote});return {ok:true};
 }

 private async expertId(userId:string){return (await this.prisma.expertProfile.findUnique({where:{userId},select:{id:true}}))?.id??'none';}
 @Get('expert') @Header('Cache-Control',PRIVATE)
 async expert(@Req()req:Req){
  const user=await this.who(req,'EXPERT'),expertProfileId=await this.expertId(user.id);await this.closeOld({expertProfileId});
  const [waiting,items]=await Promise.all([this.prisma.consultation.count({where:{expertProfileId,status:'REQUESTED'}}),
   this.prisma.consultation.findMany({where:{expertProfileId,status:{in:['PAID','ACCEPTED','DELIVERED','PROBLEM','COMPLETED']}},orderBy:{startedAt:'desc'},take:100,select:{...shown,expertShareMinor:true,expertPaidAt:true}})]);
  return {waiting,items};
 }
 @Post(':id/accept')
 async accept(@Param('id')id:string,@Req()req:Req){
  const user=await this.who(req,'EXPERT',true),expertProfileId=await this.expertId(user.id),row=UUID.test(id)?await this.prisma.consultation.findFirst({where:{id,expertProfileId},select:{days:true}}):null;if(!row)throw new NotFoundException();
  const now=new Date();await this.move({id,expertProfileId,status:'PAID'},{status:'ACCEPTED',acceptedAt:now,dueAt:new Date(now.getTime()+row.days*DAY)});return {ok:true};
 }
 @Post(':id/decline')
 async decline(@Param('id')id:string,@Req()req:Req){
  const user=await this.who(req,'EXPERT',true),expertProfileId=await this.expertId(user.id),row=UUID.test(id)?await this.prisma.consultation.findFirst({where:{id,expertProfileId},select:{free:true,locale:true,customer:{select:{email:true}}}}):null;if(!row)throw new NotFoundException();
  await this.move({id,expertProfileId,status:{in:['PAID','ACCEPTED']}},{status:row.free?'CANCELLED':'REFUND_DUE'});void notifyConsultation('returned',id,row.customer.email,row.locale);return {ok:true};
 }
 @Post(':id/deliver')
 async deliver(@Param('id')id:string,@Req()req:Req){
  const user=await this.who(req,'EXPERT',true),expertProfileId=await this.expertId(user.id),row=UUID.test(id)?await this.prisma.consultation.findFirst({where:{id,expertProfileId},select:{locale:true,customer:{select:{email:true}}}}):null;if(!row)throw new NotFoundException();
  const answer=checked(()=>parseAnswer(req.body));
  await this.move({id,expertProfileId,status:{in:['ACCEPTED','PROBLEM']}},{...answer,status:'DELIVERED',deliveredAt:new Date()});void notifyConsultation('answer',id,row.customer.email,row.locale);return {ok:true};
 }

 @Get('admin') @Header('Cache-Control',PRIVATE)
 async admin(@Req()req:Req){
  await this.who(req,'ADMIN');await this.closeOld({});
  const [items,demand,due]=await Promise.all([
   this.prisma.consultation.findMany({orderBy:{createdAt:'desc'},take:100,select:{...shown,expertShareMinor:true,billingOrderId:true,customer:{select:{email:true}},expert:{select:{nameUk:true}}}}),
   this.prisma.consultation.groupBy({by:['kind','currency'],_count:{_all:true},_sum:{priceMinor:true}}),
   this.prisma.consultation.groupBy({by:['expertProfileId','currency'],where:{status:'COMPLETED',free:false,expertPaidAt:null},_count:{_all:true},_sum:{expertShareMinor:true}})]);
  const names=await this.prisma.expertProfile.findMany({where:{id:{in:due.map(d=>d.expertProfileId)}},select:{id:true,nameUk:true}});
  return {mode:this.mode(),items,demand:demand.map(d=>({kind:d.kind,currency:d.currency,count:d._count._all,amountMinor:d._sum.priceMinor??0})),
   due:due.map(d=>({expertProfileId:d.expertProfileId,name:names.find(n=>n.id===d.expertProfileId)?.nameUk??'',currency:d.currency,count:d._count._all,amountMinor:d._sum.expertShareMinor??0}))};
 }
 /** A free trial: the expert works, nobody pays, nothing is owed. */
 @Post('admin/:id/free')
 async free(@Param('id')id:string,@Req()req:Req){
  await this.who(req,'ADMIN',true);if(!UUID.test(id))throw new BadRequestException();
  await this.move({id,status:'REQUESTED'},{status:'PAID',free:true,priceMinor:0,expertShareMinor:0,startedAt:new Date()});
  const row=await this.prisma.consultation.findUnique({where:{id},select:{locale:true,expert:{select:{user:{select:{email:true}}}}}});if(row)void notifyConsultation('new',id,row.expert.user.email,'uk');
  return {ok:true};
 }
 /** Decides a dispute. The refund itself is made in the bank cabinet and closes the order by a bank event. */
 @Post('admin/:id/resolve')
 async resolve(@Param('id')id:string,@Req()req:Req){
  await this.who(req,'ADMIN',true);const action=(req.body as Record<string,unknown>|undefined)?.action,row=UUID.test(id)?await this.prisma.consultation.findUnique({where:{id},select:{free:true}}):null;if(!row)throw new NotFoundException();
  if(action==='complete')await this.move({id,status:'PROBLEM'},{status:'COMPLETED',completedAt:new Date()});
  else if(action==='refund')await this.move({id,status:{in:['PAID','ACCEPTED','PROBLEM']}},{status:row.free?'CANCELLED':'REFUND_DUE'});
  else throw new BadRequestException();return {ok:true};
 }
 /** Records a payout already made outside the site. The amount must equal what the administrator saw. */
 @Post('admin/payout')
 async payout(@Req()req:Req){
  await this.who(req,'ADMIN',true);const b=(req.body||{}) as Record<string,unknown>;if(typeof b.expertProfileId!=='string'||!UUID.test(b.expertProfileId)||(b.currency!=='UAH'&&b.currency!=='USD'))throw new BadRequestException();
  const where={expertProfileId:b.expertProfileId,currency:b.currency,status:'COMPLETED' as const,free:false,expertPaidAt:null};
  return this.prisma.$transaction(async tx=>{
   const rows=await tx.consultation.findMany({where,select:{id:true,expertShareMinor:true}}),amountMinor=rows.reduce((n,r)=>n+r.expertShareMinor,0);
   if(!rows.length||amountMinor!==b.amountMinor)throw new ConflictException('amount');
   if((await tx.consultation.updateMany({where:{...where,id:{in:rows.map(r=>r.id)}},data:{expertPaidAt:new Date()}})).count!==rows.length)throw new ConflictException('state');
   return {count:rows.length,amountMinor};
  });
 }
}
