'use client';
import {useCallback,useEffect,useState,type ReactNode} from 'react';
import {readApiJson} from '../../lib/api-response';
import {SECTION_NAMES,SOURCE_NAMES,type CountryRow,type GoogleData,type GoogleReport,type Traffic,type VisitorTraffic} from '../../lib/admin-analytics';
import {currentMode} from '../../lib/first-party-analytics';
import OwnerBrowser from './OwnerBrowser';
import styles from './AdminAnalyticsPanel.module.css';
type Source='own'|'server'|'search'|'ga4'|'countries';
type Period='today'|7|30;
type Card={key:string;label:string;note:string;value:number|null|undefined;percent?:boolean;digits?:number;testId?:string};
type Point={label:string;title:string;value:number|null};
const API='/api/v1/admin/traffic/';
const PART={views:'views',entries:'entries',navigations:'navigations'} as const;
export default function AdminAnalyticsPanel({locale}:{locale:'uk'|'en'}){
 const uk=locale==='uk',t=(a:string,b:string)=>uk?a:b;
 const [source,setSource]=useState<Source>('own'),[period,setPeriod]=useState<Period>(7),[metric,setMetric]=useState('');
 const [visitors,setVisitors]=useState<VisitorTraffic|null>(null),[google,setGoogle]=useState<GoogleData|null>(null),[traffic,setTraffic]=useState<Traffic|null>(null);
 const [errors,setErrors]=useState<Record<string,boolean>>({}),[loadedAt,setLoadedAt]=useState<string|null>(null);
 const days=period===30?30:7,today=period==='today';
 const load=useCallback(async(signal?:AbortSignal)=>{
  const one=async<T,>(path:string,save:(value:T)=>void,name:string)=>{
   try{const value=await readApiJson<T>(await fetch(API+path,{cache:'no-store',credentials:'same-origin',signal}));if(signal?.aborted)return;save(value);setErrors(e=>({...e,[name]:false}));}
   catch{if(!signal?.aborted)setErrors(e=>({...e,[name]:true}));}
  };
  await Promise.all([one<VisitorTraffic>('visitor-analytics?days='+days,setVisitors,'own'),one<GoogleData>('growth-performance?days='+days,setGoogle,'google'),one<Traffic>('realtime',setTraffic,'realtime')]);
  if(!signal?.aborted)setLoadedAt(new Date().toISOString());
 },[days]);
 useEffect(()=>{const c=new AbortController();void load(c.signal);const timer=setInterval(()=>{if(document.visibilityState==='visible')void load(c.signal);},60000);return()=>{c.abort();clearInterval(timer);};},[load]);
 const num=(v:unknown,card?:{percent?:boolean;digits?:number})=>typeof v==='number'&&Number.isFinite(v)?(card?.percent?(v*100).toFixed(1)+'%':v.toLocaleString(uk?'uk-UA':'en-US',{maximumFractionDigits:card?.digits??0})):'—';
 const date=(d:string)=>new Date(d+'T12:00:00Z').toLocaleDateString(uk?'uk-UA':'en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
 const range=(from?:string,to?:string)=>from&&to?date(from)+' – '+date(to):'';
 const regions=new Intl.DisplayNames([uk?'uk':'en'],{type:'region'});
 const pick=(names:Record<string,[string,string]>,key:string)=>names[key]?.[uk?0:1]||key;
 const seen=visitors?.days===days?visitors:null,own=seen?.observatory,report=google?.days===days?google:null,gsc=report?.gsc,ga4=report?.ga4;
 function choose(next:Source){setSource(next);setMetric('');}

 const tabs:[Source,string][]=[['own',t('Наш облік','Our counter')],['server',t('Запити до сервера','Server requests')],['search',t('Google Пошук','Google Search')],['ga4','Google Analytics'],['countries',t('Країни','Countries')]];
 const about:Record<Source,{what:string;from:string;miss:string}>={
  own:{what:t('Що відвідувачі роблять на сайті: відкривають сторінки, натискають, запускають інструменти.','What visitors do: open pages, click, run tools.'),
   from:t('Про дію повідомляє браузер відвідувача, ми зберігаємо лише кількість за день.','The visitor’s browser reports an action and we store only the daily count.'),
   miss:currentMode()==='anonymous'?t('Не видно тих, хто відмовився від обліку або має блокувальник.','People who refused counting or use a blocker are missing.'):t('Видно лише тих, хто натиснув «Дозволити» у вікні про аналітику. Реальних людей більше.','Only people who pressed “Allow” in the analytics notice are visible. There are more real visitors.')},
  server:{what:t('Скільки разів сервер віддав сторінку. Одна людина може зробити багато запитів.','How many times the server delivered a page. One person can make many requests.'),
   from:t('Рахує сам сервер, згода не потрібна, тому це найповніше число.','The server counts by itself and needs no consent, so this is the fullest number.'),
   miss:t('Не рахуються переходи між сторінками без перезавантаження й відомі боти. Частина незнайомих ботів сюди потрапляє.','In-site navigation without a reload and known bots are not counted. Some unknown bots still get in.')},
  search:{what:t('Скільки разів Google показав нас у результатах і скільки разів люди натиснули.','How often Google showed us in results and how often people clicked.'),
   from:t('Google Search Console. Згода відвідувача не потрібна.','Google Search Console. No visitor consent is needed.'),
   miss:t('Google віддає дані із запізненням на 2–3 дні. Інших пошуковиків тут немає.','Google delivers data 2–3 days late. Other search engines are not included.')},
  ga4:{what:t('Відвідування очима Google Analytics: сесії, люди, перегляди.','Visits as Google Analytics sees them: sessions, people, views.'),
   from:t('Google Analytics 4 на нашому сайті.','Google Analytics 4 on our website.'),
   miss:t('Лише ті, хто дозволив аналітику Google. Зазвичай це менша частина відвідувачів.','Only people who allowed Google analytics, usually a smaller part of visitors.')},
  countries:{what:t('З яких країн приходять люди.','Which countries people come from.'),
   from:t('Google Пошук і Google Analytics. Наш власний облік країну не записує, бо не зберігає IP-адрес.','Google Search and Google Analytics. Our own counter does not record a country because it stores no IP addresses.'),
   miss:t('Тих, хто прийшов не з Google і не дозволив аналітику Google, у цих списках немає.','People who did not come from Google and did not allow Google analytics are not in these lists.')}
 };
 let cards:Card[]=[],points:Point[]=[],shown='',extra:ReactNode=null;
 const spanLabel=today?t('сьогодні, ще триває','today, still running'):'';
 const dayPoints=(list:{date:string;value:number|null}[])=>list.map(d=>({label:date(d.date),title:date(d.date)+': '+num(d.value),value:d.value}));
 const active=(fallback:string)=>metric&&cards.some(c=>c.key===metric)?metric:fallback;

 if(source==='own'){
  const c=today?own?.live:own?.totals,has=today?Boolean(own?.liveObserved):Boolean(own?.observedDays),flow=has&&Boolean(c?.flowViews);
  cards=[
   {key:'views',label:t('Перегляди сторінок','Page views'),note:t('кожне відкриття сторінки','every page opened'),value:has?c?.views:null},
   {key:'entries',label:t('Входи на сайт','Site entrances'),note:t('прийшли ззовні або напряму','arrived from outside or directly'),value:flow?c?.entries:null},
   {key:'navigations',label:t('Переходи всередині','Internal navigations'),note:t('з нашої сторінки на нашу','from one of our pages to another'),value:flow?c?.navigations:null},
   {key:'users',label:t('Унікальні браузери','Unique browsers'),note:t('лише зі згодою, не дорівнює людям','with consent only, not equal to people'),value:today?own?.audience?.today:own?.audience?.unique},
   {key:'interactions',label:t('Дії на сторінках','Page interactions'),note:t('натиснули або почали вводити','clicked or started typing'),value:has?c?.interactions:null},
   {key:'returning',label:t('Повернулися','Came back'),note:t('браузери, що були тут раніше','browsers seen here before'),value:c?.browserDays?c.returning:null}
  ];
  const m=active('views'),part=PART[m as keyof typeof PART];
  if(today)points=part&&own?.hourly?.date===own?.liveDate?(own?.hourly?.hours||[]).map(h=>({label:String(h.hour).padStart(2,'0'),title:String(h.hour).padStart(2,'0')+':00: '+num(h[part]),value:h[part]})):[];
  else if(m==='users')points=dayPoints((own?.audience?.daily||[]).map(d=>({date:d.date,value:d.unique})));
  else points=dayPoints((own?.daily||[]).map(d=>({date:d.date,value:d.values&&(part&&part!=='views'?d.values.flowViews:true)?(d.values as unknown as Record<string,number>)[m]??null:null})));
  shown=m;
  const sections=today?own?.liveBySection:own?.bySection,tools=Object.entries((today?own?.liveTools:own?.tools)||{});
  extra=<div className={styles.duo}>{ranking(t('Які розділи дивляться','Which sections people view'),t('перегляди','views'),Object.entries(sections||{}).map(([k,v])=>[pick(SECTION_NAMES,k),v]))}
   <section className={styles.panel}><h3>{t('Чи працюють інструменти','Do the tools work')}</h3>{tools.length?<div className={styles.tableWrap}><table><thead><tr><th>{t('Інструмент','Tool')}</th><th>{t('Запустили','Started')}</th><th>{t('Отримали результат','Got a result')}</th><th>{t('Помилки','Errors')}</th></tr></thead><tbody>{tools.map(([k,v])=><tr key={k}><td>{pick(SECTION_NAMES,k)}</td><td>{num(v.starts)}</td><td>{num(v.successes)}</td><td>{num(v.failures)}</td></tr>)}</tbody></table></div>:<p className={styles.empty}>{t('За цей період запусків не зафіксовано.','No tool runs recorded in this period.')}</p>}</section></div>;
 }
 if(source==='server'){
  const box=today?seen?.today:seen,total=(k:string)=>box?box.totals[k]??0:null;
  cards=[
   {key:'html',label:t('HTML-запити до сервера','Server HTML requests'),note:t('відкриті сторінки, не люди','pages delivered, not people'),value:total('public_html_request')},
   {key:'chart',label:t('Розраховано натальних карт','Birth charts calculated'),note:t('успішні розрахунки','successful calculations'),value:total('jyotish_chart_completed')},
   {key:'tarot',label:t('Розклади Таро','Tarot readings'),note:t('успішні розклади','successful readings'),value:total('tarot_spread_completed')},
   {key:'panchanga',label:t('Запити Панчанги','Panchanga requests'),note:t('разом з автооновленням сторінки','including automatic page refreshes'),value:total('panchanga_calculation_completed')}
  ];
  if(!today)points=dayPoints((seen?.daily||[]).map(d=>({date:d.date,value:d.count})));
  shown='html';
  const origins=Object.entries(box?.bySource||{}).map(([k,v])=>[pick(SOURCE_NAMES,k),v] as [string,number]);
  extra=<div className={styles.duo}>{ranking(t('Які розділи відкривають','Which sections are opened'),t('запити','requests'),Object.entries(box?.bySection||{}).map(([k,v])=>[pick(SECTION_NAMES,k),v]))}{ranking(t('Звідки приходять','Where they come from'),t('запити','requests'),origins)}{ranking(t('Які статті читають','Which articles people read'),t('відкриття статті','article opens'),(seen?.stories||[]).map(s=>[uk?s.uk:s.en,today?s.today:s.count]))}</div>;
 }
 if(source==='search'){
  const v=today?gsc?.live as Record<string,number>|null|undefined:gsc?.totals;
  cards=[
   {key:'impressions',label:t('Покази','Impressions'),note:t('нас побачили в результатах','we appeared in results'),value:v?.impressions},
   {key:'clicks',label:t('Кліки','Clicks'),note:t('перейшли на сайт','people opened the site'),value:v?.clicks},
   {key:'ctr',label:'CTR',note:t('частка кліків від показів','clicks divided by impressions'),value:today?null:v?.ctr,percent:true},
   {key:'position',label:t('Середня позиція','Average position'),note:t('що менше, то вище в пошуку','lower means higher in search'),value:today?null:v?.position,digits:1}
  ];
  shown=['impressions','clicks'].includes(metric)?metric:'impressions';points=today?[]:googlePoints(gsc,shown);
  const pages=gsc?.topPages?.rows||[],before=gsc?.comparison;
  extra=<>{!today&&before&&<p className={styles.lead}>{t('Попередній такий самий період (','The previous period of the same length (')}{range(before.start,before.end)}): {num(before.impressions)} {t('показів','impressions')}, {num(before.clicks)} {t('кліків','clicks')}.</p>}
   {!today&&pages.length>0&&<section className={styles.panel}><h3>{t('Сторінки з найбільшою кількістю кліків','Pages with the most clicks')}</h3><div className={styles.tableWrap}><table><thead><tr><th>{t('Сторінка','Page')}</th><th>{t('Покази','Impressions')}</th><th>{t('Кліки','Clicks')}</th><th>{t('Позиція','Position')}</th></tr></thead><tbody>{pages.map(p=><tr key={p.path}><td><a href={p.path}>{p.path}</a></td><td>{num(p.impressions)}</td><td>{num(p.clicks)}</td><td>{num(p.position,{digits:1})}</td></tr>)}</tbody></table></div></section>}</>;
 }
 if(source==='ga4'){
  const v=today?ga4?.live as Record<string,number>|null|undefined:ga4?.totals;
  cards=[
   {key:'users',label:t('Користувачі','Users'),note:t('люди за версією Google','people as Google counts them'),value:v?.users},
   {key:'sessions',label:t('Сесії','Sessions'),note:t('окремі відвідування','separate visits'),value:v?.sessions},
   {key:'views',label:t('Перегляди','Views'),note:t('відкриті сторінки','pages opened'),value:v?.views},
   {key:'now',label:t('Зараз на сайті','On the site now'),note:t('за останні 30 хвилин','in the last 30 minutes'),value:traffic?.status==='ok'?traffic.activeUsers30m:null,testId:'ga4-active30'}
  ];
  shown=['users','sessions','views'].includes(metric)?metric:'users';points=today?[]:googlePoints(ga4,shown);
  extra=!today&&ga4?.limited?<p className={styles.lead}>{t('Google округлив частину чисел, бо відвідувачів мало.','Google rounded some numbers because there are few visitors.')}</p>:null;
 }
 if(source==='countries'){
  extra=<div className={styles.duo}>{countries(t('Google Пошук','Google Search'),today?null:gsc?.countries,today?t('Google Пошук не віддає країни за сьогодні. Оберіть 7 або 30 днів.','Google Search has no country data for today. Choose 7 or 30 days.'):undefined,true)}{countries('Google Analytics',today?ga4?.todayCountries:ga4?.countries)}</div>;
 }
 function googlePoints(r:GoogleReport|undefined,key:string){
  if(!r?.start)return [];const rows=new Map((r.daily||[]).map(d=>[d.date,d[key]]));
  return dayPoints(Array.from({length:days},(_,i)=>{const d=new Date(Date.parse(r.start!+'T00:00:00Z')+i*86400000).toISOString().slice(0,10),v=rows.get(d);return {date:d,value:typeof v==='number'?v:null};}));
 }
 function ranking(title:string,unit:string,rows:[string,number][]){
  const list=rows.filter(r=>r[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,10),top=list[0]?.[1]||1;
  return <section className={styles.panel}><h3>{title}</h3>{list.length?<><p className={styles.unit}>{unit}</p><div className={styles.ranking}>{list.map(([name,n])=><div className={styles.rank} key={name}><div className={styles.rankTop}><span>{name}</span><strong>{num(n)}</strong></div><div className={styles.rankTrack}><span style={{width:Math.max(2,Math.round(n/top*100))+'%'}}/></div></div>)}</div></>:<p className={styles.empty}>{t('Даних за цей період немає.','No data for this period.')}</p>}</section>;
 }
 function countries(title:string,rows:CountryRow[]|null|undefined,empty?:string,clicks=false){
  const name=(r:CountryRow)=>r.country?regions.of(r.country)||r.country:t('Не визначено','Unknown');
  const abroad=(rows||[]).filter(r=>r.country&&r.country!=='UA').reduce((n,r)=>n+(clicks?r.clicks||0:r.value),0);
  return <section className={styles.panel} data-testid={clicks?'countries-search':'countries-ga4'}><h3>{title}</h3>{rows?.length?<><p className={styles.lead}>{t('Не з України: ','Outside Ukraine: ')}<strong>{num(abroad)}</strong> {clicks?t('кліків','clicks'):t('сесій','sessions')}</p><div className={styles.tableWrap}><table><thead><tr><th>{t('Країна','Country')}</th>{clicks&&<th>{t('Кліки','Clicks')}</th>}<th>{clicks?t('Покази','Impressions'):t('Сесії','Sessions')}</th></tr></thead><tbody>{rows.slice(0,25).map((r,i)=><tr key={(r.country||'x')+i}><td>{name(r)}</td>{clicks&&<td>{num(r.clicks)}</td>}<td>{num(r.value)}</td></tr>)}</tbody></table></div></>:<p className={styles.empty}>{empty||(rows?t('Google не повернув жодної країни за цей період.','Google returned no countries for this period.'):t('Дані ще не отримано.','No data received yet.'))}</p>}</section>;
 }
 const max=Math.max(1,...points.map(p=>p.value??0)),chosen=cards.find(c=>c.key===shown),failed=source==='own'||source==='server'?errors.own:errors.google;
 const state=source==='search'?gsc:source==='ga4'?ga4:null;
 const stateText=state?.status==='not_configured'?t('Джерело не підключено на сервері.','This source is not connected on the server.'):state?.status==='unavailable'?t('Google не відповів. Спробуємо ще раз за хвилину.','Google did not answer. We will retry in a minute.'):state?.status==='no_data'&&!today?t('Google ще не має даних за цей період.','Google has no data for this period yet.'):'';
 const dates=source==='own'?(today?own?.liveDate&&date(own.liveDate):range(own?.start,own?.end)):source==='server'?(today?own?.liveDate&&date(own.liveDate):range(seen?.daily?.[0]?.date,seen?.daily?.at(-1)?.date)):source==='countries'?'':today?state?.live&&date(state.live.date):range(state?.start,state?.end);
 const clickable=(key:string)=>source==='own'||(source==='search'?['impressions','clicks'].includes(key):source==='ga4'&&key!=='now');
 return <section className={styles.wrap} aria-label={t('Аналітика','Analytics')} data-testid="admin-live-traffic">
  <div className={styles.heading}><h2>{t('Аналітика','Analytics')}</h2><OwnerBrowser locale={locale}/></div>
  <div className={styles.controls}>
   <div className={styles.tabs} role="group" aria-label={t('Джерело даних','Data source')}>{tabs.map(([key,label])=><button key={key} type="button" aria-pressed={source===key} onClick={()=>choose(key)}>{label}</button>)}</div>
   <div className={styles.period} role="group" aria-label={t('Період','Period')}>{([['today',t('Сьогодні','Today')],[7,t('Тиждень','Week')],[30,t('Місяць','Month')]] as [Period,string][]).map(([key,label])=><button key={key} type="button" aria-pressed={period===key} onClick={()=>setPeriod(key)}>{label}</button>)}</div>
  </div>
  <dl className={styles.about}><div><dt>{t('Що це','What it is')}</dt><dd>{about[source].what}</dd></div><div><dt>{t('Звідки','Where from')}</dt><dd>{about[source].from}</dd></div><div><dt>{t('Чого тут немає','What is missing')}</dt><dd>{about[source].miss}</dd></div></dl>
  {failed&&<p role="alert" className={styles.error}>{t('Свіжі дані не завантажилися. Показано попередні.','Fresh data did not load. Showing the previous data.')}</p>}{stateText&&<p role="status" className={styles.lead}>{stateText}</p>}
  {cards.length>0&&<div data-testid="analytics-key-metrics"><p className={styles.dates}>{[dates,spanLabel].filter(Boolean).join(' · ')}</p>
   <div className={styles.stats} data-testid={source==='server'?'visitor-analytics-metrics':undefined}>{cards.map(c=>{const inner=<><span>{c.label}</span><strong data-testid={c.testId}>{num(c.value,c)}</strong><small>{c.note}</small></>;return clickable(c.key)?<button type="button" key={c.key} className={styles.stat} aria-pressed={shown===c.key} onClick={()=>setMetric(c.key)}>{inner}</button>:<div key={c.key} className={styles.stat}>{inner}</div>;})}</div>
   {points.some(p=>p.value!==null)?<section className={styles.panel}><h3>{chosen?.label}: {today?t('за годинами, час UTC','by hour, UTC'):t('за днями','by day')}</h3>
    <div className={styles.chartScroll}><div className={styles.chart} role="img" aria-label={chosen?.label}>{points.map((p,i)=><div className={styles.barCell} key={p.label+i} title={p.title}><span className={styles.barValue}>{p.value?num(p.value):''}</span><div className={styles.barTrack}>{p.value!==null&&<div className={styles.bar} style={{height:p.value?Math.max(3,p.value/max*100)+'%':'2px'}}/>}</div><span className={styles.dayLabel}>{points.length<=7||i%(today?3:5)===0||i===points.length-1&&!today?p.label:''}</span></div>)}</div></div></section>:null}
  </div>}
  {extra}
  <p className={styles.foot}>{t('Риска означає, що даних немає. Числа з різних джерел рахують різне, тому їх не додають одне до одного.','A dash means there is no data. The sources count different things, so their numbers are never added together.')} {loadedAt&&<>{t('Оновлено о ','Updated at ')}{new Date(loadedAt).toLocaleTimeString(uk?'uk-UA':'en-GB',{hour:'2-digit',minute:'2-digit'})}. </>}<button type="button" onClick={()=>void load()}>{t('Оновити','Refresh')}</button></p>
 </section>;
}
