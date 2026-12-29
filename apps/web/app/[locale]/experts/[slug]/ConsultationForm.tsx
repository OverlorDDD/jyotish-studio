'use client';
import {useState,type FormEvent} from 'react';
import Link from 'next/link';
import {money} from '../../../../lib/billing-shop';
import {OFFERS,say,type Offer} from '../../../../lib/experts';
import {post} from '../../../../lib/consultations';
import box from '../../../components/ExpertCabinet.module.css';
export default function ConsultationForm({locale,slug,offers,mode,signedIn}:{locale:'uk'|'en';slug:string;offers:Offer[];mode:'requests'|'live';signedIn:boolean}){
 const uk=locale==='uk',t=(a:string,b:string)=>uk?a:b,[kind,setKind]=useState(offers[0]?.kind||''),[busy,setBusy]=useState(false),[done,setDone]=useState(false),[error,setError]=useState('');
 const WRONG:Record<string,string>={question:t('Опишіть запитання докладніше: від 20 до 2000 знаків.','Please describe your question in 20 to 2000 characters.'),birth:t('Перевірте дату, час і місце народження.','Check the birth date, time and place.'),consent:t('Поставте обидві позначки.','Please tick both boxes.'),daily:t('Сьогодні ви вже залишили 5 заявок. Спробуйте завтра.','You have already sent 5 requests today. Please try tomorrow.'),self:t('Не можна замовити консультацію в себе.','You cannot order from yourself.'),offer:t('Ця консультація вже недоступна. Оновіть сторінку.','This consultation is no longer available. Please reload the page.')};
 if(!signedIn)return <section className={box.box} id="order"><h2>{t('Замовити консультацію','Order a consultation')}</h2><p>{t('Увійдіть в акаунт: туди прийде відповідь експерта.','Sign in first: the answer will arrive in your account.')}</p><Link href={'/'+locale+'/account'}>{t('Увійти або зареєструватися','Sign in or register')}</Link></section>;
 if(done)return <section className={box.box} id="order" role="status"><h2>{t('Заявку отримано','Request received')}</h2><p>{mode==='live'?t('Залишилося оплатити її в кабінеті. Після оплати експерт прийме замовлення протягом доби.','The last step is payment in your account. After that the expert accepts the order within a day.'):t('Платити зараз не треба. Ми напишемо, коли експерт зможе взяти вашу заявку.','There is nothing to pay now. We will write when the expert can take your request.')}</p><Link href={'/'+locale+'/account#consultations'}>{t('Мої консультації','My consultations')}</Link></section>;
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget),birth=(p:string)=>({date:f.get(p+'date'),time:f.get(p+'time')||null,place:f.get(p+'place')});setBusy(true);setError('');
  try{await post('consultations',{expert:slug,kind,locale,question:f.get('question'),birth:birth(''),...(kind==='compatibility'?{second:birth('second-')}:{}),consent:f.get('consent')==='on',adult:f.get('adult')==='on'});setDone(true);}
  catch(x){setError(WRONG[(x as Error).message]||t('Не вдалося надіслати. Спробуйте ще раз.','We could not send this. Please try again.'));}finally{setBusy(false);}
 }
 const person=(p:string,title:string)=><fieldset><legend>{title}</legend><div className={box.offer}><label>{t('Дата','Date')}<input name={p+'date'} type="date" required min="1900-01-01"/></label><label>{t('Час, якщо знаєте','Time, if known')}<input name={p+'time'} type="time"/></label></div><label>{t('Місто й країна','City and country')}<input name={p+'place'} required minLength={2} maxLength={120}/></label></fieldset>;
 return <section className={box.box} id="order"><h2>{mode==='live'?t('Замовити консультацію','Order a consultation'):t('Залишити заявку','Send a request')}</h2>
  {mode==='requests'&&<p className={box.status}>{t('Заявка безкоштовна й ні до чого не зобов’язує. Оплату ще не відкрито.','A request is free and does not commit you to anything. Payments are not open yet.')}</p>}
  <form onSubmit={e=>void submit(e)}>
   <fieldset><legend>{t('Що потрібно','What you need')}</legend>{offers.map(o=><label key={o.kind} className={box.check}><input type="radio" name="kind" checked={kind===o.kind} onChange={()=>setKind(o.kind)}/>{say(OFFERS[o.kind]?.name,uk)}, {money((uk?o.priceUah:o.priceUsd)*100,uk?'UAH':'USD',uk)}</label>)}</fieldset>
   <label>{t('Ваше запитання','Your question')}<textarea name="question" required minLength={20} maxLength={2000}/></label>
   {person('',kind==='compatibility'?t('Перша людина','First person'):t('Дані народження','Birth details'))}{kind==='compatibility'&&person('second-',t('Друга людина','Second person'))}
   <label className={box.check}><input type="checkbox" name="adult"/>{t('Мені виповнилося 18 років','I am 18 or older')}</label>
   <label className={box.check}><input type="checkbox" name="consent"/>{t('Погоджуюся передати ці дані обраному експерту для консультації','I agree to share these details with the chosen expert for this consultation')}</label>
   <p className={box.quiet}>{t('Консультація не замінює лікаря, юриста чи фінансового радника. ','A consultation does not replace a doctor, lawyer or financial adviser. ')}<Link href={'/'+locale+'/privacy'}>{t('Як ми обробляємо дані','How we handle data')}</Link></p>
   <button disabled={busy}>{busy?t('Надсилаємо…','Sending…'):mode==='live'?t('Продовжити','Continue'):t('Надіслати заявку','Send request')}</button>
   {error&&<p className={box.error} role="alert">{error}</p>}
  </form></section>;
}
