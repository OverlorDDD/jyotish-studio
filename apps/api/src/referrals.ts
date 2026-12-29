import {BadRequestException,ConflictException,Controller,ForbiddenException,Get,Header,HttpCode,HttpException,Inject,NotFoundException,Param,Post,Req,UnauthorizedException} from '@nestjs/common';
import {ApiTags} from '@nestjs/swagger';
import {Prisma} from '@prisma/client';
import type {IncomingMessage} from 'node:http';
import {PrismaService} from './prisma.ts';
import {cookieUser,sameOrigin} from './auth.ts';
import {createKeyedHourlyLimiter} from './ai.ts';
import {normalizePartner} from './billing-domain.ts';
import {balance,BIND_DAYS,DAY,DEFAULT_PERCENT,HOLD_DAYS,parseApplication,referralsMode} from './referrals-domain.ts';
type Req=IncomingMessage&{body?:unknown};
const allowVisit=createKeyedHourlyLimiter(600),allowUser=createKeyedHourlyLimiter(60),PRIVATE='private, no-store',UUID=/^[0-9a-f-]{36}$/i;
const input=(req:Req)=>(req.body&&typeof req.body==='object'?req.body:{}) as Record<string,unknown>;
const working={active:true,approvedAt:{not:null}} as const;

/** The partner of this buyer: the link used now, or the one the account came with in the last 60 days. Never the buyer. */
export async function buyerPartner(prisma:PrismaService,userId:string,given:unknown){
 const code=normalizePartner(given),direct=code?await prisma.billingPartner.findFirst({where:{code,...working}}):null;
 const partner=direct??(await prisma.referralBinding.findFirst({where:{userId,createdAt:{gte:new Date(Date.now()-BIND_DAYS*DAY)},partner:working},select:{partner:true}}))?.partner??null;
 return partner&&partner.userId!==userId?partner:null;
}
@ApiTags('Referrals')
@Controller('api/v1/referrals')
export class ReferralsController{
 constructor(@Inject(PrismaService)private readonly prisma:PrismaService){}
 private async user(req:Req){const id=cookieUser(req);return id?this.prisma.user.findUnique({where:{id},select:{id:true,role:true}}):null;}
 private async visible(req:Req){const mode=referralsMode(process.env),user=await this.user(req);if(mode==='off'||(mode==='preview'&&user?.role!=='ADMIN'))throw new NotFoundException();return {mode,user};}
 private async admin(req:Req,write=false){const user=await this.user(req);if(!user)throw new UnauthorizedException('Sign in required');if(user.role!=='ADMIN')throw new ForbiddenException('Administrator role required');if(write&&!sameOrigin(req))throw new ForbiddenException('Cross-origin request denied');}
 private async stats(ids:string[]){
  const partnerId={in:ids},[sales,payouts,visits,people]=await Promise.all([
   this.prisma.billingOrder.findMany({where:{partnerId,status:'PAID'},select:{partnerId:true,currency:true,partnerCommissionMinor:true,paidAt:true}}),
   this.prisma.partnerPayout.findMany({where:{partnerId},orderBy:{createdAt:'desc'},select:{partnerId:true,currency:true,amountMinor:true,createdAt:true}}),
   this.prisma.referralVisit.groupBy({by:['partnerId'],where:{partnerId},_sum:{count:true}}),
   this.prisma.referralBinding.groupBy({by:['partnerId'],where:{partnerId},_count:{_all:true}})]);
  return (id:string)=>({visits:visits.find(v=>v.partnerId===id)?._sum.count??0,people:people.find(p=>p.partnerId===id)?._count._all??0,
   balance:balance(sales.filter(s=>s.partnerId===id),payouts.filter(p=>p.partnerId===id)),payouts:payouts.filter(p=>p.partnerId===id).slice(0,20).map(({currency,amountMinor,createdAt})=>({currency,amountMinor,createdAt}))});
 }
 @Get('program') @Header('Cache-Control',PRIVATE)
 async program(@Req()req:Req){
  const {mode,user}=await this.visible(req),mine=user?await this.prisma.billingPartner.findUnique({where:{userId:user.id},select:{id:true,code:true,label:true,commissionPercent:true,active:true,approvedAt:true}}):null;
  return {mode,signedIn:!!user,percent:DEFAULT_PERCENT,bindDays:BIND_DAYS,holdDays:HOLD_DAYS,me:mine?{code:mine.code,label:mine.label,percent:mine.commissionPercent,status:!mine.approvedAt?'PENDING':mine.active?'ACTIVE':'PAUSED',...(await this.stats([mine.id]))(mine.id)}:null};
 }
 @Post('apply') @Header('Cache-Control',PRIVATE)
 async apply(@Req()req:Req){
  if(!sameOrigin(req))throw new ForbiddenException('Cross-origin request denied');const {user}=await this.visible(req);if(!user)throw new UnauthorizedException('Sign in required');
  if(!allowUser(user.id))throw new HttpException('Too many requests',429);const data=parseApplication(req.body);if(!data)throw new BadRequestException('form');
  if(await this.prisma.billingPartner.count({where:{userId:user.id}}))throw new ConflictException('exists');
  try{await this.prisma.billingPartner.create({data:{...data,userId:user.id,commissionPercent:DEFAULT_PERCENT}});}
  catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002')throw new ConflictException('code');throw e;}
  return {ok:true};
 }
 /** Called once per browser tab. Adds one to a daily total; nothing about the visitor is stored. */
 @Post('visit') @HttpCode(200)
 async visit(@Req()req:Req){
  const code=normalizePartner(input(req).code);if(!code||!sameOrigin(req)||referralsMode(process.env)==='off'||!allowVisit(code))return {ok:true};
  const partner=await this.prisma.billingPartner.findFirst({where:{code,...working},select:{id:true}});if(!partner)return {ok:true};
  const day=new Date(new Date().toISOString().slice(0,10)+'T00:00:00Z');
  await this.prisma.referralVisit.upsert({where:{partnerId_day:{partnerId:partner.id,day}},create:{partnerId:partner.id,day,count:1},update:{count:{increment:1}}});return {ok:true};
 }
 /** Links a signed-in account to the partner. The first partner keeps the account for 60 days. */
 @Post('claim') @HttpCode(200)
 async claim(@Req()req:Req){
  const code=normalizePartner(input(req).code),user=code&&sameOrigin(req)?await this.user(req):null;if(!code||!user||referralsMode(process.env)==='off')return {bound:false};
  const partner=await this.prisma.billingPartner.findFirst({where:{code,...working},select:{id:true,userId:true}});if(!partner||partner.userId===user.id)return {bound:false};
  const now=new Date();
  if((await this.prisma.referralBinding.createMany({data:[{userId:user.id,partnerId:partner.id}],skipDuplicates:true})).count)return {bound:true};
  await this.prisma.referralBinding.updateMany({where:{userId:user.id,createdAt:{lt:new Date(now.getTime()-BIND_DAYS*DAY)}},data:{partnerId:partner.id,createdAt:now}});return {bound:true};
 }
 @Get('admin') @Header('Cache-Control',PRIVATE)
 async list(@Req()req:Req){
  await this.admin(req);const rows=await this.prisma.billingPartner.findMany({orderBy:{createdAt:'desc'},take:300,select:{id:true,code:true,label:true,channel:true,commissionPercent:true,active:true,approvedAt:true,user:{select:{email:true}}}}),stats=await this.stats(rows.map(r=>r.id));
  return {mode:referralsMode(process.env),partners:rows.map(({user,...r})=>({...r,email:user?.email??null,...stats(r.id)}))};
 }
 @Post('admin/:id')
 async decide(@Param('id')id:string,@Req()req:Req){
  await this.admin(req,true);const b=input(req);if(!UUID.test(id))throw new BadRequestException();
  if(b.action==='approve'){
   const percent=b.percent;if(!Number.isInteger(percent)||(percent as number)<0||(percent as number)>50)throw new BadRequestException('percent');
   await this.prisma.billingPartner.update({where:{id},data:{commissionPercent:percent as number,approvedAt:new Date(),active:true}});
  }else if(b.action==='pause'||b.action==='resume')await this.prisma.billingPartner.update({where:{id},data:{active:b.action==='resume'}});
  else if(b.action==='payout'){
   for(let i=0;i<3;i++)try{
    return await this.prisma.$transaction(async tx=>{
     const [sales,payouts]=await Promise.all([tx.billingOrder.findMany({where:{partnerId:id,status:'PAID'},select:{currency:true,partnerCommissionMinor:true,paidAt:true}}),tx.partnerPayout.findMany({where:{partnerId:id},select:{currency:true,amountMinor:true}})]);
     const due=balance(sales,payouts).find(x=>x.currency===b.currency);
     if(!due||due.availableMinor<=0||due.availableMinor!==b.amountMinor)throw new ConflictException('amount');
     await tx.partnerPayout.create({data:{partnerId:id,currency:due.currency,amountMinor:due.availableMinor}});return {ok:true};
    },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
   }catch(e){if(!(e instanceof Prisma.PrismaClientKnownRequestError)||e.code!=='P2034')throw e;}
   throw new ConflictException('retry');
  }else throw new BadRequestException();
  return {ok:true};
 }
}
