import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,randomUUID,sign} from 'node:crypto';
import {Module} from '@nestjs/common';
import {NestFactory} from '@nestjs/core';
import {PrismaService} from '../apps/api/src/prisma.ts';
import {BillingController} from '../apps/api/src/billing.ts';
import {PAYMENT_GATEWAY,signatureMatches} from '../apps/api/src/billing-mono.ts';
import {TERMS_VERSION} from '../apps/api/src/billing-domain.ts';
import {NatalReportController} from '../apps/api/src/natal-report.ts';
import {JYOTISH_REPORT_USE_CASES} from '../apps/api/src/jyotish-report-application.ts';
import {BIRTH,chartOf} from './support-natal-chart.mjs';
import {AcademyController,ACADEMY_EXAM_SOURCE} from '../apps/api/src/academy-controller.ts';
import {sessionToken} from '../apps/api/src/auth.ts';
const db=new URL(process.env.DATABASE_URL||'invalid:');
if(process.env.GALAXIORA_INTEGRATION_TEST!=='1'||!['localhost','127.0.0.1'].includes(db.hostname)||db.pathname!=='/galaxiora_a1_test')throw Error('Only disposable localhost galaxiora_a1_test is allowed');
Object.assign(process.env,{NODE_ENV:'development',ACADEMY_PREVIEW_ENABLED:'1',ACADEMY_LEVEL_II_ENABLED:'1',AUTH_SECRET:'billing-disposable-test-signing-secret-2026',MONO_ACQUIRING_TOKEN:'fixture-not-a-token',
 NEXT_PUBLIC_SITE_URL:'https://galaxiora.example',BILLING_SELLER_NAME:'Fixture',BILLING_SELLER_TAX_ID:'0',BILLING_SELLER_ADDRESS:'Fixture',BILLING_SELLER_EMAIL:'seller@example.invalid'});
delete process.env.ACADEMY_STUDENT_ACCESS;
const keys=generateKeyPairSync('ec',{namedCurve:'prime256v1'}),publicKey=Buffer.from(keys.publicKey.export({type:'spki',format:'pem'})).toString('base64');
const invoices=[];let statusReply=null,bankDown=false;
const gateway={async create(_t,input){if(bankDown)throw Error('down');const invoiceId='inv-'+randomUUID();invoices.push({...input,invoiceId});return {invoiceId,pageUrl:'https://pay.example.invalid/'+invoiceId};},
 async status(){if(!statusReply)throw Error('no reply');return statusReply;},async verified(_t,raw,sig){return signatureMatches(publicKey,raw,sig);}};
