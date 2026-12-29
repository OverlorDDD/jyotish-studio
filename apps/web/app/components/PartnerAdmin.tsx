'use client';
import {useCallback,useEffect,useState} from 'react';
import type {PortalLocale} from '../../lib/brand';
import {money} from '../../lib/billing-shop';
import {get,post} from '../../lib/consultations';
import type {Balance} from '../../lib/referrals';
type Partner={id:string;code:string;label:string;channel:string|null;email:string|null;commissionPercent:number;active:boolean;approvedAt:string|null;visits:number;people:number;balance:Balance[]};
export default function PartnerAdmin({locale}:{locale:PortalLocale}){
 const uk=locale==='uk',t=(a:string,b:string)=>uk?a:b,[data,setData]=useState<{mode:string;partners:Partner[]}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const load=useCallback(()=>get<{mode:string;partners:Partner[]}>('referrals/admin').then(setData),[]);useEffect(()=>{load().catch(e=>setError(String((e as Error).message)));},[load]);
 async function act(path:string,payload:unknown){setBusy(true);setError('');try{await post(path,payload);await load();return true;}catch(e){setError((e as Error).message==='amount'?t('Сума змінилася. Оновіть сторінку.','The amount changed. Reload the page.'):t('Не вдалося зберегти. Перевірте поля.','Could not save. Check the fields.'));return false;}finally{setBusy(false);}}
 const MODE:Record<string,string>=uk?{off:'вимкнено',preview:'перегляд, бачите лише ви',live:'відкрито для всіх'}:{off:'off',preview:'preview, administrators only',live:'live'};
 return <section className="as-role-panel" aria-label={t('Реферальна програма','Referral programme')}><h2>{t('Реферальна програма','Referral programme')}</h2>{error&&<p className="as-account-error" role="alert">{error}</p>}
  {data&&<><p>{t('Стан: ','State: ')}<strong>{MODE[data.mode]||data.mode}</strong></p>
   <form onSubmit={async e=>{e.preventDefault();const el=e.currentTarget,f=new FormData(el);if(await act('billing/admin/partners',{code:f.get('code'),label:f.get('label'),commissionPercent:Number(f.get('percent'))}))el.reset();}}><label>{t('Код','Code')} <input name="code" required pattern="[a-z0-9][a-z0-9\-]{2,29}" placeholder="olena"/></label> <label>{t('Ім’я','Name')} <input name="label" required minLength={2} maxLength={80}/></label> <label>% <input name="percent" type="number" min={0} max={50} defaultValue={15} required/></label> <button disabled={busy}>{t('Додати вручну','Add by hand')}</button></form>
   {data.partners.map(p=><details key={p.id} open={!p.approvedAt||p.balance.some(b=>b.availableMinor>0)}><summary><strong>{p.label}</strong> · {p.code} · {!p.approvedAt?t('чекає схвалення','waiting for approval'):p.active?p.commissionPercent+'%':t('призупинено','paused')} · {t('переходів ','visits ')}{p.visits} · {t('людей ','people ')}{p.people}</summary>
    <p>{[p.email,p.channel].filter(Boolean).join(' · ')}</p>
    <form onSubmit={e=>{e.preventDefault();void act('referrals/admin/'+p.id,{action:'approve',percent:Number(new FormData(e.currentTarget).get('percent'))});}}><label>% <input name="percent" type="number" min={0} max={50} defaultValue={p.commissionPercent} required/></label> <button disabled={busy}>{p.approvedAt?t('Зберегти відсоток','Save rate'):t('Схвалити','Approve')}</button> {p.approvedAt&&<button type="button" disabled={busy} onClick={()=>void act('referrals/admin/'+p.id,{action:p.active?'pause':'resume'})}>{p.active?t('Призупинити','Pause'):t('Відновити','Resume')}</button>}</form>
    {p.balance.length>0&&<ul>{p.balance.map(b=><li key={b.currency}>{t('Продажів ','Sales ')}{b.sales} · {t('очікує ','pending ')}{money(b.pendingMinor,b.currency,uk)} · {t('до виплати ','available ')}{money(b.availableMinor,b.currency,uk)} · {t('виплачено ','paid ')}{money(b.paidMinor,b.currency,uk)} {b.availableMinor>0&&<button type="button" disabled={busy} onClick={()=>void act('referrals/admin/'+p.id,{action:'payout',currency:b.currency,amountMinor:b.availableMinor})}>{t('Позначити виплаченим','Mark as paid')}</button>}</li>)}</ul>}</details>)}</>}</section>;
}
