'use client';
import {useEffect} from 'react';
import {usePathname} from 'next/navigation';
import {partnerCode} from '../../lib/billing-shop';
import {PARTNER_KEY,post} from '../../lib/consultations';
/** Remembers a partner link for this browser tab only. After sign-in the account itself remembers the partner. */
export default function ReferralCapture(){
 const pathname=usePathname();
 useEffect(()=>{
  try{
   const code=partnerCode(new URLSearchParams(location.search).get('ref'));
   if(code&&sessionStorage.getItem(PARTNER_KEY)!==code){sessionStorage.setItem(PARTNER_KEY,code);sessionStorage.removeItem(PARTNER_KEY+'-bound');void post('referrals/visit',{code}).catch(()=>{});}
   const kept=partnerCode(sessionStorage.getItem(PARTNER_KEY));if(!kept||sessionStorage.getItem(PARTNER_KEY+'-bound'))return;
   void post('referrals/claim',{code:kept}).then(r=>{if(r.bound)sessionStorage.setItem(PARTNER_KEY+'-bound','1');}).catch(()=>{});
  }catch{/* Storage is blocked: the link still works on the page it opened. */}
 },[pathname]);
 return null;
}
