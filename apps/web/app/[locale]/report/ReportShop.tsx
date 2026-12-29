'use client';
import {useCallback,useEffect,useState} from 'react';
import Link from 'next/link';
import {readApiJson} from '../../../lib/api-response';
import {money,partnerCode,type Currency,type ShopCatalog} from '../../../lib/billing-shop';
import {PARTNER_KEY} from '../../../lib/consultations';
import styles from '../courses/Courses.module.css';
type Saved={id:string;place:string;date:string};
const CODE='natal-report';
export default function ReportShop({locale,catalog,orderId}:{locale:'uk'|'en';catalog:ShopCatalog;orderId?:string}){
 const uk=locale==='uk',t=(a:string,b:string)=>uk?a:b,root='/'+locale,item=catalog.products.find(p=>p.code===CODE)!;
 const preferred:Currency=uk?'UAH':'USD',currency:Currency=!catalog.checkout||catalog.currencies.includes(preferred)?preferred:catalog.currencies[0];
 const [charts,setCharts]=useState<Saved[]|null>(null),[status,setStatus]=useState(''),[terms,setTerms]=useState(false),[busy,setBusy]=useState(''),[error,setError]=useState(''),[exact,setExact]=useState(false);
 const open=item.owned||catalog.mode==='preview'||status==='PAID';
 useEffect(()=>{if(!catalog.signedIn)return;const c=new AbortController();fetch('/api/v1/account/charts',{credentials:'same-origin',cache:'no-store',signal:c.signal}).then(r=>readApiJson<Saved[]>(r)).then(setCharts).catch(()=>{if(!c.signal.aborted)setCharts([]);});return()=>c.abort();},[catalog.signedIn]);
 useEffect(()=>{if(!orderId||!catalog.signedIn)return;let stop=false,tries=0,timer:ReturnType<typeof setTimeout>;
  const ask=async()=>{try{const o=await readApiJson<{status:string}>(await fetch('/api/v1/billing/orders/'+encodeURIComponent(orderId),{credentials:'same-origin',cache:'no-store'}));if(stop)return;setStatus(o.status);if(o.status!=='CREATED')return;}catch{if(stop)return;}if(++tries<20)timer=setTimeout(ask,3000);};
  void ask();return()=>{stop=true;clearTimeout(timer);};},[orderId,catalog.signedIn]);
 const buy=useCallback(async()=>{
  setBusy('buy');setError('');
  try{let partner:string|null=null;try{partner=partnerCode(sessionStorage.getItem(PARTNER_KEY));}catch{/* The purchase works without a partner code. */}
   const r=await fetch('/api/v1/billing/checkout',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({product:CODE,currency,locale,partner:partner||undefined,acceptTerms:catalog.termsVersion})});
   location.assign((await readApiJson<{payUrl:string}>(r)).payUrl);}
  catch{setError(uk?'Не вдалося відкрити оплату. Гроші не списано. Спробуйте ще раз за хвилину.':'We could not open the payment page. You have not been charged. Please try again in a minute.');setBusy('');}
 },[catalog.termsVersion,currency,locale,uk]);
 async function download(id:string,lang:'uk'|'en'){
  setBusy(id+lang);setError('');
  try{const r=await fetch('/api/v1/natal-report/'+id+'?lang='+lang+(exact?'&exact=1':''),{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw Error();
   const url=URL.createObjectURL(await r.blob()),a=document.createElement('a');a.href=url;a.download='galaxiora-natal-'+lang+'.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
  catch{setError(t('Не вдалося створити звіт. Спробуйте за хвилину.','We could not create the report. Please try again in a minute.'));}finally{setBusy('');}
 }
 const inside=uk?['Дванадцять сфер життя: гроші, кохання, робота, дім, діти та інші. Простими словами, без термінів','Усі 16 карт Джйотіш: кожна намальована й пояснена','Де ваші карти згодні, а де сперечаються, і що це означає для вас','Дев’ять внутрішніх сил і те, як вони впливають одна на одну','Усі великі періоди життя й докладно найближчі 5 років','Чесний підсумок: усі плюси й усі мінуси','Під кожною темою блок для астролога: доми, планети, карти, сила']
  :['Twelve areas of life: money, love, work, home, children and others. In plain words, without terms','All 16 Jyotish charts, each drawn and explained','Where your charts agree, where they argue and what it means for you','Nine inner forces and how they affect each other','Every long period of life and the next 5 years in detail','An honest summary: every strength and every weakness','A block for an astrologer under every theme: houses, planets, charts, strength'];
 return <article className={styles.page}>
  {catalog.mode==='preview'&&<p className={styles.preview} role="note">{t('Перегляд адміністратора. Відвідувачі цієї сторінки не бачать, а ви можете завантажити звіт безкоштовно.','Administrator preview. Visitors cannot see this page; you can download reports free of charge.')}</p>}
  {orderId&&!open&&<p className={styles.status} role="status">{status==='FAILED'?t('Оплата не пройшла, гроші не списано.','The payment did not go through and you were not charged.'):t('Чекаємо підтвердження від банку. Зазвичай це до хвилини.','Waiting for the bank. This usually takes under a minute.')}</p>}
  <header className={styles.hero}><h1>{t('Ваша натальна карта в одному PDF','Your birth chart in one PDF')}</h1><p>{t('Книга про вас на 30 з лишком сторінок. Її можна зберегти, роздрукувати або показати астрологу. Українською або англійською.','A book about you, more than 30 pages long, to keep, print or show to an astrologer. In English or Ukrainian.')}</p></header>
  <section className={styles.bundle}><div><h2>{t('Що всередині','What is inside')}</h2><ul>{inside.map(x=><li key={x}>{x}</li>)}</ul></div>
   {!open&&<div><p className={styles.price}><strong>{money(item.price[currency],currency,uk)}</strong></p><p>{t('Одна оплата для всіх карт вашого акаунта.','One payment for every chart in your account.')}</p></div>}</section>
  {!open&&(!catalog.signedIn?<Link className={styles.buy} href={root+'/account'}>{t('Увійти, щоб купити','Sign in to buy')}</Link>:<><label className={styles.terms}><input type="checkbox" checked={terms} onChange={e=>setTerms(e.target.checked)}/><span>{t('Я приймаю ','I accept the ')}<Link href={root+'/offer'}>{t('умови купівлі та повернення','purchase and refund terms')}</Link>.</span></label>
   <button type="button" className={styles.buy} disabled={!catalog.checkout||!terms||busy!==''} onClick={()=>void buy()}>{busy==='buy'?t('Відкриваємо оплату…','Opening payment…'):t('Купити звіт','Buy the report')}</button></>)}
  {error&&<p className={styles.error} role="alert">{error}</p>}
  {catalog.signedIn&&<section className={styles.faq}><h2>{t('Ваші збережені карти','Your saved charts')}</h2>
   {open&&!!charts?.length&&<label className={styles.terms}><input type="checkbox" checked={exact} onChange={e=>setExact(e.target.checked)}/><span>{t('Час народження точний до хвилини. Тоді книга врахує й найтоншу карту, D60.','The birth time is exact to the minute. Then the book also uses the finest chart, D60.')}</span></label>}
   {charts===null?<p>{t('Завантаження…','Loading…')}</p>:charts.length?<ul className={styles.reports}>{charts.map(c=><li key={c.id}><span>{c.date} · {c.place||t('місце не вказано','no place given')}</span>{open&&<span>{(['uk','en'] as const).map(l=><button type="button" key={l} className={styles.secondary} disabled={busy!==''} onClick={()=>void download(c.id,l)}>{busy===c.id+l?t('Створюємо…','Creating…'):l==='uk'?t('PDF українською','PDF in Ukrainian'):t('PDF англійською','PDF in English')}</button>)}</span>}</li>)}</ul>
    :<p>{t('Спершу розрахуйте карту й натисніть «Зберегти».','First calculate a chart and press “Save”.')} <Link href={root+'/astrology/jyotish'}>{t('Розрахувати карту','Calculate a chart')}</Link></p>}</section>}
 </article>;
}
