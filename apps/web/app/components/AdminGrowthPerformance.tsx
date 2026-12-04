'use client';
import {useEffect,useState} from 'react';
import {readApiJson} from '../../lib/api-response';
import type {OwnGrowth} from './OwnGrowthDashboard';
import NewsDiagnostics from './NewsDiagnostics';
import styles from './AdminAnalyticsPanel.module.css';
type SearchPage={path:string;clicks:number;impressions:number;ctr:number;position:number};
export type AccountMetrics={total:number;activity?:{date:string;today:number;days7:number;days30:number}};
export type NewsSearch={start:string;end:string;previousStart:string;previousEnd:string;totals:SearchTotals|null;previous:SearchTotals|null;live:({date:string}&SearchTotals)|null;daily:({date:string}&SearchTotals)[]|null;sample:{sampled:number;pages:{path:string;clicks:number;impressions:number;position:number|null}[];byLanguage:{key:string;clicks:number;impressions:number}[];byCategory:{key:string;clicks:number;impressions:number}[]}|null;newQueries:{query:string;clicks?:number;impressions?:number}[]|null;querySample:{current:number|null;previous:number|null;limit:number}};
type SearchTotals={clicks:number;impressions:number;ctr:number|null;position:number|null};
type Report={news?:NewsSearch|null;live?:{date:string;users?:number;clicks?:number;impressions?:number;limited?:boolean}|null;topPages?:{sampled:number;rows:SearchPage[];opportunities:SearchPage[]}|null;status:string;reason?:string;generatedAt:string;start?:string;end?:string;timeZone?:string;limited?:boolean;comparison?:{start:string;end:string;clicks:number;impressions:number;ctr:number|null;position:number|null}|null;totals?:Record<string,number|null>;daily?:({date:string}&Record<string,number|string|null>)[]};
type Data={days:7|30;gsc:Report;ga4:Report};
export default function AdminGrowthPerformance({locale,days,own,onDaysChange,accounts}:{locale:'uk'|'en';days:7|30;own?:OwnGrowth;onDaysChange:(days:7|30)=>void;accounts?:AccountMetrics}){
 const uk=locale==='uk',t=(u:string,e:string)=>uk?u:e;
 const [today,setToday]=useState(false),[metric,setMetric]=useState('entries');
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
  {kind==='gsc'&&report?.status==='ok'&&report.topPages&&<details><summary>{t('Сторінки з пошуковим трафіком та потенціалом','Search landing pages and opportunities')}</summary><p className={styles.caption}>{t('Вибірка сторінок: ','Reported page sample: ')}{report.topPages.sampled}. {t('Не підсумовується до загальних даних властивості.','Not added to property totals.')}</p><div className="as-table-wrap"><table><thead><tr><th>{t('Сторінка','Page')}</th><th>{t('Покази','Impressions')}</th><th>{t('Кліки','Clicks')}</th><th>CTR</th><th>{t('Позиція','Position')}</th></tr></thead><tbody>{report.topPages.rows.map(p=><tr key={p.path}><td><a href={p.path}>{p.path}</a></td><td>{fmt(p.impressions,'impressions')}</td><td>{fmt(p.clicks,'clicks')}</td><td>{fmt(p.ctr,'ctr')}</td><td>{fmt(p.position,'position')}</td></tr>)}</tbody></table></div><h4>{t('Потенціал CTR','CTR opportunities')}</h4>{report.topPages.opportunities.length?report.topPages.opportunities.map(p=><p key={p.path}><a href={p.path}>{p.path}</a> · {p.impressions} · {fmt(p.ctr,'ctr')} — {t('перевірте заголовок, опис і відповідність наміру пошуку.','Review title, description and search intent.')}</p>):<p>{t('У вибірці немає сторінок, які відповідають порогу 50+ показів, позиції 4–20 та CTR нижче 2%.','No sampled pages meet the 50+ impressions, position 4–20 and CTR below 2% threshold.')}</p>}</details>}
  {report?.reason&&<p className={styles.caption}>{report.reason}</p>}
  <p className={styles.caption}>{kind==='gsc'?t('Завершені дані Google, остання доступна дата з рядком звіту. Порожні дні — невідомі, не нулі.','Finalized Google data, ending on latest reported date. Missing days are unknown, not zero.'):t('Лише зафіксовані GA4 відвідування; згода та блокувальники впливають на охоплення. Користувачі за період — окремий підрахунок, не сума днів.','GA4 measured visits only; consent and blockers affect coverage. Period users are not summed daily users.')}</p></section>;
 }
 const current=data?.days===days?data:null;
 const counts=today?own?.live:own?.totals,viewAvailable=today?Boolean(own?.liveObserved??(own?.live.views||0)>0):Boolean(own?.observedDays??own?.daily.some(d=>d.values!==null));
 const gsc=current?.gsc,ga4=current?.ga4;
 const flowAvailable=Boolean(counts?.flowViews);
 const periodLabel=today?t('Сьогодні · неповна доба','Today · partial day'):t('Завершені дні','Completed days');
 const ownDate=today?own?.liveDate:own?own.start+' — '+own.end:undefined;
 const googleDate=(r:Report|undefined)=>today?r?.live?.date:r?.start&&r.end?r.start+' — '+r.end:undefined;
 const ownUnique=today?own?.audience?.today:own?.audience?.unique;
 const useOwnUnique=ownUnique!=null;
 const cards=[
 {key:'entries',label:t('Входи на сайт','Site entrances'),value:flowAvailable?counts?.entries:null,note:t('Не унікальні люди','Not unique people')},
 {key:'users',label:useOwnUnique?t('Унікальні браузери','Unique browsers'):t('Унікальні · GA4','Unique · GA4'),value:useOwnUnique?ownUnique:today?ga4?.live?.users:ga4?.totals?.users,note:useOwnUnique?t('Власні · оцінка зі згодою','First-party · opt-in estimate'):t('Лише зі згодою','Opt-in only')},
 {key:'views',label:t('Перегляди','Page views'),value:viewAvailable?counts?.views:null,note:t('Власні дані','First-party')},
 {key:'navigations',label:t('Внутрішні переходи','Internal navigations'),value:flowAvailable?counts?.navigations:null,note:t('Власні дані','First-party')},
 {key:'impressions',label:t('Покази Google','Google impressions'),value:today?gsc?.live?.impressions:gsc?.totals?.impressions,note:today?t('Попередні','Preliminary'):t('Завершені','Final')},
 {key:'clicks',label:t('Кліки Google','Google clicks'),value:today?gsc?.live?.clicks:gsc?.totals?.clicks,note:today?t('Попередні','Preliminary'):t('Завершені','Final')}
 ];
 const isGoogle=['impressions','clicks'].includes(metric)||(metric==='users'&&!useOwnUnique),isSearch=['impressions','clicks'].includes(metric);
 const google=isSearch?gsc:ga4;
 const hourly=today&&['entries','views','navigations'].includes(metric);
 const series=hourly?(own?.hourly?.date===own?.liveDate?own?.hourly?.hours||[]:[]).map(h=>({date:String(h.hour).padStart(2,'0')+':00',value:h[metric as 'entries'|'views'|'navigations']})):metric==='users'&&useOwnUnique&&!today?(own?.audience?.daily||[]).map(d=>({date:d.date,value:d.unique})):today?[{date:(isGoogle?google?.live?.date:own?.liveDate)||'—',value:cards.find(c=>c.key===metric)?.value??null}]:isGoogle?
 (google?.start?Array.from({length:days},(_,i)=>{const date=new Date(Date.parse(google.start!+'T00:00:00Z')+i*86400000).toISOString().slice(0,10);const v=google.daily?.find(r=>r.date===date)?.[metric];return {date,value:typeof v==='number'?v:null};}):[]):
 (own?.daily||[]).map(d=>({date:d.date,value:d.values&&((metric==='entries'||metric==='navigations')?!d.values.flowViews?null:true:true)?(d.values as unknown as Record<string,number>)[metric]??null:null}));
 const max=Math.max(1,...series.map(d=>d.value??0));
 const selected=cards.find(c=>c.key===metric);
 const popular=Object.entries((today?own?.liveBySection:own?.bySection)||{}).sort((a,b)=>b[1]-a[1]).slice(0,5);
 const sectionNames:Record<string,[string,string]>={jyotish:['Натальна карта','Natal chart'],panchanga:['Панчанга','Panchanga'],news:['GalaxiNews','GalaxiNews'],aura:['GalaxiAura','GalaxiAura'],tarot:['Таро','Tarot'],yoga:['Йога','Yoga'],horoscope:['Гороскопи','Horoscopes'],learn:['GalaxiPedia','GalaxiPedia']};
 const newAccounts=today?accounts?.activity?.today:days===7?accounts?.activity?.days7:accounts?.activity?.days30;
 return <><section className={styles.panel} data-testid="analytics-key-metrics">
 <div className={styles.panelHeading}><h3>{t('Аудиторія та пошук','Audience and search')}</h3><div className={styles.period} role="group" aria-label={t('Період основних показників','Key metrics period')}><button type="button" aria-pressed={today} className={today?styles.active:''} onClick={()=>setToday(true)}>{t('Сьогодні','Today')}</button>{([7,30] as const).map(n=><button key={n} type="button" aria-pressed={!today&&days===n} className={!today&&days===n?styles.active:''} onClick={()=>{setToday(false);onDaysChange(n);}}>{n} {t('днів','days')}</button>)}</div></div>
 <div className={styles.compactStats}>{cards.map(c=><button type="button" className={styles.metricTab} aria-pressed={metric===c.key} key={c.key} onClick={()=>setMetric(c.key)}><span>{c.label}</span><strong>{fmt(c.value,'count')}</strong><small>{c.note}</small></button>)}</div>
 <div className={styles.panelHeading}><h3>{selected?.label} · {t('динаміка','trend')}</h3><span>{isGoogle?googleDate(google):ownDate} {today?'':t('· завершені дні','· completed days')}</span></div>
 <div className={styles.chartScroll}><div className={styles.chart} role="img" aria-label={selected?.label}>{series.map((d,i)=><div className={styles.barCell} key={d.date} title={d.date+': '+fmt(d.value,'count')}><span className={styles.barValue}>{fmt(d.value,'count')}</span><div className={styles.barTrack}>{d.value!==null&&<div className={styles.bar} style={{height:d.value?Math.max(3,d.value/max*100)+'%':'2px'}}/>}</div><span className={styles.dayLabel}>{hourly?(i%3===0?d.date:'·'):series.length<=7||i%5===0||i===series.length-1?d.date.slice(5):'·'}</span></div>)}</div></div>
 {today&&<p className={styles.caption}>{hourly?t('Погодинно, UTC. Риска — подія не зафіксована; майбутні години порожні. Старі денні дані не розподіляються по годинах.','Hourly UTC. Dashes mean no recorded event; future hours are blank. Historical daily totals are not allocated to hours.'):t('Поточна доба: підсумок на цей момент.','Current day: total so far.')}</p>}
 {metric==='users'&&<p className={styles.caption}>{useOwnUnique?t('Оцінка браузерів зі згодою, не людей. Графік за завершені дні показує добові числа; їх сума не дорівнює унікальним за період.','Opt-in browser estimate, not people. Completed-day chart shows daily counts; they do not sum to period uniques.'):t('Власна історія унікальних ще неповна; показано окремий звіт GA4.','First-party unique history is incomplete; showing the separate GA4 report.')}</p>}
 {!today&&metric==='views'&&own?.viewChange!=null&&<p>{t('До попереднього періоду: ','Versus previous period: ')}{fmt(own.viewChange*100,'position')}%</p>}
 {counts?.views&&((counts.flowViews??0)<counts.views)&&<p className={styles.caption}>{t('Входи й переходи мають неповне історичне охоплення.','Entrance and navigation history has incomplete coverage.')}</p>}
 <p className={styles.caption}>{t('Риска — даних немає. Власні дані UTC; Google має окремі дати. Кількість усіх унікальних людей невідома.','Dash means unavailable. First-party dates UTC; Google dates differ. Total unique humans are unknown.')}</p>
 <div className={styles.compactAccounts}><div><span>{t('Всього акаунтів','Total accounts')}</span><strong>{fmt(accounts?.total,'count')}</strong></div><div><span>{t('Нові акаунти','New accounts')} · {today?t('сьогодні','today'):days+' '+t('днів','days')}</span><strong>{fmt(newAccounts,'count')}</strong><small>{today?t('Неповна доба, UTC','Partial day, UTC'):t('Завершені дні, UTC','Completed days, UTC')}</small></div></div>
 {popular.length>0&&<><h3>{t('Найпопулярніші розділи','Top sections')}</h3><div className={styles.ranking}>{popular.map(([key,n])=><div className={styles.rankTop} key={key}><span>{sectionNames[key]?.[uk?0:1]||key}</span><strong>{fmt(n,'count')}</strong></div>)}</div></>}
 {error&&<p role="alert" className={styles.error}>{t('Звіти Google не оновилися.','Google reports did not refresh.')}</p>}
 </section>
 <NewsDiagnostics locale={locale} search={gsc?.news} days={days} newsFlow={own?.totals}/>
 <details className={styles.advanced}><summary>{t('Деталі Google та охоплення','Google details and coverage')}</summary>
 <p className={styles.caption}>{t('Власні переходи: покриття ','First-party flow coverage: ')}{fmt(counts?.flowViews,'count')} / {fmt(counts?.views,'count')}</p>
 {panel(current?.gsc,'gsc',searchMetric,setSearchMetric)}{panel(current?.ga4,'ga4',gaMetric,setGaMetric)}</details></>;
}
