import {normalizePartner} from './billing-domain.ts';
export type ReferralsMode='off'|'preview'|'live';
export const referralsMode=(env:Record<string,string|undefined>):ReferralsMode=>env.REFERRALS_MODE==='live'||env.REFERRALS_MODE==='preview'?env.REFERRALS_MODE:'off';
export const DEFAULT_PERCENT=15,BIND_DAYS=60,HOLD_DAYS=14,DAY=86_400_000;
export type Sale={currency:string;partnerCommissionMinor:number;paidAt:Date|null};
/** Pending until the refund window ends, then available. Payouts reduce it; a refund after a payout may leave a minus. */
export function balance(sales:readonly Sale[],payouts:readonly {currency:string;amountMinor:number}[],now=new Date()){
 const edge=now.getTime()-HOLD_DAYS*DAY;
 return [...new Set([...sales,...payouts].map(x=>x.currency))].sort().map(currency=>{
  const mine=sales.filter(s=>s.currency===currency),sum=(rows:readonly Sale[])=>rows.reduce((n,s)=>n+s.partnerCommissionMinor,0);
  const paidMinor=payouts.filter(p=>p.currency===currency).reduce((n,p)=>n+p.amountMinor,0);
  return {currency,sales:mine.length,pendingMinor:sum(mine.filter(s=>!s.paidAt||s.paidAt.getTime()>edge)),availableMinor:sum(mine.filter(s=>s.paidAt&&s.paidAt.getTime()<=edge))-paidMinor,paidMinor};
 });
}
export function parseApplication(raw:unknown){
 const v=(raw&&typeof raw==='object'?raw:{}) as Record<string,unknown>,clean=(x:unknown)=>typeof x==='string'?x.trim():'';
 const code=normalizePartner(v.code),label=clean(v.label),channel=clean(v.channel);
 if(!code||label.length<2||label.length>80||channel.length<5||channel.length>300||/[<>\u0000-\u001f]/.test(label+channel)||v.acceptRules!==true)return null;
 return {code,label,channel};
}
