import {BadGatewayException,BadRequestException,ConflictException,Controller,ForbiddenException,Get,Header,HttpCode,HttpException,Inject,NotFoundException,Param,Post,Req,ServiceUnavailableException,UnauthorizedException} from '@nestjs/common';
import {ApiTags} from '@nestjs/swagger';
import {Prisma} from '@prisma/client';
import type {IncomingMessage} from 'node:http';
import {PrismaService} from './prisma.ts';
import {cookieUser,normalizedEmail,sameOrigin} from './auth.ts';
import {createKeyedHourlyLimiter} from './ai.ts';
import {applyEvent,billingConfig,CCY,commission,normalizePartner,parseEvent,product,PRODUCTS,quote,TERMS_VERSION,type Currency,type PaymentEvent} from './billing-domain.ts';
import {PAYMENT_GATEWAY,type PaymentGateway} from './billing-mono.ts';
import {buyerPartner} from './referrals.ts';
import {consultationsMode} from './consultations-domain.ts';
import {notifyConsultation} from './consultations-mail.ts';
type Req=IncomingMessage&{body?:unknown;rawBody?:Buffer};
const allowCheckout=createKeyedHourlyLimiter(20),allowSync=createKeyedHourlyLimiter(240);
const TITLES:Record<string,string>={'course-ii':'Онлайн-курс Galaxiora Academy, рівень II','course-iii':'Онлайн-курс Galaxiora Academy, рівень III',
 'course-iv':'Онлайн-курс Galaxiora Academy, рівень IV','course-v':'Онлайн-курс Galaxiora Academy, рівень V','course-all':'Онлайн-курси Galaxiora Academy, рівні II–V','natal-report':'PDF-звіт натальної карти Galaxiora'};
const UUID=/^[0-9a-f-]{36}$/i;
const NO_STORE='private, no-store';
function body(req:Req){if(!req.body||typeof req.body!=='object'||Array.isArray(req.body))throw new BadRequestException('Invalid body');return req.body as Record<string,unknown>;}

/** Shop: catalogue, checkout, bank notifications, accounting for the administrator.
 * Access opens only after a signed bank event or a direct status reply from the bank, never after a browser redirect. */
