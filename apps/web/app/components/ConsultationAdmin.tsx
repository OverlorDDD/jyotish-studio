'use client';
import {useCallback,useEffect,useState} from 'react';
import type {PortalLocale} from '../../lib/brand';
import {money} from '../../lib/billing-shop';
import {OFFERS,say} from '../../lib/experts';
import {birthText,day,get,post,type Consultation} from '../../lib/consultations';
type Data={mode:string;items:(Consultation&{expertShareMinor:number;customer:{email:string};expert:{nameUk:string}})[];demand:{kind:string;currency:string;count:number;amountMinor:number}[];due:{expertProfileId:string;name:string;currency:string;count:number;amountMinor:number}[]};
export default function ConsultationAdmin({locale}:{locale:PortalLocale}){
 const uk=locale==='uk',t=(a:string,b:string)=>uk?a:b,[data,setData]=useState<Data|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const load=useCallback(()=>get<Data>('consultations/admin').then(setData),[]);useEffect(()=>{load().catch(e=>setError(String((e as Error).message)));},[load]);
 async function act(path:string,payload?:unknown){setBusy(true);setError('');try{await post('consultations/admin/'+path,payload);await load();}catch{setError(t('Не вдалося. Оновіть сторінку: стан міг змінитися.','That did not work. Reload the page, the state may have changed.'));}finally{setBusy(false);}}
 const MODE:Record<string,string>=uk?{off:'вимкнено',requests:'заявки без оплати',live:'з оплатою на сайті'}:{off:'off',requests:'requests without payment',live:'paid on the site'};
 const STATUS:Record<string,string>=uk?{REQUESTED:'заявка',PAID:'чекає експерта',ACCEPTED:'у роботі',DELIVERED:'надіслано',PROBLEM:'проблема',COMPLETED:'завершено',CANCELLED:'скасовано',REFUND_DUE:'поверніть гроші в кабінеті банку',REFUNDED:'гроші повернено'}:{REQUESTED:'request',PAID:'waiting for expert',ACCEPTED:'in progress',DELIVERED:'sent',PROBLEM:'problem',COMPLETED:'completed',CANCELLED:'cancelled',REFUND_DUE:'refund it in the bank cabinet',REFUNDED:'refunded'};
 return <section className="as-role-panel" aria-label={t('Консультації','Consultations')}><h2>{t('Консультації','Consultations')}</h2>{error&&<p className="as-account-error" role="alert">{error}</p>}
  {data&&<><p>{t('Режим: ','Mode: ')}<strong>{MODE[data.mode]||data.mode}</strong></p>
   {data.demand.length>0&&<><h3>{t('Попит за весь час','Demand, all time')}</h3><ul>{data.demand.map(d=><li key={d.kind+d.currency}>{say(OFFERS[d.kind]?.name,uk)}: {d.count} · {t('на суму ','worth ')}{money(d.amountMinor,d.currency,uk)}</li>)}</ul></>}
   {data.due.length>0&&<><h3>{t('Виплатити експертам','To pay experts')}</h3><p className="as-muted">{t('Сума до податків. Спершу виплатіть за договором, потім позначте.','Before tax. Pay under the contract first, then mark it.')}</p><ul>{data.due.map(d=><li key={d.expertProfileId+d.currency}>{d.name}: {money(d.amountMinor,d.currency,uk)} ({d.count}) <button type="button" disabled={busy} onClick={()=>void act('payout',d)}>{t('Позначити виплаченим','Mark as paid')}</button></li>)}</ul></>}
   {data.items.length?data.items.map(i=><details key={i.id} open={['PROBLEM','REFUND_DUE'].includes(i.status)}><summary>{day(i.createdAt,uk)} · {i.expert.nameUk} · {say(OFFERS[i.kind]?.name,uk)} · {i.free?t('безкоштовно','free'):money(i.priceMinor,i.currency,uk)} · <strong>{STATUS[i.status]}</strong></summary>
    <p>{i.customer.email}</p><p style={{whiteSpace:'pre-line'}}>{i.question}</p><p className="as-muted">{i.birth.map(b=>birthText(b,uk)).join(' · ')}</p>{i.problemNote&&<p className="as-account-error">{i.problemNote}</p>}{i.answerText&&<p style={{whiteSpace:'pre-line'}}>{i.answerText}</p>}{i.answerUrl&&<p><a href={i.answerUrl} target="_blank" rel="noopener noreferrer">{i.answerUrl}</a></p>}
    {i.status==='REQUESTED'&&<button type="button" disabled={busy} onClick={()=>void act(i.id+'/free')}>{t('Передати експерту безкоштовно','Pass to the expert for free')}</button>} {i.status==='PROBLEM'&&<button type="button" disabled={busy} onClick={()=>void act(i.id+'/resolve',{action:'complete'})}>{t('Відповідь зараховано','Accept the answer')}</button>} {['PAID','ACCEPTED','PROBLEM'].includes(i.status)&&<button type="button" disabled={busy} onClick={()=>void act(i.id+'/resolve',{action:'refund'})}>{t('Скасувати й повернути гроші','Cancel and refund')}</button>}
   </details>):<p className="as-muted">{t('Заявок ще не було.','No requests yet.')}</p>}</>}</section>;
}
