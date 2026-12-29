'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {readApiJson} from '../../../lib/api-response';
import {BUNDLE_CODE,LEVELS,money,partnerCode,productTitle,type Currency,type ShopCatalog} from '../../../lib/billing-shop';
import {PARTNER_KEY as REF_KEY} from '../../../lib/consultations';
import styles from './Courses.module.css';
const API='/api/v1/billing';
type Order={id:string;productCode:string;status:string};
type Purchase={id:string;productCode:string;currency:string;amountMinor:number;status:'PAID'|'REFUNDED';paidAt:string|null};
export default function CourseShop({locale,catalog,orderId,partner}:{locale:'uk'|'en';catalog:ShopCatalog;orderId?:string;partner?:string}){
 const uk=locale==='uk',root='/'+locale;
 const preferred:Currency=uk?'UAH':'USD';
 // The site language sets the currency. If the bank accepts only one, that one is used.
 const currency:Currency=!catalog.checkout||catalog.currencies.includes(preferred)?preferred:catalog.currencies[0];
 const [terms,setTerms]=useState(false),[busy,setBusy]=useState(''),[error,setError]=useState('');
 const [ref,setRef]=useState<string|null>(partnerCode(partner)),[order,setOrder]=useState<Order|null>(null),[purchases,setPurchases]=useState<Purchase[]>([]);
 useEffect(()=>{const code=partnerCode(partner);try{if(!code)setRef(partnerCode(sessionStorage.getItem(REF_KEY)));}catch{/* Private mode: the code still works while this page is open. */}},[partner]);
 useEffect(()=>{if(!catalog.signedIn)return;const c=new AbortController();
  fetch(API+'/orders',{credentials:'same-origin',cache:'no-store',signal:c.signal}).then(r=>readApiJson<Purchase[]>(r)).then(setPurchases).catch(()=>{});return()=>c.abort();},[catalog.signedIn]);
 useEffect(()=>{if(!orderId||!catalog.signedIn)return;let stop=false,timer:ReturnType<typeof setTimeout>;let tries=0;
  const ask=async()=>{try{const next=await readApiJson<Order>(await fetch(API+'/orders/'+encodeURIComponent(orderId),{credentials:'same-origin',cache:'no-store'}));if(stop)return;setOrder(next);if(next.status!=='CREATED')return;}catch{if(stop)return;}
   if(++tries<20)timer=setTimeout(ask,3000);};
  void ask();return()=>{stop=true;clearTimeout(timer);};},[orderId,catalog.signedIn]);
 async function buy(product:string){
  setBusy(product);setError('');
  try{
   const response=await fetch(API+'/checkout',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({product,currency,locale,partner:ref||undefined,acceptTerms:catalog.termsVersion})});
   if(response.status===401){location.assign(root+'/account');return;}
   location.assign((await readApiJson<{payUrl:string}>(response)).payUrl);
  }catch{setError(uk?'Не вдалося відкрити оплату. Гроші не списано. Спробуйте ще раз за хвилину.':'We could not open the payment page. You have not been charged. Please try again in a minute.');setBusy('');}
 }
 const find=(code:string)=>catalog.products.find(p=>p.code===code);
 const label=(code:string)=>{const p=find(code),offer=p?.offer[currency];
  return <button type="button" className={styles.buy} disabled={!catalog.checkout||!offer||(catalog.signedIn&&!terms)||busy!==''} onClick={()=>catalog.signedIn?void buy(code):location.assign(root+'/account')}>
   {busy===code?(uk?'Відкриваємо оплату…':'Opening payment…'):!catalog.signedIn?(uk?'Увійти й купити':'Sign in to buy'):(uk?'Купити: ':'Buy: ')+productTitle(code,uk)}</button>;};
 const bundle=find(BUNDLE_CODE),bundleOffer=bundle?.offer[currency];
 const separately=LEVELS.reduce((n,l)=>{const p=find(l.code);return n+(p&&!p.owned?p.price[currency]:0);},0);
 const paidLevel=order?.status==='PAID'?LEVELS.find(l=>l.code===order.productCode)??LEVELS[0]:null;
 return <article className={styles.page}>
  {catalog.mode==='preview'&&<p className={styles.preview} role="note">{uk?'Перегляд адміністратора. Відвідувачі цієї сторінки не бачать.':'Administrator preview. Visitors cannot see this page.'}{catalog.missing?.length?(uk?' Для прийому оплати бракує: ':' Missing for payments: ')+catalog.missing.join(', '):''}</p>}
  {orderId&&catalog.signedIn&&<section className={styles.status} role="status" aria-live="polite">
   {!order||order.status==='CREATED'?<p>{uk?'Чекаємо підтвердження від банку. Зазвичай це до хвилини. Якщо ви не завершили оплату, поверніться до неї кнопкою курсу нижче.':'Waiting for the bank. This usually takes under a minute. If you have not finished paying, use the course button below to return.'}</p>:
    paidLevel?<><p><strong>{uk?'Оплату отримано, курс відкрито.':'Payment received, your course is open.'}</strong></p><Link className={styles.buy} href={root+'/academy?course='+paidLevel.slug}>{uk?'Почати рівень ':'Start Level '}{paidLevel.level}</Link></>:
    <p>{order.status==='REFUNDED'?(uk?'Гроші за це замовлення повернено.':'This order was refunded.'):(uk?'Оплата не пройшла, гроші не списано. Можна спробувати іншу картку.':'The payment did not go through and you were not charged. You can try another card.')}</p>}
  </section>}
  <header className={styles.hero}><p className={styles.eyebrow}>GALAXIORA ACADEMY</p>
   <h1>{uk?'Курси Джйотіш: від першої карти до консультації':'Vedic astrology courses: from your first chart to a consultation'}</h1>
   <p>{uk?'Перший рівень безкоштовний. Кожен наступний має 5 уроків, вправи, довідник у PDF, іспит і диплом.':'Level I is free. Each next level has 5 lessons, practice, a PDF guide, an exam and a diploma.'}</p>
   <p className={styles.note}>{uk?'Уроки, озвучення та іспит поки англійською.':'Lessons, narration and exams are in English.'}</p>
  </header>
  <section className={styles.free}><div><h2>{uk?'Рівень I: основи ведичної астрології':'Level I: Foundations of Vedic Astrology'}</h2><p>{uk?'Знаки, планети, будинки, накшатри й перша самостійно прочитана карта. Диплом теж безкоштовний.':'Signs, planets, houses, nakshatras and the first chart you read yourself. The diploma is free too.'}</p></div>
   <Link className={styles.secondary} href={root+'/academy'}>{uk?'Почати безкоштовно':'Start free'}</Link></section>
  {bundle&&<section className={styles.bundle}><div><h2>{uk?'Рівні II–V разом':'Levels II–V together'}</h2>
   {bundle.owned?<p>{uk?'Усі рівні вже відкриті у вашому акаунті.':'You already have every level.'}</p>:<>
    <p className={styles.price}><strong>{money(bundleOffer?.amountMinor??bundle.price[currency],currency,uk)}</strong> {separately>(bundleOffer?.amountMinor??bundle.price[currency])&&<s>{money(separately,currency,uk)}</s>}</p>
    <p>{bundleOffer?.creditMinor?(uk?'Уже оплачені рівні враховано: мінус ':'Levels you already paid for are deducted: minus ')+money(bundleOffer.creditMinor,currency,uk)+'.':(uk?'Один платіж, доступ без обмеження в часі.':'One payment, no expiry date.')}</p></>}</div>
   {!bundle.owned&&label(BUNDLE_CODE)}</section>}
  {catalog.signedIn&&<label className={styles.terms}><input type="checkbox" checked={terms} onChange={e=>setTerms(e.target.checked)}/><span>{uk?<>Я приймаю <Link href={root+'/offer'}>умови купівлі та повернення</Link>.</>:<>I accept the <Link href={root+'/offer'}>purchase and refund terms</Link>.</>}</span></label>}
  {catalog.checkout&&catalog.signedIn&&!terms&&<p className={styles.note}>{uk?'Поставте позначку, щоб кнопки купівлі стали активними.':'Tick the box to enable the buy buttons.'}</p>}
  {!catalog.checkout&&<p className={styles.note}>{uk?'Оплату ще не підключено.':'Payments are not open yet.'}</p>}
  {error&&<p className={styles.error} role="alert">{error}</p>}
  <div className={styles.grid}>{LEVELS.map(l=>{const p=find(l.code);if(!p)return null;return <section key={l.code} className={styles.card}>
   <p className={styles.eyebrow}>{uk?'РІВЕНЬ':'LEVEL'} {l.level}</p><h2>{l.title[locale]}</h2><p>{l.result[locale]}</p>
   <ol>{l.lessons[locale].map(x=><li key={x}>{x}</li>)}</ol>
   <div className={styles.foot}>{p.owned?<Link className={styles.secondary} href={root+'/academy?course='+l.slug}>{uk?'Відкрити курс':'Open course'}</Link>:<><p className={styles.price}><strong>{money(p.price[currency],currency,uk)}</strong></p>{label(l.code)}</>}</div>
  </section>;})}</div>
  {find('natal-report')&&<section className={styles.free}><div><h2>{uk?'PDF-звіт вашої карти':'PDF report of your chart'}</h2><p>{uk?'Книга про вас: 16 карт, дванадцять сфер життя простими словами й усі великі періоди.':'A book about you: 16 charts, twelve areas of life in plain words and every long period.'}</p></div><Link className={styles.secondary} href={root+'/report'}>{uk?'Подивитися звіт':'See the report'}</Link></section>}
  <section className={styles.faq}><h2>{uk?'Перед купівлею':'Before you buy'}</h2>
   <h3>{uk?'Чи можна почати одразу з рівня III?':'Can I start with Level III?'}</h3><p>{uk?'Так. Якщо терміни D1, лагна чи накшатра ще незнайомі, спершу пройдіть безкоштовний рівень I.':'Yes. If D1, lagna or nakshatra are new words for you, take the free Level I first.'}</p>
   <h3>{uk?'Що дає диплом?':'What does the diploma give me?'}</h3><p>{uk?'Іменний диплом показує, який рівень ви пройшли і що склали іспит. У кожного диплома є власний номер: клієнт або роботодавець може перевірити його на нашому сайті. Диплом зручно додати до портфоліо чи профілю.':'Your named diploma shows the level you completed and that you passed the exam. Each one has its own number, so a client or an employer can verify it on our website. Add it to your portfolio or profile.'}</p>
   <h3>{uk?'Чи можна повернути гроші?':'Can I get a refund?'}</h3><p>{uk?'Так, протягом 14 днів, якщо ви завершили не більше одного уроку.':'Yes, within 14 days if you have completed no more than one lesson.'} <Link href={root+'/offer'}>{uk?'Усі умови':'Full terms'}</Link></p>
  </section>
  {purchases.length>0&&<section className={styles.faq}><h2>{uk?'Мої покупки':'My purchases'}</h2><ul>{purchases.map(p=><li key={p.id}>{productTitle(p.productCode,uk)} · {money(p.amountMinor,p.currency,uk)} · {p.paidAt?new Date(p.paidAt).toLocaleDateString(uk?'uk-UA':'en-US'):''}{p.status==='REFUNDED'?(uk?' · повернено':' · refunded'):''}</li>)}</ul></section>}
 </article>;
}
