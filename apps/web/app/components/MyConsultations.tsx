'use client';
import {useCallback,useEffect,useState} from 'react';
import Link from 'next/link';
import {money} from '../../lib/billing-shop';
import {nameOf,OFFERS,say} from '../../lib/experts';
import {birthText,day,get,post,savedPartner,type Consultation} from '../../lib/consultations';
import box from './ExpertCabinet.module.css';
type Item=Consultation&{mayCancel:boolean;mayPay:boolean;expert:{slug:string;nameUk:string;nameEn:string}};
export default function MyConsultations({locale}:{locale:'uk'|'en'}){
 const uk=locale==='uk',t=(a:string,b:string)=>uk?a:b,[data,setData]=useState<{termsVersion:string;items:Item[]}|null>(null),[terms,setTerms]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const load=useCallback(()=>get<{termsVersion:string;items:Item[]}>('consultations/mine').then(setData),[]);
 useEffect(()=>{
  const order=new URLSearchParams(location.search).get('order');let stop=false,tries=0,timer:ReturnType<typeof setTimeout>;
  // Back from the bank: ask until the payment is confirmed, then refresh the list.
  const wait=async()=>{const s=order&&/^[0-9a-f-]{36}$/i.test(order)?await get<{status:string}>('billing/orders/'+order).catch(()=>null):null;if(stop)return;await load().catch(()=>{});if(!stop&&s?.status==='CREATED'&&++tries<20)timer=setTimeout(wait,3000);};
  void wait();return()=>{stop=true;clearTimeout(timer);};
 },[load]);
 async function act(path:string,payload?:unknown){setBusy(true);setError('');try{await post(path,payload);await load();}catch{setError(t('Не вдалося. Оновіть сторінку й спробуйте ще раз.','That did not work. Reload the page and try again.'));}finally{setBusy(false);}}
 async function pay(id:string){setBusy(true);setError('');try{location.assign(String((await post('billing/consultations/'+id+'/pay',{acceptTerms:data?.termsVersion,partner:savedPartner()})).payUrl));}catch{setError(t('Не вдалося відкрити оплату. Гроші не списано.','We could not open the payment page. You have not been charged.'));setBusy(false);}}
 if(!data?.items.length)return null;
 const STATUS:Record<string,string>=uk?{REQUESTED:'Заявку отримано',PAID:'Чекаємо, поки експерт прийме замовлення',ACCEPTED:'Експерт готує відповідь',DELIVERED:'Відповідь готова',PROBLEM:'Ви повідомили про проблему, розбираємося',COMPLETED:'Завершено',CANCELLED:'Скасовано',REFUND_DUE:'Повертаємо гроші',REFUNDED:'Гроші повернено'}:{REQUESTED:'Request received',PAID:'Waiting for the expert to accept',ACCEPTED:'The expert is preparing your answer',DELIVERED:'Your answer is ready',PROBLEM:'You reported a problem, we are looking into it',COMPLETED:'Completed',CANCELLED:'Cancelled',REFUND_DUE:'Refund in progress',REFUNDED:'Refunded'};
 return <section className={box.box} id="consultations"><h2>{t('Мої консультації','My consultations')}</h2>
  {data.items.some(i=>i.mayPay)&&<label className={box.check}><input type="checkbox" checked={terms} onChange={e=>setTerms(e.target.checked)}/><span>{t('Я приймаю ','I accept the ')}<Link href={'/'+locale+'/offer'}>{t('умови купівлі та повернення','purchase and refund terms')}</Link></span></label>}
  {data.items.map(i=><details key={i.id} open={['DELIVERED','REQUESTED'].includes(i.status)}><summary><strong>{say(OFFERS[i.kind]?.name,uk)}</strong>, <Link href={'/'+locale+'/experts/'+i.expert.slug}>{nameOf(i.expert,uk)}</Link> · {day(i.createdAt,uk)} · {i.free?t('безкоштовно','free'):money(i.priceMinor,i.currency,uk)}</summary>
   <p className={box.status}>{STATUS[i.status]||i.status}{i.status==='ACCEPTED'&&i.dueAt?t(', до ',', due ')+day(i.dueAt,uk):''}</p>
   <p style={{whiteSpace:'pre-line'}}>{i.question}</p><p className={box.quiet}>{i.birth.map(b=>birthText(b,uk)).join(' · ')}</p>
   {i.answerText&&<div><h3>{t('Відповідь','Answer')}</h3><p style={{whiteSpace:'pre-line'}}>{i.answerText}</p></div>}
   {i.answerUrl&&<p><a href={i.answerUrl} target="_blank" rel="noopener noreferrer">{t('Відкрити запис або файл','Open the recording or file')}</a> <span className={box.quiet}>({new URL(i.answerUrl).hostname})</span></p>}
   {i.mayPay&&<button type="button" disabled={busy||!terms} onClick={()=>void pay(i.id)}>{t('Оплатити ','Pay ')}{money(i.priceMinor,i.currency,uk)}</button>}
   {(i.status==='DELIVERED'||i.status==='PROBLEM')&&<button type="button" disabled={busy} onClick={()=>void act('consultations/'+i.id+'/confirm')}>{t('Усе гаразд, завершити','All good, complete')}</button>}
   {i.mayCancel&&<button type="button" className={box.plain} disabled={busy} onClick={()=>void act('consultations/'+i.id+'/cancel')}>{i.status==='REQUESTED'?t('Скасувати заявку','Cancel request'):t('Експерт не вклався в строк, скасувати','The expert is late, cancel')}</button>}
   {i.status==='DELIVERED'&&<form onSubmit={e=>{e.preventDefault();void act('consultations/'+i.id+'/problem',{note:new FormData(e.currentTarget).get('note')});}}><label>{t('Щось не так? Напишіть протягом 3 днів після відповіді','Something wrong? Tell us within 3 days of the answer')}<input name="note" required minLength={10} maxLength={1000}/></label><button className={box.plain} disabled={busy}>{t('Повідомити про проблему','Report a problem')}</button></form>}
  </details>)}
  {error&&<p className={box.error} role="alert">{error}</p>}</section>;
}
