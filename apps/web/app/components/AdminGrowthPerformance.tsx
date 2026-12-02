'use client';
import {useEffect,useState} from 'react';
import {readApiJson} from '../../lib/api-response';
import styles from './AdminAnalyticsPanel.module.css';
type Report={status:string;reason?:string;generatedAt:string;start?:string;end?:string;timeZone?:string;limited?:boolean;comparison?:{start:string;end:string;clicks:number;impressions:number;ctr:number|null;position:number|null}|null;totals?:Record<string,number|null>;daily?:({date:string}&Record<string,number|string|null>)[]};
type Data={days:7|30;gsc:Report;ga4:Report};
export default function AdminGrowthPerformance({locale,days}:{locale:'uk'|'en';days:7|30}){
 const uk=locale==='uk',t=(u:string,e:string)=>uk?u:e;
 const [data,setData]=useState<Data|null>(null),[error,setError]=useState(false),[searchMetric,setSearchMetric]=useState('impressions'),[gaMetric,setGaMetric]=useState('sessions');
 useEffect(()=>{let active=true;let controller:AbortController|undefined;
  const refresh=async()=>{if(controller)return;controller=new AbortController();try{const response=await fetch('/api/v1/admin/traffic/growth-performance?days='+days,{cache:'no-store',credentials:'same-origin',signal:controller.signal});const d=await readApiJson<Data>(response);if(active){setData(d);setError(false);}}catch{if(active)setError(true);}finally{controller=undefined;}};
  void refresh();const timer=setInterval(()=>{if(document.visibilityState==='visible')void refresh();},300000);
  return()=>{active=false;clearInterval(timer);controller?.abort();};
 },[days]);
 const fmt=(v:unknown,key:string)=>typeof v==='number'&&Number.isFinite(v)?(key==='ctr'?(v*100).toFixed(2)+'%':v.toLocaleString(uk?'uk-UA':'en-US',{maximumFractionDigits:key==='position'?1:0})):'—';
 const metrics={impressions:t('Покази','Impressions'),clicks:t('Кліки','Clicks'),ctr:'CTR',position:t('Середня позиція','Average position'),sessions:t('Сесії','Sessions'),users:t('Користувачі GA4','GA4 users'),views:t('Перегляди','Page views')};
 function panel(report:Report|undefined,kind:'gsc'|'ga4',metric:string,setMetric:(v:string)=>void){
  const keys=kind==='gsc'?['impressions','clicks','ctr','position']:['sessions','users','views'];
  const trend=kind==='gsc'?['impressions','clicks']:keys;
  const rows=report?.daily||[],byDate=new Map(rows.map(r=>[r.date,r]));
  const dates=report?.start&&report.end?Array.from({length:days},(_,i)=>new Date(Date.parse(report.start!+'T00:00:00Z')+i*86400000).toISOString().slice(0,10)):[];
  const max=Math.max(1,...rows.map(r=>typeof r[metric]==='number'?Number(r[metric]):0));
  return <section className={styles.panel} style={{marginBottom:16}}><div className={styles.panelHeading}><h3>{kind==='gsc'?'Google Search Console · Web':'Google Analytics 4 · '+t('відвідування','visits')}</h3><span>{report?.status==='ok'?t('Дані отримано','Data received'):report?.status==='not_configured'?t('Потрібне підключення','Connection needed'):report?.status==='no_data'?t('Даних ще немає','No reported data'):report?t('Недоступно','Unavailable'):t('Завантаження…','Loading…')}</span></div>
  <div className={styles.stats}>{keys.map(k=><div key={k} className={styles.stat}><span>{metrics[k as keyof typeof metrics]}</span><strong>{fmt(report?.totals?.[k],k)}</strong></div>)}</div>
  {report?.status==='ok'&&<><p className={styles.caption}>{report.start} — {report.end} · {report.timeZone} · {t('Отримано','Fetched')}: {new Date(report.generatedAt).toLocaleString(uk?'uk-UA':'en-GB')}</p><div className={styles.period}>{trend.map(k=><button key={k} type="button" aria-pressed={metric===k} className={metric===k?styles.active:''} onClick={()=>setMetric(k)}>{metrics[k as keyof typeof metrics]}</button>)}</div>
  <div className={styles.chartScroll}><div className={styles.chart} role="img" aria-label={metrics[metric as keyof typeof metrics]}>{dates.map((d,i)=>{const v=byDate.get(d)?.[metric];return <div key={d} className={styles.barCell} title={d+': '+fmt(v,metric)}><span className={styles.barValue}>{fmt(v,metric)}</span><div className={styles.barTrack}>{typeof v==='number'&&<div className={styles.bar} style={{height:v?Math.max(3,v/max*100)+'%':'2px'}}/>}</div><span className={styles.dayLabel}>{days===7||i%5===0||i===days-1?d.slice(5):'·'}</span></div>})}</div></div>
  {report.limited&&<p className={styles.error}>{t('Google обмежив точність звіту (семплювання або пороги).','Google reports sampling or thresholding.')}</p>}</>}
  {kind==='gsc'&&report?.status==='ok'&&report.comparison&&<div className={styles.caption}><strong>{t('Автодіагностика пошуку','Search diagnostics')}</strong><p>{report.comparison.start} — {report.comparison.end}: {report.comparison.impressions} {t('показів','impressions')}, {report.comparison.clicks} {t('кліків','clicks')}. {report.comparison.impressions>=100&&Number(report.totals?.impressions)<report.comparison.impressions*.7?t('Покази знизилися більш ніж на 30%: перевірте сторінки, запити та індексацію у GSC.','Impressions fell more than 30%: inspect pages, queries and indexing in GSC.'):t('Порівняйте кліки, CTR і позицію, а не лише покази.','Compare clicks, CTR and position, not impressions alone.')}</p><a href="https://search.google.com/search-console?resource_id=sc-domain%3Agalaxiora.com" target="_blank" rel="noreferrer">Search Console</a></div>}
  {report?.reason&&<p className={styles.caption}>{report.reason}</p>}
  <p className={styles.caption}>{kind==='gsc'?t('Завершені дані Google, остання доступна дата з рядком звіту. Порожні дні — невідомі, не нулі.','Finalized Google data, ending on latest reported date. Missing days are unknown, not zero.'):t('Лише зафіксовані GA4 відвідування; згода та блокувальники впливають на охоплення. Користувачі за період — окремий підрахунок, не сума днів.','GA4 measured visits only; consent and blockers affect coverage. Period users are not summed daily users.')}</p></section>;
 }
 const current=data?.days===days?data:null;
 return <>{error&&<p role="alert" className={styles.error}>{t('Не вдалося оновити звіт Google. Попередні дані можуть бути застарілими.','Google report refresh failed. Previous data may be stale.')}</p>}{panel(current?.gsc,'gsc',searchMetric,setSearchMetric)}{panel(current?.ga4,'ga4',gaMetric,setGaMetric)}</>;
}