class TestModule{}
Module({controllers:[BillingController,NatalReportController,AcademyController],providers:[PrismaService,{provide:JYOTISH_REPORT_USE_CASES,useValue:{calculate:async()=>chartOf(7)}},{provide:PAYMENT_GATEWAY,useValue:gateway},{provide:ACADEMY_EXAM_SOURCE,useValue:async()=>null}]})(TestModule);
test('shop over real HTTP and PostgreSQL',{timeout:120000},async t=>{
 const app=await NestFactory.create(TestModule,{logger:false,rawBody:true});await app.listen(0,'127.0.0.1');
 const prisma=app.get(PrismaService),base='http://127.0.0.1:'+app.getHttpServer().address().port,nonce=randomUUID().slice(0,8),ids=[];
 const user=async(label,role='MEMBER')=>{const u=await prisma.user.create({data:{email:'bill-'+label+'-'+nonce+'@example.invalid',role}});ids.push(u.id);return {...u,cookie:'jyotish_session='+sessionToken(u.id)};};
 const call=async(path,u,data,origin=base)=>{const r=await fetch(base+'/api/v1/'+path,{method:data===undefined?'GET':'POST',headers:{...(u?{Cookie:u.cookie}:{}),...(data===undefined?{}:{'Content-Type':'application/json',Origin:origin})},body:data===undefined?undefined:JSON.stringify(data)});
  const text=await r.text();let body=null;try{body=JSON.parse(text);}catch{}return {status:r.status,body};};
 const bank=async(order,status,second,over={},key=keys.privateKey)=>{const inv=invoices.find(i=>i.orderId===order),raw=JSON.stringify({invoiceId:inv.invoiceId,status,amount:inv.amountMinor,ccy:inv.ccy,modifiedDate:new Date(Date.UTC(2027,0,1,0,0,second)).toISOString(),...over});
  return (await fetch(base+'/api/v1/billing/webhook/mono',{method:'POST',headers:{'Content-Type':'application/json','X-Sign':sign('sha256',Buffer.from(raw),key).toString('base64')},body:raw})).status;};
 const level=async u=>(await call('academy/state?course=beginner-ii',u)).status;
 const buy=(u,over={})=>call('billing/checkout',u,{product:'course-ii',currency:'UAH',locale:'uk',acceptTerms:TERMS_VERSION,...over});
 // The private lesson files do not exist in CI: 503 means the access check passed, 403 means it did not.
 const OPEN=503,CLOSED=403;
 try{
  const a=await user('a'),b=await user('b'),admin=await user('admin','ADMIN');
  await t.test('closed and preview modes',async()=>{
   delete process.env.BILLING_MODE;for(const u of [undefined,a,admin])assert.equal((await call('billing/catalog',u)).status,404);assert.equal((await buy(a)).status,404);
   process.env.BILLING_MODE='preview';assert.equal((await call('billing/catalog',a)).status,404);
   const seen=await call('billing/catalog',admin);assert.equal(seen.status,200);assert.equal(seen.body.checkout,true);assert.ok(!JSON.stringify(seen.body).includes('fixture-not-a-token'));
   process.env.BILLING_MODE='live';assert.equal((await call('billing/catalog')).status,200);
  });
  await t.test('checkout guards',async()=>{
   assert.equal((await buy(undefined)).status,401);assert.equal((await call('billing/checkout',a,{product:'course-ii'},'https://evil.example')).status,403);
   assert.equal((await buy(a,{acceptTerms:true})).status,400);assert.equal((await buy(a,{product:'course-i'})).status,400);assert.equal((await buy(a,{currency:'USD'})).status,400);
   bankDown=true;assert.equal((await buy(a)).status,502);bankDown=false;
   const token=process.env.MONO_ACQUIRING_TOKEN;process.env.MONO_ACQUIRING_TOKEN='';assert.equal((await buy(a)).status,503);process.env.MONO_ACQUIRING_TOKEN=token;
  });
  let orderId;
  await t.test('a signed payment opens the course once; a refund closes it',async()=>{
   assert.equal((await call('billing/admin/partners',admin,{code:'olena-'+nonce,label:'Fixture partner',commissionPercent:15})).status,201);
   const first=await buy(a,{partner:'olena-'+nonce,amountMinor:1});assert.equal(first.status,201);orderId=first.body.orderId;
   assert.equal(invoices.at(-1).amountMinor,69000,'the browser cannot set a price');
   assert.equal((await buy(a,{partner:'olena-'+nonce})).body.orderId,orderId,'a second click continues the same invoice');
   assert.equal(await level(a),CLOSED);
   const stranger=generateKeyPairSync('ec',{namedCurve:'prime256v1'});assert.equal(await bank(orderId,'success',2,{},stranger.privateKey),403);
   assert.equal(await bank(orderId,'success',2,{amount:1}),200);assert.equal(await level(a),CLOSED);
   assert.deepEqual(await Promise.all([bank(orderId,'success',2),bank(orderId,'success',2),bank(orderId,'processing',1)]),[200,200,200]);
   assert.equal(await level(a),OPEN);assert.equal(await level(b),CLOSED);
   assert.equal(await prisma.billingEntitlement.count({where:{orderId}}),1);
   const row=await prisma.billingOrder.findUnique({where:{id:orderId}});assert.equal(row.status,'PAID');assert.equal(row.partnerCommissionMinor,10350);
   assert.equal((await buy(a)).status,409);
   assert.equal((await call('billing/orders/'+orderId,b)).status,404,'orders are private');
   const all=await buy(a,{product:'course-all'});assert.equal(invoices.at(-1).amountMinor,221000);assert.ok(all.body.payUrl);
   process.env.BILLING_MODE='off';assert.equal(await level(a),OPEN,'closing the shop keeps paid access');
   assert.equal(await bank(orderId,'reversed',5),200);process.env.BILLING_MODE='live';
   assert.equal(await level(a),CLOSED);assert.equal(await bank(orderId,'success',6),200);assert.equal(await level(a),CLOSED);
  });
  await t.test('a late notification is replaced by a direct bank reply',async()=>{
   const o=(await buy(b)).body.orderId,inv=invoices.at(-1);statusReply={invoiceId:'inv-other',status:'success',amount:69000,ccy:980,modifiedDate:'2027-01-02T00:00:00Z'};
   assert.equal((await call('billing/orders/'+o,b)).body.status,'CREATED');
   statusReply={...statusReply,invoiceId:inv.invoiceId};assert.equal((await call('billing/orders/'+o,b)).body.status,'PAID');assert.equal(await level(b),OPEN);
  });
  await t.test('administrator gifts, summary and access rules',async()=>{
   for(const path of ['billing/admin/summary'])assert.equal((await call(path,a)).status,403);
   assert.equal((await call('billing/admin/gifts',a,{email:a.email,product:'course-ii'})).status,403);
   assert.equal((await call('billing/admin/gifts',admin,{email:a.email,product:'course-all'},'https://evil.example')).status,403);
   assert.equal((await call('billing/admin/gifts',admin,{email:a.email,product:'course-all'})).body.granted,4);assert.equal(await level(a),OPEN);
   const s=(await call('billing/admin/summary',admin)).body,gift=s.gifts.find(g=>g.user.email===a.email&&g.key==='course:beginner-ii');
   assert.ok(s.totals.length);assert.equal((await call('billing/admin/gifts/'+gift.id+'/revoke',admin,{})).body.revoked,true);assert.equal(await level(a),CLOSED);
  });
  await t.test('the PDF report opens only for its owner after payment and closes after a refund',async()=>{
   const saved=await prisma.chart.create({data:{ownerId:b.id,input:BIRTH,result:{}}}),own=await prisma.chart.create({data:{ownerId:admin.id,input:BIRTH,result:{}}});
   const get=(u,id=saved.id,lang='uk')=>fetch(base+'/api/v1/natal-report/'+id+'?lang='+lang,{headers:u?{Cookie:u.cookie}:{}});
   assert.equal((await get(undefined)).status,401);assert.equal((await get(b)).status,403);assert.equal((await get(admin)).status,404,'an administrator cannot open a chart of another account');
   const o=(await buy(b,{product:'natal-report'})).body.orderId;assert.equal(invoices.at(-1).amountMinor,24900);assert.match(invoices.at(-1).redirectUrl,/\/uk\/report\?order=/);
   assert.equal(await bank(o,'success',1),200);
   for(const lang of ['uk','en']){const r=await get(b,saved.id,lang),pdf=Buffer.from(await r.arrayBuffer());assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'application/pdf');assert.equal(pdf.subarray(0,5).toString(),'%PDF-');assert.ok(pdf.length>20000);}
   assert.equal((await get(b,own.id)).status,404);assert.equal((await get(b,saved.id,'fr')).status,400);assert.equal((await get(admin,own.id)).status,200);
   const post=(u,origin=base)=>fetch(base+'/api/v1/natal-report',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,...(u?{Cookie:u.cookie}:{})},body:JSON.stringify({...BIRTH,lang:'uk'})});
   assert.equal((await post(undefined)).status,401);assert.equal((await post(a)).status,403);assert.equal((await post(admin,'https://evil.example')).status,403);assert.equal((await post(admin)).status,200);
   assert.equal(await bank(o,'reversed',2),200);assert.equal((await get(b)).status,403);
  });
  await t.test('deleting an account keeps the money record without the person',async()=>{
   await prisma.user.delete({where:{id:a.id}});const row=await prisma.billingOrder.findUnique({where:{id:orderId}});assert.equal(row.userId,null);assert.equal(row.amountMinor,69000);
  });
 }finally{
  await prisma.billingOrder.deleteMany({where:{providerPaymentId:{in:invoices.map(i=>i.invoiceId)}}});await prisma.billingOrder.deleteMany({where:{userId:{in:ids}}});
  await prisma.billingPartner.deleteMany({where:{code:'olena-'+nonce}});await prisma.user.deleteMany({where:{id:{in:ids}}});await app.close();
 }
});
