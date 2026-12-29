import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {applyEvent,billingConfig,commission,normalizePartner,parseEvent,product,PRODUCTS,quote} from '../apps/api/src/billing-domain.ts';
import {MonoGateway,signatureMatches} from '../apps/api/src/billing-mono.ts';
import {LEVELS,BUNDLE_CODE,money} from '../apps/web/lib/billing-shop.ts';
import {LEVEL_I} from '../apps/api/src/academy-courses.ts';
const full={BILLING_MODE:'live',MONO_ACQUIRING_TOKEN:'t',NEXT_PUBLIC_SITE_URL:'https://galaxiora.com',BILLING_SELLER_NAME:'n',BILLING_SELLER_TAX_ID:'1',BILLING_SELLER_ADDRESS:'a',BILLING_SELLER_EMAIL:'e'};
test('the shop is closed by default and never takes money without a token or seller details',()=>{
 assert.equal(billingConfig({}).mode,'off');assert.equal(billingConfig({BILLING_MODE:'LIVE'}).mode,'off');
 assert.equal(billingConfig(full).ready,true);
 for(const key of Object.keys(full).filter(k=>k!=='BILLING_MODE'))assert.equal(billingConfig({...full,[key]:' '}).ready,false,key);
 assert.equal(billingConfig({...full,BILLING_MODE:'off'}).ready,false);
 assert.deepEqual(billingConfig(full).currencies,['UAH']);
});
test('Level I is never sold; the bundle opens exactly II–V and is cheaper than its parts',()=>{
 assert.ok(!PRODUCTS.some(p=>p.grants.includes('course:'+LEVEL_I.slug)));
 const all=product(BUNDLE_CODE),single=PRODUCTS.filter(p=>!p.bundle&&p.code!=='natal-report');
 assert.deepEqual([...all.grants].sort(),single.flatMap(p=>p.grants).sort());
 for(const c of ['UAH','USD'])assert.ok(all.price[c]<single.reduce((n,p)=>n+p.price[c],0));
 assert.deepEqual(LEVELS.map(l=>[l.code,'course:'+l.slug]),single.map(p=>[p.code,p.grants[0]]));
});
test('owned courses are not sold twice and a bundle deducts paid levels only',()=>{
 const ii=product('course-ii'),all=product('course-all'),owned=new Set(ii.grants);
 assert.equal(quote(ii,'UAH',owned,[]).owned,true);
 assert.deepEqual(quote(all,'UAH',owned,[{productCode:'course-ii',currency:'UAH',amountMinor:69000}]),{owned:false,amountMinor:221000,creditMinor:69000});
 assert.equal(quote(all,'UAH',owned,[]).creditMinor,0,'a gift gives no money credit');
 assert.equal(quote(all,'USD',owned,[{productCode:'course-ii',currency:'UAH',amountMinor:69000}]).creditMinor,0,'currencies are not mixed');
 assert.equal(quote(all,'UAH',new Set(all.grants),[]).owned,true);
});
const at=s=>new Date('2027-01-01T00:00:0'+s+'Z');
const order={status:'CREATED',amountMinor:69000,currency:'UAH',providerModifiedAt:null},event={invoiceId:'inv1',status:'success',amount:69000,ccy:980,modifiedAt:at(2)};
test('only a matching success opens a course; repeats, old and foreign events change nothing',()=>{
 assert.equal(applyEvent(order,event),'PAID');
 assert.equal(applyEvent(order,{...event,amount:1}),null);assert.equal(applyEvent(order,{...event,ccy:840}),null);
 for(const status of ['created','processing','hold','anything'])assert.equal(applyEvent(order,{...event,status}),null);
 const paid={...order,status:'PAID',providerModifiedAt:at(2)};
 assert.equal(applyEvent(paid,event),null);assert.equal(applyEvent(paid,{...event,status:'failure',modifiedAt:at(3)}),null);
 assert.equal(applyEvent(paid,{...event,status:'reversed',modifiedAt:at(1)}),null,'older than the last event');
 assert.equal(applyEvent(paid,{...event,status:'reversed',modifiedAt:at(3)}),'REFUNDED');
 assert.equal(applyEvent({...paid,status:'REFUNDED'},{...event,modifiedAt:at(4)}),null,'a refund is final');
 assert.equal(applyEvent({...order,status:'FAILED'},event),'PAID','a card retry on the same invoice may still succeed');
});
test('malformed events are rejected',()=>{
 assert.equal(parseEvent(null),null);assert.equal(parseEvent({invoiceId:'inv1',status:'success',amount:'69000',ccy:980,modifiedDate:'2027-01-01T00:00:00Z'}),null);
 assert.equal(parseEvent({invoiceId:'inv1',status:'success',amount:1,ccy:980}),null);
 assert.equal(parseEvent({invoiceId:'inv1',status:'success',amount:1,ccy:980,modifiedDate:'2027-01-01T00:00:00Z'}).status,'success');
});
test('bank signature covers the exact bytes and survives a key rotation',async()=>{
 const pair=()=>{const k=generateKeyPairSync('ec',{namedCurve:'prime256v1'});return {priv:k.privateKey,key:Buffer.from(k.publicKey.export({type:'spki',format:'pem'})).toString('base64')};};
 const a=pair(),b=pair(),raw=Buffer.from('{"invoiceId":"inv1", "amount":69000}'),sig=k=>sign('sha256',raw,k.priv).toString('base64');
 assert.equal(signatureMatches(a.key,raw,sig(a)),true);
 assert.equal(signatureMatches(a.key,Buffer.from(JSON.stringify(JSON.parse(raw))),sig(a)),false);
 assert.equal(signatureMatches(b.key,raw,sig(a)),false);assert.equal(signatureMatches('junk',raw,'junk'),false);
 const real=globalThis.fetch;let served=a.key,calls=0;globalThis.fetch=async()=>{calls++;return new Response(JSON.stringify({key:served}));};
 try{
  const g=new MonoGateway();assert.equal(await g.verified('t',raw,undefined),false);assert.equal(calls,0);
  assert.equal(await g.verified('t',raw,sig(a)),true);assert.equal(calls,1);
  assert.equal(await g.verified('t',raw,sig(b)),false);assert.equal(calls,1,'forged calls cannot flood the bank');
  g.refreshedAt=0;served=b.key;assert.equal(await g.verified('t',raw,sig(b)),true);assert.equal(calls,2);
 }finally{globalThis.fetch=real;}
});
test('partner codes, commission and price labels',()=>{
 assert.equal(normalizePartner(' Olena '),'olena');for(const x of ['ab','-abc','a b c','<x>',5,null])assert.equal(normalizePartner(x),null);
 assert.equal(commission(69000,15),10350);assert.equal(commission(999,15),149);
 assert.match(money(69000,'UAH',true),/690/);assert.equal(money(3900,'USD',false),'$39');
});
test('the migration only adds tables and the bank signs raw bytes',()=>{
 const sql=readFileSync('apps/api/prisma/migrations/20261228170000_billing_core/migration.sql','utf8');
 assert.doesNotMatch(sql,/DROP|DELETE FROM|TRUNCATE|UPDATE "/);
 for(const m of sql.matchAll(/ALTER TABLE "(\w+)"/g))assert.match(m[1],/^Billing/);
 assert.match(readFileSync('apps/api/src/main.ts','utf8'),/rawBody:true/);
});
