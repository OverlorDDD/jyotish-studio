import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Module} from '@nestjs/common';
import {NestFactory} from '@nestjs/core';
import {PrismaService} from '../apps/api/src/prisma.ts';
import {BillingController} from '../apps/api/src/billing.ts';
import {PAYMENT_GATEWAY} from '../apps/api/src/billing-mono.ts';
import {TERMS_VERSION} from '../apps/api/src/billing-domain.ts';
import {ConsultationsController} from '../apps/api/src/consultations.ts';
import {ReferralsController} from '../apps/api/src/referrals.ts';
import {sessionToken} from '../apps/api/src/auth.ts';
const db=new URL(process.env.DATABASE_URL||'invalid:');
if(process.env.GALAXIORA_INTEGRATION_TEST!=='1'||!['localhost','127.0.0.1'].includes(db.hostname)||db.pathname!=='/galaxiora_a1_test')throw Error('Only disposable localhost galaxiora_a1_test is allowed');
Object.assign(process.env,{AUTH_SECRET:'consult-disposable-test-signing-secret-2026',MONO_ACQUIRING_TOKEN:'fixture-not-a-token',NEXT_PUBLIC_SITE_URL:'https://galaxiora.example',BILLING_SELLER_NAME:'Fixture',BILLING_SELLER_TAX_ID:'0',BILLING_SELLER_ADDRESS:'Fixture',BILLING_SELLER_EMAIL:'seller@example.invalid',EXPERTS_MODE:'live'});
for(const k of ['BILLING_MODE','CONSULTATIONS_MODE','REFERRALS_MODE','ACADEMY_MAIL_ENABLED'])delete process.env[k];
const invoices=[];
const gateway={async create(_t,input){const invoiceId='inv-'+randomUUID();invoices.push({...input,invoiceId});return {invoiceId,pageUrl:'https://pay.example.invalid/'+invoiceId};},async status(){throw Error();},async verified(){return true;}};
class TestModule{}
Module({controllers:[BillingController,ConsultationsController,ReferralsController],providers:[PrismaService,{provide:PAYMENT_GATEWAY,useValue:gateway}]})(TestModule);
test('consultations and referrals over real HTTP and PostgreSQL',{timeout:120000},async t=>{
 const app=await NestFactory.create(TestModule,{logger:false,rawBody:true});await app.listen(0,'127.0.0.1');
 const prisma=app.get(PrismaService),base='http://127.0.0.1:'+app.getHttpServer().address().port,nonce=randomUUID().slice(0,8),ids=[];
 const user=async(label,role='MEMBER')=>{const u=await prisma.user.create({data:{email:'cons-'+label+'-'+nonce+'@example.invalid',role}});ids.push(u.id);return {...u,cookie:'jyotish_session='+sessionToken(u.id)};};
 const call=async(path,u,data,origin=base)=>{const r=await fetch(base+'/api/v1/'+path,{method:data===undefined?'GET':'POST',headers:{...(u?{Cookie:u.cookie}:{}),...(data===undefined?{}:{'Content-Type':'application/json',Origin:origin})},body:data===undefined?undefined:JSON.stringify(data)});const text=await r.text();let body=null;try{body=JSON.parse(text);}catch{}return {status:r.status,body,text};};
 const bank=async(order,status,at)=>{const i=invoices.find(x=>x.orderId===order);return (await fetch(base+'/api/v1/billing/webhook/mono',{method:'POST',headers:{'Content-Type':'application/json','X-Sign':'x'},body:JSON.stringify({invoiceId:i.invoiceId,status,amount:i.amountMinor,ccy:i.ccy,modifiedDate:at.toISOString()})})).status;};
 const state=async id=>(await prisma.consultation.findUnique({where:{id}})).status,past=new Date(Date.now()-20*86400_000),text='Розбір карти. '.repeat(20);
 try{
  const client=await user('client'),stranger=await user('stranger'),expert=await user('expert','EXPERT'),other=await user('other','EXPERT'),admin=await user('admin','ADMIN'),partner=await user('partner');
  const profile=(u,slug)=>prisma.expertProfile.create({data:{userId:u.id,slug:slug+'-'+nonce,status:'PUBLISHED',nameUk:'Fixture',nameEn:'',bioUk:'',bioEn:'',specialties:[],languages:[],offers:[{kind:'natal',priceUah:1500,priceUsd:89,days:5}],consentAt:new Date()}});
  const p=await profile(expert,'fx');await profile(other,'fy');
  const request=(u=client,over={})=>call('consultations',u,{expert:p.slug,kind:'natal',locale:'uk',question:'Чи варто змінювати роботу цього року?',birth:{date:'1990-02-28',time:'10:30',place:'Київ'},consent:true,adult:true,priceMinor:1,...over});
  await t.test('closed by default, then free requests without any payment',async()=>{
   assert.equal((await request()).status,404);process.env.CONSULTATIONS_MODE='requests';
   assert.equal((await call('consultations',null,{})).status,401);assert.equal((await request(expert)).body.message,'self');assert.equal((await request(client,{kind:'year'})).body.message,'offer');assert.equal((await request(client,{consent:false})).body.message,'consent');
   const id=(await request()).body.id,row=await prisma.consultation.findUnique({where:{id}});assert.equal(row.priceMinor,150000);assert.equal(row.expertShareMinor,105000);
   assert.equal((await call('billing/consultations/'+id+'/pay',client,{acceptTerms:TERMS_VERSION})).status,404);
   const seen=await call('consultations/expert',expert);assert.ok(seen.body.waiting>=1);assert.ok(!seen.text.includes('1990-02-28'),'birth data stays hidden before the order starts');
   assert.equal((await call('consultations/admin/'+id+'/free',client,{})).status,403);assert.equal((await call('consultations/admin/'+id+'/free',admin,{})).status,201);
   assert.equal((await call('consultations/'+id+'/accept',other,{})).status,404);assert.equal((await call('consultations/'+id+'/accept',expert,{})).status,201);assert.equal((await call('consultations/'+id+'/accept',expert,{})).status,409);
   assert.equal((await call('consultations/'+id+'/deliver',expert,{answerText:text})).status,201);assert.equal((await call('consultations/'+id+'/confirm',stranger,{})).status,409);assert.equal((await call('consultations/'+id+'/confirm',client,{})).status,201);
   assert.ok(!(await call('consultations/admin',admin)).body.due.some(d=>d.expertProfileId===p.id),'a free trial owes nothing');
  });
  await t.test('partner applies, is approved and brings a client',async()=>{
   assert.equal((await call('referrals/program',partner)).status,404);process.env.REFERRALS_MODE='live';process.env.BILLING_MODE='live';process.env.CONSULTATIONS_MODE='live';
   const code='ref-'+nonce;assert.equal((await call('referrals/apply',partner,{code,label:'Fixture',channel:'Fixture channel',acceptRules:true,commissionPercent:50})).status,201);
   await call('referrals/claim',client,{code});assert.equal(await prisma.referralBinding.count({where:{userId:client.id}}),0,'not approved yet');
   const row=(await call('referrals/admin',admin)).body.partners.find(x=>x.code===code);assert.equal(row.commissionPercent,15);assert.equal((await call('referrals/admin/'+row.id,partner,{action:'approve',percent:50})).status,403);assert.equal((await call('referrals/admin/'+row.id,admin,{action:'approve',percent:20})).status,201);
   await call('referrals/visit',null,{code});await call('referrals/visit',null,{code});assert.equal((await call('referrals/claim',client,{code})).body.bound,true);assert.equal((await call('referrals/claim',partner,{code})).body.bound,false,'no self-referral');
   const me=(await call('referrals/program',partner)).body.me;assert.equal(me.visits,2);assert.equal(me.people,1);assert.ok(!JSON.stringify(me).includes(client.email));
  });
  let paid,order;
  await t.test('payment starts the order once and splits the money',async()=>{
   paid=(await request()).body.id;assert.equal((await call('billing/consultations/'+paid+'/pay',stranger,{acceptTerms:TERMS_VERSION})).status,409);assert.equal((await call('billing/consultations/'+paid+'/pay',client,{})).status,400);
   order=(await call('billing/consultations/'+paid+'/pay',client,{acceptTerms:TERMS_VERSION})).body.orderId;assert.equal(invoices.at(-1).amountMinor,150000);assert.equal((await call('billing/consultations/'+paid+'/pay',client,{acceptTerms:TERMS_VERSION})).body.orderId,order);
   assert.equal((await prisma.billingOrder.findUnique({where:{id:order}})).partnerCommissionMinor,9000,'20% of our 45000, not of the full price');
   assert.deepEqual(await Promise.all([bank(order,'success',past),bank(order,'success',past)]),[200,200]);assert.equal(await state(paid),'PAID');
   assert.equal((await call('consultations/'+paid+'/cancel',client,{})).status,409);await call('consultations/'+paid+'/accept',expert,{});await call('consultations/'+paid+'/deliver',expert,{answerUrl:'https://youtu.be/fixture'});
   assert.equal((await call('consultations/'+paid+'/problem',client,{note:'Немає звуку в записі'})).status,201);await call('consultations/'+paid+'/deliver',expert,{answerText:text});
   await prisma.consultation.update({where:{id:paid},data:{deliveredAt:new Date(Date.now()-4*86400_000)}});assert.equal((await call('consultations/'+paid+'/problem',client,{note:'Запізнилося звернення'})).status,409);assert.equal(await state(paid),'COMPLETED');
  });
  await t.test('payouts are recorded once and only for the exact amount',async()=>{
   const due=(await call('consultations/admin',admin)).body.due.find(d=>d.expertProfileId===p.id);assert.equal(due.amountMinor,105000);assert.equal((await call('consultations/admin/payout',admin,{...due,amountMinor:1})).status,409);
   const twice=await Promise.all([call('consultations/admin/payout',admin,due),call('consultations/admin/payout',admin,due)]);assert.deepEqual(twice.map(x=>x.status).sort(),[201,409]);
   const row=(await call('referrals/admin',admin)).body.partners.find(x=>x.code==='ref-'+nonce);assert.equal(row.balance[0].availableMinor,9000);
   const out=await Promise.all([1,2].map(()=>call('referrals/admin/'+row.id,admin,{action:'payout',currency:'UAH',amountMinor:9000})));assert.deepEqual(out.map(x=>x.status).sort(),[201,409]);
  });
  await t.test('late expert, late payment and refund',async()=>{
   const late=(await request()).body.id,o=(await call('billing/consultations/'+late+'/pay',client,{acceptTerms:TERMS_VERSION})).body.orderId;await bank(o,'success',past);
   await prisma.consultation.update({where:{id:late},data:{startedAt:new Date(Date.now()-2*86400_000)}});assert.equal((await call('consultations/'+late+'/cancel',client,{})).status,201);assert.equal(await state(late),'REFUND_DUE');
   await bank(o,'reversed',new Date());assert.equal(await state(late),'REFUNDED');
   const gone=(await request()).body.id,o2=(await call('billing/consultations/'+gone+'/pay',client,{acceptTerms:TERMS_VERSION})).body.orderId;await call('consultations/'+gone+'/cancel',client,{});await bank(o2,'success',new Date());assert.equal(await state(gone),'REFUND_DUE');
   assert.equal((await request()).status,201);assert.equal((await request()).status,429,'five requests a day');
  });
 }finally{
  await prisma.billingOrder.deleteMany({where:{OR:[{userId:{in:ids}},{providerPaymentId:{in:invoices.map(i=>i.invoiceId)}}]}});await prisma.billingPartner.deleteMany({where:{code:{endsWith:nonce}}});await prisma.user.deleteMany({where:{id:{in:ids}}});await app.close();
 }
});
