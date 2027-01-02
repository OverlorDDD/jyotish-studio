'use client';
import {useCallback,useEffect,useState} from 'react';
import Link from 'next/link';
import {readApiJson} from '../../lib/api-response';
import type {PortalLocale} from '../../lib/brand';
import AdminAnalyticsPanel from './AdminAnalyticsPanel';
import AdminExpertRequests from './AdminExpertRequests';
import AdminNews from './AdminNews';
import BillingAdmin from './BillingAdmin';
import ConsultationAdmin from './ConsultationAdmin';
import ExpertAdmin from './ExpertAdmin';
import PartnerAdmin from './PartnerAdmin';
import RoleManagement from './RoleManagement';
import styles from './AdminDashboard.module.css';
type Overview={users:number;charts:number;subscribers:number;newUsers7d?:number;expertRequestsUnread:number;newsToReview?:number;editorialPipeline?:{status:string;count:number}[];accountActivity?:{today:number;days7:number;days30:number}};
const TABS=['analytics','sales','consultations','partners','experts','users','news'] as const;
type Tab=typeof TABS[number];
export default function AdminDashboard({locale}:{locale:PortalLocale}){
 const uk=locale==='uk',t=(a:string,b:string)=>uk?a:b;
 const [data,setData]=useState<Overview|null>(null),[error,setError]=useState(''),[tab,setTab]=useState<Tab>('analytics');
 const refresh=useCallback(async()=>{
  try{setData(await readApiJson<Overview>(await fetch('/api/v1/admin/overview',{cache:'no-store',credentials:'same-origin'})));setError('');}
  catch(e){setError(e instanceof Error?e.message:String(e));}
 },[]);
 useEffect(()=>{void refresh();const timer=setInterval(()=>{if(document.visibilityState==='visible')void refresh();},60000);return()=>clearInterval(timer);},[refresh]);
 // The address keeps the open section, so a reload or a saved link returns to it.
 useEffect(()=>{const read=()=>{const name=location.hash.slice(1) as Tab;if(TABS.includes(name))setTab(name);};read();window.addEventListener('hashchange',read);return()=>window.removeEventListener('hashchange',read);},[]);
 const names:Record<Tab,string>={analytics:t('Аналітика','Analytics'),sales:t('Продажі','Sales'),consultations:t('Консультації','Consultations'),partners:t('Партнери','Partners'),experts:t('Експерти','Experts'),users:t('Користувачі','Users'),news:t('Новини','News')};
 const num=(n:number|undefined)=>n===undefined?'—':n.toLocaleString(uk?'uk-UA':'en-US');
 const people:[string,string,number|undefined][]=data?[
  [t('Акаунтів','Accounts'),t('усього зареєстровано','registered in total'),data.users],
  [t('Нових за 7 днів','New in 7 days'),t('разом із сьогоднішніми','including today'),data.newUsers7d],
  [t('Збережених карт','Saved charts'),t('у всіх акаунтах','in all accounts'),data.charts],
  ['Premium',t('діє зараз','active now'),data.subscribers]
 ]:[];
 const waiting=data?.editorialPipeline?.find(x=>x.status==='IN_REVIEW')?.count??0;
 return <section className={styles.page}>
  <header className={styles.head}><h1>{t('Панель адміністратора','Admin panel')}</h1>{data&&<Link className="as-button as-button-primary" href={'/'+locale+'/editorial#news'}>{t('Новини','News')}{data.newsToReview?' · '+t('на перевірці: ','to review: ')+data.newsToReview:''}</Link>}{data&&<Link className="as-button as-button-primary" href={'/'+locale+'/editorial'}>{t('Керування матеріалами','Content management')}{waiting>0?' · '+t('на перевірці: ','to review: ')+waiting:''}</Link>}</header>
  {error&&<p role="alert" className={styles.error}>{t('Не вдалося завантажити панель: ','Could not load the panel: ')}{error}</p>}
  {!data&&!error&&<p>{t('Завантаження…','Loading…')}</p>}
  {data&&<><nav className={styles.tabs} aria-label={t('Розділи панелі','Panel sections')}>{TABS.map(k=><a key={k} href={'#'+k} aria-current={tab===k?'page':undefined}>{names[k]}{k==='consultations'&&data.expertRequestsUnread>0&&<b>{data.expertRequestsUnread}</b>}</a>)}</nav>
   <div className={styles.body} data-tab={tab}>
    {tab==='analytics'&&<AdminAnalyticsPanel locale={locale}/>}
    {tab==='sales'&&<BillingAdmin locale={locale}/>}
    {tab==='consultations'&&<>{data.expertRequestsUnread>0&&<AdminExpertRequests locale={locale}/>}<ConsultationAdmin locale={locale}/></>}
    {tab==='partners'&&<PartnerAdmin locale={locale}/>}
    {tab==='experts'&&<ExpertAdmin locale={locale}/>}
    {tab==='users'&&<><dl className={styles.people}>{people.map(([name,note,n])=><div key={name}><dt>{name}</dt><dd>{num(n)}</dd><small>{note}</small></div>)}</dl><RoleManagement locale={locale}/></>}
    {tab==='news'&&<AdminNews locale={locale}/>}
   </div></>}
 </section>;
}
