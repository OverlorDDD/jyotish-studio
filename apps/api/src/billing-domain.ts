/** Pure rules of the shop: what is sold, for how much, and what a payment event changes.
 * No database, network or framework here. Prices live only on the server. */
import {REPORT_ENTITLEMENT,REPORT_PRODUCT} from './natal-report-domain.ts';
import {LEVEL_II,LEVEL_III,LEVEL_IV,LEVEL_V} from './academy-courses.ts';
export type Currency='UAH'|'USD';
export type Product={code:string;grants:readonly string[];price:Readonly<Record<Currency,number>>;bundle?:boolean};
const courseKey=(slug:string)=>'course:'+slug;
export const PRODUCTS:readonly Product[]=[
 {code:'course-ii',grants:[courseKey(LEVEL_II.slug)],price:{UAH:69000,USD:3900}},
 {code:'course-iii',grants:[courseKey(LEVEL_III.slug)],price:{UAH:89000,USD:4900}},
 {code:'course-iv',grants:[courseKey(LEVEL_IV.slug)],price:{UAH:89000,USD:4900}},
 {code:'course-v',grants:[courseKey(LEVEL_V.slug)],price:{UAH:119000,USD:6900}},
 {code:'course-all',grants:[LEVEL_II,LEVEL_III,LEVEL_IV,LEVEL_V].map(c=>courseKey(c.slug)),price:{UAH:290000,USD:14900},bundle:true},
 {code:REPORT_PRODUCT,grants:[REPORT_ENTITLEMENT],price:{UAH:24900,USD:1200}}
];
export const CCY:Readonly<Record<Currency,number>>={UAH:980,USD:840};
export const TERMS_VERSION='2026-12-29';
export const product=(code:unknown)=>PRODUCTS.find(p=>p.code===code)??null;
export const courseEntitlement=courseKey;

/** off: nobody sees the shop. preview: only an administrator. live: everyone. Anything else is off. */
export type BillingMode='off'|'preview'|'live';
export type Seller={name:string;taxId:string;address:string;email:string};
type Env=Record<string,string|undefined>;
export function billingConfig(env:Env){
 const raw=env.BILLING_MODE,mode:BillingMode=raw==='live'||raw==='preview'?raw:'off';
 const seller:Seller={name:env.BILLING_SELLER_NAME?.trim()||'',taxId:env.BILLING_SELLER_TAX_ID?.trim()||'',
  address:env.BILLING_SELLER_ADDRESS?.trim()||'',email:env.BILLING_SELLER_EMAIL?.trim()||''};
 const listed=(env.BILLING_CURRENCIES||'UAH').split(',').map(x=>x.trim());
 const currencies=(['UAH','USD'] as const).filter(c=>listed.includes(c));
 const token=env.MONO_ACQUIRING_TOKEN?.trim()||'',origin=env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/,'')||'';
 // Money is accepted only when the buyer can see who sells and the bank can call us back.
 const missing=[!token&&'MONO_ACQUIRING_TOKEN',!/^https:\/\/[^/]+$/.test(origin)&&'NEXT_PUBLIC_SITE_URL',
  ...(['name','taxId','address','email'] as const).map(k=>!seller[k]&&'seller.'+k),!currencies.length&&'BILLING_CURRENCIES'].filter((x):x is string=>Boolean(x));
 return {mode,seller,currencies,token,origin,missing,ready:mode!=='off'&&missing.length===0};
}

/** Price for this account. A bundle deducts what the buyer already paid for its parts; owned items are not sold twice. */
export function quote(item:Product,currency:Currency,owned:ReadonlySet<string>,paid:readonly {productCode:string;currency:string;amountMinor:number}[]){
 if(item.grants.every(g=>owned.has(g)))return {owned:true as const};
 const full=item.price[currency];
 if(!item.bundle)return {owned:false as const,amountMinor:full,creditMinor:0};
 const credit=paid.filter(o=>{const p=product(o.productCode);return o.currency===currency&&p&&!p.bundle&&p.grants.every(g=>item.grants.includes(g)&&owned.has(g));})
  .reduce((n,o)=>n+o.amountMinor,0);
 // A bank invoice needs a positive amount, so credit never covers the whole price.
 const creditMinor=Math.min(credit,full-100);
 return {owned:false as const,amountMinor:full-creditMinor,creditMinor};
}
export const PARTNER_CODE=/^[a-z0-9][a-z0-9-]{2,29}$/;
export const normalizePartner=(v:unknown)=>{const s=typeof v==='string'?v.trim().toLowerCase():'';return PARTNER_CODE.test(s)?s:null;};
export const commission=(amountMinor:number,percent:number)=>Math.floor(amountMinor*percent/100);

export type PaymentEvent={invoiceId:string;status:string;amount:number;ccy:number;modifiedAt:Date};
export function parseEvent(value:unknown):PaymentEvent|null{
 if(!value||typeof value!=='object')return null;
 const v=value as Record<string,unknown>,modifiedAt=new Date(String(v.modifiedDate??v.createdDate??''));
 if(typeof v.invoiceId!=='string'||!/^[\w-]{4,80}$/.test(v.invoiceId)||typeof v.status!=='string'||!Number.isSafeInteger(v.amount)||!Number.isSafeInteger(v.ccy)||Number.isNaN(modifiedAt.getTime()))return null;
 return {invoiceId:v.invoiceId,status:v.status,amount:v.amount as number,ccy:v.ccy as number,modifiedAt};
}
export type OrderState={status:'CREATED'|'PAID'|'FAILED'|'REFUNDED';amountMinor:number;currency:string;providerModifiedAt:Date|null};
/** Next order status, or null when the event changes nothing.
 * Events may repeat and arrive out of order: older ones are ignored, and a refund is final. */
export function applyEvent(order:OrderState,event:PaymentEvent):'PAID'|'FAILED'|'REFUNDED'|null{
 if(event.amount!==order.amountMinor||event.ccy!==CCY[order.currency as Currency])return null;
 if(order.providerModifiedAt&&event.modifiedAt.getTime()<order.providerModifiedAt.getTime())return null;
 if(order.status==='REFUNDED')return null;
 if(event.status==='reversed')return 'REFUNDED';
 if(event.status==='success')return order.status==='PAID'?null:'PAID';
 if((event.status==='failure'||event.status==='expired')&&order.status==='CREATED')return 'FAILED';
 return null;
}
