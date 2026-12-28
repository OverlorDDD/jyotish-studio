/** plata by mono adapter. Contract: https://api.monobank.ua/docs/acquiring.html */
import {createPublicKey,verify} from 'node:crypto';
const API='https://api.monobank.ua/api/merchant/';
export type InvoiceRequest={orderId:string;amountMinor:number;ccy:number;title:string;redirectUrl:string;webHookUrl:string};
export interface PaymentGateway{
 create(token:string,input:InvoiceRequest):Promise<{invoiceId:string;pageUrl:string}>;
 status(token:string,invoiceId:string):Promise<unknown>;
 verified(token:string,raw:Buffer,signature:string|undefined):Promise<boolean>;
}
export const PAYMENT_GATEWAY=Symbol('PAYMENT_GATEWAY');
/** The key is base64 of a PEM public key; the signature is base64 ECDSA-SHA256 (DER) over the exact body bytes. */
export function signatureMatches(keyBase64:string,raw:Buffer,signature:string){
 try{return verify('sha256',raw,createPublicKey(Buffer.from(keyBase64,'base64').toString('utf8')),Buffer.from(signature,'base64'));}
 catch{return false;}
}
export class MonoGateway implements PaymentGateway{
 private key:string|null=null;
 private refreshedAt=0;
 private async call(token:string,path:string,body?:unknown){
  const response=await fetch(API+path,{method:body?'POST':'GET',headers:{'X-Token':token,...(body?{'Content-Type':'application/json'}:{})},
   body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(12_000)});
  // Never log or return the provider body: it can echo account details.
  if(!response.ok)throw new Error('Payment provider HTTP '+response.status);
  return await response.json() as Record<string,unknown>;
 }
 async create(token:string,input:InvoiceRequest){
  const result=await this.call(token,'invoice/create',{amount:input.amountMinor,ccy:input.ccy,redirectUrl:input.redirectUrl,webHookUrl:input.webHookUrl,validity:86400,
   merchantPaymInfo:{reference:input.orderId,destination:input.title,
    basketOrder:[{name:input.title,qty:1,sum:input.amountMinor,total:input.amountMinor,unit:'шт.',code:input.orderId}]}});
  const {invoiceId,pageUrl}=result;
  if(typeof invoiceId!=='string'||typeof pageUrl!=='string'||!pageUrl.startsWith('https://'))throw new Error('Unexpected payment provider reply');
  return {invoiceId,pageUrl};
 }
 status(token:string,invoiceId:string){return this.call(token,'invoice/status?invoiceId='+encodeURIComponent(invoiceId));}
 private async loadKey(token:string){const {key}=await this.call(token,'pubkey');if(typeof key!=='string')throw new Error('Missing provider key');this.key=key;this.refreshedAt=Date.now();return key;}
 async verified(token:string,raw:Buffer,signature:string|undefined){
  if(!signature||signature.length>400)return false;
  const key=this.key??await this.loadKey(token);
  if(signatureMatches(key,raw,signature))return true;
  // The bank may rotate its key. Refresh at most once a minute, so forged calls cannot flood the bank.
  if(Date.now()-this.refreshedAt<60_000)return false;
  return signatureMatches(await this.loadKey(token),raw,signature);
 }
}
