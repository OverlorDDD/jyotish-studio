import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {clientMayCancel,ConsultationInputError,consultationsMode,expertShare,parseAnswer,parseRequest} from '../apps/api/src/consultations-domain.ts';
import {balance,parseApplication,referralsMode} from '../apps/api/src/referrals-domain.ts';
const now=new Date('2027-01-20T12:00:00Z'),ago=h=>new Date(now.getTime()-h*3600_000);
const code=(fn,want)=>assert.throws(fn,e=>e instanceof ConsultationInputError&&e.code===want,want);
test('without a ready shop paid consultations fall back to free requests',()=>{
 assert.equal(consultationsMode({},true),'off');assert.equal(consultationsMode({CONSULTATIONS_MODE:'LIVE'},true),'off');
 assert.equal(consultationsMode({CONSULTATIONS_MODE:'live'},false),'requests');assert.equal(consultationsMode({CONSULTATIONS_MODE:'live'},true),'live');assert.equal(consultationsMode({CONSULTATIONS_MODE:'requests'},true),'requests');
 assert.equal(referralsMode({REFERRALS_MODE:'1'}),'off');
});
const req={kind:'natal',question:'Чи варто змінювати роботу цього року?',birth:{date:'1990-02-28',time:'',place:'Київ, Україна'},consent:true,adult:true,locale:'uk'};
test('requests need consent, a real date and both people for compatibility',()=>{
 const ok=parseRequest(req,now);assert.equal(ok.currency,'UAH');assert.equal(ok.birth[0].time,null);assert.equal(parseRequest({...req,locale:'en'},now).currency,'USD');
 for(const x of [{consent:'on'},{adult:false}])code(()=>parseRequest({...req,...x},now),'consent');code(()=>parseRequest({...req,question:'коротко'},now),'question');
 for(const b of [{date:'1990-02-30'},{date:'2030-01-01'},{time:'25:00'},{place:''}])code(()=>parseRequest({...req,birth:{...req.birth,...b}},now),'birth');
 code(()=>parseRequest({...req,kind:'compatibility'},now),'birth');assert.equal(parseRequest({...req,kind:'compatibility',second:req.birth},now).birth.length,2);
});
test('answers carry text or a link to a known service',()=>{
 assert.equal(parseAnswer({answerText:'я'.repeat(200)}).answerUrl,null);assert.ok(parseAnswer({answerUrl:'https://drive.google.com/file/d/1/view'}).answerUrl);
 code(()=>parseAnswer({answerText:'коротко'}),'answer');for(const answerUrl of ['http://youtu.be/x','https://evil-youtube.com/x','https://youtube.com.evil.example/x','javascript:alert(1)','https://a@youtube.com/x'])code(()=>parseAnswer({answerUrl}),'link');
});
test('the client cancels a paid order alone only when the expert is late',()=>{
 const c=(status,startedAt,dueAt)=>clientMayCancel({status,startedAt,dueAt},now);
 assert.equal(c('REQUESTED',null,null),true);assert.equal(c('PAID',ago(23),null),false);assert.equal(c('PAID',ago(25),null),true);assert.equal(c('ACCEPTED',ago(99),ago(-1)),false);assert.equal(c('ACCEPTED',ago(99),ago(1)),true);for(const s of ['DELIVERED','COMPLETED','REFUNDED'])assert.equal(c(s,ago(99),ago(99)),false);
});
test('shares add up to the price',()=>{assert.equal(expertShare(150000,30),105000);assert.equal(expertShare(9999,30)+Math.floor(9999*.3),9999);});
test('partner balance: hold, payouts, currencies, and a minus after a late refund',()=>{
 const d=n=>ago(24*n),b=balance([{currency:'UAH',partnerCommissionMinor:100,paidAt:d(20)},{currency:'UAH',partnerCommissionMinor:50,paidAt:d(3)},{currency:'USD',partnerCommissionMinor:7,paidAt:d(15)}],[{currency:'UAH',amountMinor:30}],now);
 assert.deepEqual(b,[{currency:'UAH',sales:2,pendingMinor:50,availableMinor:70,paidMinor:30},{currency:'USD',sales:1,pendingMinor:0,availableMinor:7,paidMinor:0}]);
 assert.equal(balance([],[{currency:'UAH',amountMinor:30}],now)[0].availableMinor,-30);
});
test('applications are validated and the migration only adds',()=>{
 assert.ok(parseApplication({code:'olena',label:'Олена',channel:'Instagram olena',acceptRules:true}));for(const x of [{acceptRules:false},{code:'я'},{label:'<b>'},{channel:'x'}])assert.equal(parseApplication({code:'olena',label:'Олена',channel:'Instagram olena',acceptRules:true,...x}),null);
 assert.doesNotMatch(readFileSync('apps/api/prisma/migrations/20261229120000_consultations_referrals/migration.sql','utf8'),/DROP|TRUNCATE|DELETE FROM|SET NOT NULL/);
});