@ApiTags('Billing')
@Controller('api/v1/billing')
export class BillingController{
 constructor(@Inject(PrismaService)private readonly prisma:PrismaService,@Inject(PAYMENT_GATEWAY)private readonly gateway:PaymentGateway){}
 private async role(req:IncomingMessage){
  const id=cookieUser(req);if(!id)return null;
  return this.prisma.user.findUnique({where:{id},select:{id:true,role:true}});
 }
 private async visitor(req:IncomingMessage){
  const config=billingConfig(process.env),user=await this.role(req);
  if(config.mode==='off'||(config.mode==='preview'&&user?.role!=='ADMIN'))throw new NotFoundException();
  return {config,user};
 }
 private async admin(req:Req,write=false){
  const user=await this.role(req);
  if(!user)throw new UnauthorizedException('Sign in required');
  if(user.role!=='ADMIN')throw new ForbiddenException('Administrator role required');
  if(write&&!sameOrigin(req))throw new ForbiddenException('Cross-origin request denied');
  return user;
 }
 private async holdings(userId:string){
  const [rows,paid]=await Promise.all([
   this.prisma.billingEntitlement.findMany({where:{userId,revokedAt:null},select:{key:true}}),
   this.prisma.billingOrder.findMany({where:{userId,status:'PAID'},select:{productCode:true,currency:true,amountMinor:true}})]);
  return {owned:new Set<string>(rows.map(r=>r.key)),paid};
 }
 @Get('catalog') @Header('Cache-Control',NO_STORE)
 async catalog(@Req()req:Req){
  const {config,user}=await this.visitor(req);
  const {owned,paid}=user?await this.holdings(user.id):{owned:new Set<string>(),paid:[]};
  return {mode:config.mode,checkout:config.ready,signedIn:!!user,currencies:config.currencies,termsVersion:TERMS_VERSION,seller:config.seller,
   ...(user?.role==='ADMIN'?{missing:config.missing}:{}),
   products:PRODUCTS.map(p=>({code:p.code,grants:p.grants,price:p.price,owned:p.grants.every(g=>owned.has(g)),
    offer:Object.fromEntries((['UAH','USD'] as const).map(c=>{const q=quote(p,c,owned,paid);return [c,q.owned?null:{amountMinor:q.amountMinor,creditMinor:q.creditMinor}];}))}))};
 }
 @Post('checkout') @Header('Cache-Control',NO_STORE)
 async checkout(@Req()req:Req){
  if(!sameOrigin(req))throw new ForbiddenException('Cross-origin request denied');
  const {config,user}=await this.visitor(req),input=body(req);
  if(!user)throw new UnauthorizedException('Sign in before payment');
  if(!allowCheckout(user.id))throw new HttpException('Too many requests',429);
  if(!config.ready)throw new ServiceUnavailableException('Payments are not open yet');
  const item=product(input.product),currency=config.currencies.find(c=>c===input.currency),locale=input.locale==='uk'?'uk':'en';
  if(!item||!currency)throw new BadRequestException('Unknown product or currency');
  if(input.acceptTerms!==TERMS_VERSION)throw new BadRequestException('Please accept the current terms');
  const {owned,paid}=await this.holdings(user.id),price=quote(item,currency as Currency,owned,paid);
  if(price.owned)throw new ConflictException('You already have this item');
  const partner=await buyerPartner(this.prisma,user.id,input.partner);
  // A second click or a return from the bank page continues the same invoice.
  const open=await this.prisma.billingOrder.findFirst({where:{userId:user.id,productCode:item.code,currency,amountMinor:price.amountMinor,partnerId:partner?.id??null,
   termsVersion:TERMS_VERSION,status:'CREATED',payUrl:{not:null},createdAt:{gte:new Date(Date.now()-20*3600_000)}},orderBy:{createdAt:'desc'}});
  if(open)return {orderId:open.id,payUrl:open.payUrl};
  const order=await this.prisma.billingOrder.create({data:{userId:user.id,productCode:item.code,currency,amountMinor:price.amountMinor,creditMinor:price.creditMinor,
   provider:'mono',termsVersion:TERMS_VERSION,termsAcceptedAt:new Date(),partnerId:partner?.id,partnerCommissionMinor:partner?commission(price.amountMinor,partner.commissionPercent):0}});
  return this.invoice(order,config,TITLES[item.code],'/'+locale+(item.code==='natal-report'?'/report':'/courses')+'?order='+order.id);
 }
 private async invoice(order:{id:string;amountMinor:number;currency:string},config:ReturnType<typeof billingConfig>,title:string,back:string){
  let invoice:{invoiceId:string;pageUrl:string};
  try{invoice=await this.gateway.create(config.token,{orderId:order.id,amountMinor:order.amountMinor,ccy:CCY[order.currency as Currency],title,
   redirectUrl:config.origin+back,webHookUrl:config.origin+'/api/v1/billing/webhook/mono'});}
  catch{await this.prisma.billingOrder.update({where:{id:order.id},data:{status:'FAILED'}});throw new BadGatewayException('The bank did not open a payment. Nothing was charged.');}
  await this.prisma.billingOrder.update({where:{id:order.id},data:{providerPaymentId:invoice.invoiceId,payUrl:invoice.pageUrl}});
  return {orderId:order.id,payUrl:invoice.pageUrl};
 }
 /** Pays for a consultation request. The price was fixed on the server when the client sent the request. */
 @Post('consultations/:id/pay') @Header('Cache-Control',NO_STORE)
 async payConsultation(@Param('id')id:string,@Req()req:Req){
  if(!sameOrigin(req))throw new ForbiddenException('Cross-origin request denied');
  const {config,user}=await this.visitor(req),input=body(req);
  if(!user)throw new UnauthorizedException('Sign in before payment');
  if(!allowCheckout(user.id))throw new HttpException('Too many requests',429);
  if(consultationsMode(process.env,config.ready)!=='live')throw new ServiceUnavailableException('Payments are not open yet');
  if(input.acceptTerms!==TERMS_VERSION)throw new BadRequestException('Please accept the current terms');
  const c=UUID.test(id)?await this.prisma.consultation.findFirst({where:{id,customerId:user.id,status:'REQUESTED',expert:{status:'PUBLISHED',user:{role:'EXPERT'}}}}):null;
  if(!c||!config.currencies.some(x=>x===c.currency))throw new ConflictException('This request can no longer be paid');
  const open=await this.prisma.billingOrder.findFirst({where:{consultationId:c.id,status:'CREATED',payUrl:{not:null},termsVersion:TERMS_VERSION,createdAt:{gte:new Date(Date.now()-20*3600_000)}},orderBy:{createdAt:'desc'}});
  if(open)return {orderId:open.id,payUrl:open.payUrl};
  const partner=await buyerPartner(this.prisma,user.id,input.partner);
  // The expert's share is untouched: a partner is paid from our commission only.
  const order=await this.prisma.billingOrder.create({data:{userId:user.id,productCode:'consultation',consultationId:c.id,currency:c.currency,amountMinor:c.priceMinor,provider:'mono',termsVersion:TERMS_VERSION,termsAcceptedAt:new Date(),
   partnerId:partner?.id,partnerCommissionMinor:partner?commission(c.priceMinor-c.expertShareMinor,partner.commissionPercent):0}});
  return this.invoice(order,config,'Консультація астролога Galaxiora','/'+c.locale+'/account?order='+order.id);
 }
 private async settle(event:PaymentEvent){
  for(let i=0;i<4;i++)try{
   let started:string|null=null;
   const status=await this.prisma.$transaction(async tx=>{
    const order=await tx.billingOrder.findUnique({where:{providerPaymentId:event.invoiceId}});if(!order)return null;
    const next=applyEvent(order,event);
    if(!next)return order.status;
    await tx.billingOrder.update({where:{id:order.id},data:{status:next,providerModifiedAt:event.modifiedAt,...(next==='PAID'?{paidAt:event.modifiedAt}:next==='REFUNDED'?{refundedAt:event.modifiedAt}:{})}});
    if(next==='PAID'&&order.userId)await tx.billingEntitlement.createMany({skipDuplicates:true,data:(product(order.productCode)?.grants??[]).map(key=>({userId:order.userId!,key,source:'ORDER',orderId:order.id}))});
    if(next==='REFUNDED')await tx.billingEntitlement.updateMany({where:{orderId:order.id,revokedAt:null},data:{revokedAt:new Date()}});
    if(order.consultationId){
     const id=order.consultationId;
     if(next==='PAID'){
      started=(await tx.consultation.updateMany({where:{id,status:'REQUESTED'},data:{status:'PAID',startedAt:new Date(),billingOrderId:order.id}})).count===1?id:null;
      // Paid after the client cancelled: the money has to go back.
      if(!started)await tx.consultation.updateMany({where:{id,status:'CANCELLED',free:false},data:{status:'REFUND_DUE',billingOrderId:order.id}});
     }
     if(next==='REFUNDED')await tx.consultation.updateMany({where:{id,billingOrderId:order.id},data:{status:'REFUNDED'}});
    }
    return next;
   },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
   if(started){const c=await this.prisma.consultation.findUnique({where:{id:started},select:{expert:{select:{user:{select:{email:true}}}}}});if(c)void notifyConsultation('new',started,c.expert.user.email,'uk');}
   return status;
  }catch(error){if(!(error instanceof Prisma.PrismaClientKnownRequestError)||!['P2034','P2002'].includes(error.code))throw error;}
  throw new ServiceUnavailableException('Please retry');
 }
 /** Not gated by the shop mode: a refund or a late payment must be recorded even after sales are paused. */
 @Post('webhook/mono') @HttpCode(200) @Header('Cache-Control','no-store')
 async webhook(@Req()req:Req){
  const {token}=billingConfig(process.env),raw=req.rawBody,signature=req.headers['x-sign'];
  if(!token)throw new NotFoundException();
  if(!raw||raw.length>65_536||typeof signature!=='string')throw new ForbiddenException();
  let valid=false;try{valid=await this.gateway.verified(token,raw,signature);}catch{throw new ServiceUnavailableException();}
  if(!valid)throw new ForbiddenException();
  const event=parseEvent(req.body);if(!event)throw new BadRequestException();
  await this.settle(event);
  return {ok:true};
 }
 @Get('orders') @Header('Cache-Control',NO_STORE)
 async orders(@Req()req:Req){
  const user=await this.role(req);if(!user)throw new UnauthorizedException('Sign in required');
  return this.prisma.billingOrder.findMany({where:{userId:user.id,status:{in:['PAID','REFUNDED']}},orderBy:{createdAt:'desc'},take:50,
   select:{id:true,productCode:true,currency:true,amountMinor:true,status:true,paidAt:true,refundedAt:true}});
 }
 /** The buyer came back from the bank. If the notification is late, ask the bank directly. */
 @Get('orders/:id') @Header('Cache-Control',NO_STORE)
 async order(@Param('id')id:string,@Req()req:Req){
  const user=await this.role(req);if(!user)throw new UnauthorizedException('Sign in required');
  if(!UUID.test(id))throw new NotFoundException();
  const order=await this.prisma.billingOrder.findFirst({where:{id,userId:user.id}});if(!order)throw new NotFoundException();
  let status=order.status as string;const {token}=billingConfig(process.env);
  if(status==='CREATED'&&order.providerPaymentId&&token&&allowSync(user.id))try{
   const event=parseEvent(await this.gateway.status(token,order.providerPaymentId));
   if(event&&event.invoiceId===order.providerPaymentId)status=await this.settle(event)??status;
  }catch{/* The signed notification remains the source of truth. */}
  return {id:order.id,productCode:order.productCode,status};
 }

 @Get('admin/summary') @Header('Cache-Control',NO_STORE)
 async summary(@Req()req:Req){
  await this.admin(req);const config=billingConfig(process.env);
  const [groups,recent,gifts]=await Promise.all([
   this.prisma.billingOrder.groupBy({by:['productCode','currency','status'],where:{status:{in:['PAID','REFUNDED']}},_count:{_all:true},_sum:{amountMinor:true}}),
   this.prisma.billingOrder.findMany({orderBy:{createdAt:'desc'},take:50,select:{id:true,createdAt:true,productCode:true,currency:true,amountMinor:true,status:true,user:{select:{email:true}},partner:{select:{code:true}}}}),
   this.prisma.billingEntitlement.findMany({where:{source:'GIFT',revokedAt:null},orderBy:{createdAt:'desc'},take:100,select:{id:true,key:true,createdAt:true,user:{select:{email:true}}}})]);
  return {mode:config.mode,ready:config.ready,missing:config.missing,products:PRODUCTS.map(p=>p.code),
   totals:groups.map(g=>({productCode:g.productCode,currency:g.currency,status:g.status,count:g._count._all,amountMinor:g._sum.amountMinor??0})),
   recent,gifts};
 }
 @Post('admin/partners')
 async addPartner(@Req()req:Req){
  await this.admin(req,true);const b=body(req),code=normalizePartner(b.code),label=typeof b.label==='string'?b.label.trim():'',percent=b.commissionPercent;
  if(!code||label.length<2||label.length>80||!Number.isInteger(percent)||(percent as number)<0||(percent as number)>50)throw new BadRequestException('Check the code, name and percent (0–50)');
  try{return await this.prisma.billingPartner.create({data:{code,label,commissionPercent:percent as number,approvedAt:new Date()},select:{id:true,code:true}});}
  catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002')throw new ConflictException('This code already exists');throw e;}
 }
 /** Free access for testers, friends and compensation. It is recorded with the administrator who gave it. */
 @Post('admin/gifts')
 async gift(@Req()req:Req){
  const admin=await this.admin(req,true),b=body(req),item=product(b.product);
  if(!item||typeof b.email!=='string'||b.email.length>254)throw new BadRequestException('Check the email and course');
  const user=await this.prisma.user.findUnique({where:{email:normalizedEmail(b.email)},select:{id:true}});
  if(!user)throw new BadRequestException('No account with this email');
  const {owned}=await this.holdings(user.id),keys=item.grants.filter(k=>!owned.has(k));
  await this.prisma.billingEntitlement.createMany({data:keys.map(key=>({userId:user.id,key,source:'GIFT',grantedBy:admin.id}))});
  return {granted:keys.length};
 }
 @Post('admin/gifts/:id/revoke')
 async revokeGift(@Param('id')id:string,@Req()req:Req){
  await this.admin(req,true);if(!UUID.test(id))throw new BadRequestException();
  return {revoked:(await this.prisma.billingEntitlement.updateMany({where:{id,source:'GIFT',revokedAt:null},data:{revokedAt:new Date()}})).count===1};
 }
}
