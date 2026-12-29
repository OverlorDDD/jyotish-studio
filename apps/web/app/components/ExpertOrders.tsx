'use client';
import {useCallback,useEffect,useState} from 'react';
import {money} from '../../lib/billing-shop';
import {OFFERS,say} from '../../lib/experts';
import {birthText,day,get,post,type Consultation} from '../../lib/consultations';
import box from './ExpertCabinet.module.css';
type Data={waiting:number;items:(Consultation&{expertShareMinor:number;expertPaidAt:string|null})[]};
export default function ExpertOrders({locale}:{locale:'uk'|'en'}){
 const uk=locale==='uk',t=(a:string,b:string)=>uk?a:b,[data,setData]=useState<Data|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const load=useCallback(()=>get<Data>('consultations/expert').then(setData),[]);useEffect(()=>{load().catch(()=>{});},[load]);
 async function act(path:string,payload?:unknown){setBusy(true);setError('');try{await post('consultations/'+path,payload);await load();}
  catch(e){const code=(e as Error).message;setError(code==='link'?t('Посилання має вести на YouTube, Google Drive, Dropbox, Loom або Vimeo.','Use a YouTube, Google Drive, Dropbox, Loom or Vimeo link.'):code==='answer'?t('Напишіть відповідь щонайменше на 200 знаків або додайте посилання на запис.','Write at least 200 characters or add a link to a recording.'):t('Не вдалося. Оновіть сторінку й спробуйте ще раз.','That did not work. Reload the page and try again.'));}finally{setBusy(false);}}
 if(!data)return null;
 const STATUS:Record<string,string>=uk?{PAID:'нове, прийміть протягом 24 годин',ACCEPTED:'у роботі',DELIVERED:'надіслано, клієнт має 3 дні на перевірку',PROBLEM:'клієнт повідомив про проблему',COMPLETED:'завершено'}:{PAID:'new, accept within 24 hours',ACCEPTED:'in progress',DELIVERED:'sent, the client has 3 days to check',PROBLEM:'the client reported a problem',COMPLETED:'completed'};
 return <section className={box.box}><h2>{t('Мої замовлення','My orders')}</h2>
  {data.waiting>0&&<p>{t('Заявок, які ще не оплачено: ','Requests not paid yet: ')}{data.waiting}</p>}
  {!data.items.length&&<p className={box.quiet}>{t('Нових замовлень поки немає.','No orders yet.')}</p>}
  {data.items.map(i=><details key={i.id} open={['PAID','ACCEPTED','PROBLEM'].includes(i.status)}><summary><strong>{say(OFFERS[i.kind]?.name,uk)}</strong> · {STATUS[i.status]}{i.status==='ACCEPTED'&&i.dueAt?t(', до ',', due ')+day(i.dueAt,uk):''} · {i.free?t('безкоштовна проба','free trial'):t('ваша частка ','your share ')+money(i.expertShareMinor,i.currency,uk)}{i.expertPaidAt?t(', виплачено',', paid out'):''}</summary>
   <p style={{whiteSpace:'pre-line'}}>{i.question}</p><p>{i.birth.map(b=>birthText(b,uk)).join(' · ')}</p>{i.problemNote&&<p className={box.error}>{i.problemNote}</p>}
   {i.status==='PAID'&&<button type="button" disabled={busy} onClick={()=>void act(i.id+'/accept')}>{t('Прийняти','Accept')}</button>}
   {(i.status==='PAID'||i.status==='ACCEPTED')&&<button type="button" className={box.plain} disabled={busy} onClick={()=>void act(i.id+'/decline')}>{t('Не можу виконати','I cannot take this')}</button>}
   {(i.status==='ACCEPTED'||i.status==='PROBLEM')&&<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void act(i.id+'/deliver',{answerText:f.get('text'),answerUrl:f.get('url')});}}>
    <label>{t('Відповідь','Answer')}<textarea name="text" maxLength={20000} defaultValue={i.answerText||''}/></label><label>{t('Посилання на відео, аудіо або PDF, доступне за посиланням','Link to a video, audio or PDF that anyone with the link can open')}<input name="url" type="url" maxLength={500} defaultValue={i.answerUrl||''}/></label>
    <p className={box.quiet}>{t('Без прогнозів про хвороби, смерть, вагітність, суди й вкладення грошей.','No predictions about illness, death, pregnancy, court cases or investments.')}</p><button disabled={busy}>{t('Надіслати клієнту','Send to client')}</button></form>}
  </details>)}{error&&<p className={box.error} role="alert">{error}</p>}</section>;
}
