import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import sharp from 'sharp';
import {Module} from '@nestjs/common';
import {NestFactory} from '@nestjs/core';
import {PrismaService} from '../apps/api/src/prisma.ts';
import {ExpertsController} from '../apps/api/src/experts.ts';
import {LEVEL_I} from '../apps/api/src/academy-courses.ts';
import {sessionToken} from '../apps/api/src/auth.ts';
const db=new URL(process.env.DATABASE_URL||'invalid:');
if(process.env.GALAXIORA_INTEGRATION_TEST!=='1'||!['localhost','127.0.0.1'].includes(db.hostname)||db.pathname!=='/galaxiora_a1_test')throw Error('Only disposable localhost galaxiora_a1_test is allowed');
process.env.AUTH_SECRET='experts-disposable-test-signing-secret-2026';
class TestModule{}
Module({controllers:[ExpertsController],providers:[PrismaService]})(TestModule);
test('expert profiles over real HTTP and PostgreSQL',{timeout:120000},async t=>{
 const app=await NestFactory.create(TestModule,{logger:false});app.useBodyParser('json',{limit:'2mb'});await app.listen(0,'127.0.0.1');
 const prisma=app.get(PrismaService),base='http://127.0.0.1:'+app.getHttpServer().address().port,nonce=randomUUID().slice(0,8),ids=[];
 const user=async(label,role)=>{const u=await prisma.user.create({data:{email:'exp-'+label+'-'+nonce+'@example.invalid',role}});ids.push(u.id);return {...u,cookie:'jyotish_session='+sessionToken(u.id)};};
 const call=async(path,u,data,origin=base)=>{const r=await fetch(base+'/api/v1/experts'+path,{method:data===undefined?'GET':'POST',headers:{...(u?{Cookie:u.cookie}:{}),...(data===undefined?{}:{'Content-Type':'application/json',Origin:origin})},body:data===undefined?undefined:JSON.stringify(data)});
  const raw=Buffer.from(await r.arrayBuffer());let body=null;try{body=JSON.parse(raw);}catch{}return {status:r.status,body,raw,type:r.headers.get('content-type')||''};};
 const profile={nameUk:'Олена '+nonce,nameEn:'Olena '+nonce,bioUk:'Читаю натальні карти й допомагаю зрозуміти періоди. '.repeat(3),bioEn:'',practiceSince:2015,specialties:['jyotish'],languages:['uk'],offers:[{kind:'natal',priceUah:1900,priceUsd:89,days:5}]};
 const picture=(await sharp({create:{width:900,height:700,channels:3,background:'#224'}}).jpeg().toBuffer()).toString('base64');
 try{
  const expert=await user('expert','EXPERT'),other=await user('other','EXPERT'),member=await user('member','MEMBER'),admin=await user('admin','ADMIN');delete process.env.EXPERTS_MODE;
  await t.test('only the EXPERT role opens the cabinet, only an administrator reviews',async()=>{
   assert.equal((await call('/me')).status,401);assert.equal((await call('/me',member)).status,403);assert.equal((await call('/me',admin)).status,403);
   assert.equal((await call('/admin',expert)).status,403);assert.equal((await call('/me',expert)).body.profile,null);
   assert.ok((await call('/admin',admin)).body.waiting.includes(expert.email));
  });
  let slug,id,diploma;
  await t.test('fill, upload, submit',async()=>{
   assert.equal((await call('/me',expert,profile)).body.message,'consent');assert.equal((await call('/me',expert,{...profile,consent:true},'https://evil.example')).status,403);
   assert.equal((await call('/me',expert,{...profile,consent:true,bioUk:'Пишіть 0671234567'})).body.message,'contacts');
   const saved=(await call('/me',expert,{...profile,consent:true,status:'PUBLISHED',commissionPercent:0})).body;slug=saved.profile.slug;id=saved.profile.id;
   assert.equal(saved.profile.status,'DRAFT');assert.equal(saved.profile.commissionPercent,30,'the expert cannot set status or commission');
   assert.notEqual((await call('/me',other,{...profile,consent:true})).body.profile.slug,slug,'same name, different address');
   assert.equal((await call('/me/submit',expert,{})).body.message,'incomplete');
   assert.equal((await call('/me/photo',expert,{data:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>').toString('base64')})).status,400);
   assert.equal((await call('/me/photo',expert,{data:picture})).body.profile.hasPhoto,true);
   const d=(await call('/me/diplomas',expert,{title:'Астролог',school:'Fixture school',year:2018,data:picture})).body.profile.diplomas;diploma=d[0].id;assert.equal(d[0].status,'PENDING');
   assert.equal((await call('/me/diplomas/'+diploma+'/delete',other,{})).status,201);assert.equal(await prisma.expertDiploma.count({where:{id:diploma}}),1,'another expert cannot delete it');
   assert.equal((await call('/me/submit',expert,{})).body.profile.status,'SUBMITTED');
  });
  await t.test('review and publication; scans stay private',async()=>{
   for(const u of [undefined,member,expert,other])assert.notEqual((await call('/admin/diplomas/'+diploma+'/file',u)).status,200);
   const file=await call('/admin/diplomas/'+diploma+'/file',admin);assert.equal(file.status,200);assert.equal(file.type,'image/webp');
   assert.equal((await call('/admin/'+id,admin,{action:'publish'})).body.message,'verifyDiploma');
   assert.equal((await call('/admin/diplomas/'+diploma,admin,{status:'VERIFIED'})).body.updated,true);assert.equal((await call('/admin/'+id,admin,{action:'publish'})).status,201);
   for(const u of [undefined,member,admin])assert.equal((await call('',u)).status,404,'off');assert.equal((await call('/'+slug+'/photo')).status,404);assert.equal((await call('/menu')).body.open,false);
   process.env.EXPERTS_MODE='preview';assert.equal((await call('/'+slug)).status,404);assert.equal((await call('/'+slug,admin)).status,200);assert.equal((await call('/menu',member)).body.open,false);
   process.env.EXPERTS_MODE='live';const list=(await call('')).body.experts,mine=list.find(e=>e.slug===slug);assert.ok(mine);assert.equal(list.length>=1,true);assert.equal((await call('/menu')).body.open,true);
   const text=JSON.stringify(mine);for(const secret of [expert.email,expert.id,id,diploma,'commission','reviewNote'])assert.ok(!text.includes(secret),secret);
   assert.deepEqual(mine.diplomas,[{title:'Астролог',school:'Fixture school',year:2018}]);assert.equal((await call('/'+slug+'/photo')).type,'image/webp');
  });
  await t.test('Academy diplomas appear by themselves, revoked ones disappear',async()=>{
   const e=await prisma.academyEnrollment.create({data:{userId:expert.id,revision:LEVEL_I.revision}});
   const c=await prisma.academyCertificate.create({data:{id:'GA-JY-I-TEST-'+nonce,enrollmentId:e.id,displayName:'Fixture',deliveryEmail:expert.email,issuedAt:new Date(),pdf:new Uint8Array(1)}});
   assert.equal((await call('/'+slug)).body.expert.academy[0].id,c.id);await prisma.academyCertificate.update({where:{id:c.id},data:{revokedAt:new Date()}});assert.equal((await call('/'+slug)).body.expert.academy.length,0);
  });
  await t.test('later edits are flagged; pause, commission and role removal work',async()=>{
   await call('/me',expert,{...profile,practiceSince:2014});assert.equal((await call('/admin',admin)).body.profiles.find(p=>p.id===id).changed,true);
   await call('/admin/'+id,admin,{action:'confirm'});assert.equal((await call('/admin',admin)).body.profiles.find(p=>p.id===id).changed,false);
   await call('/admin/'+id,admin,{action:'share',commissionPercent:20});assert.equal((await call('/me',expert)).body.profile.commissionPercent,20);
   await prisma.user.update({where:{id:expert.id},data:{role:'MEMBER'}});assert.equal((await call('/'+slug)).status,404);assert.equal((await call('/'+slug+'/photo')).status,404);
   await prisma.user.update({where:{id:expert.id},data:{role:'EXPERT'}});assert.equal((await call('/me/pause',expert,{})).body.profile.status,'PAUSED');assert.equal((await call('/'+slug)).status,404);
   await prisma.user.delete({where:{id:expert.id}});assert.equal(await prisma.expertDiploma.count({where:{id:diploma}}),0);
  });
 }finally{await prisma.user.deleteMany({where:{id:{in:ids}}});await app.close();}
});
