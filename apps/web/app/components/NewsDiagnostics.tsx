'use client';
import {useCallback,useEffect,useState} from 'react';
import {readApiJson} from '../../lib/api-response';
import type {PortalLocale} from '../../lib/brand';
import type {NewsSearch} from './AdminGrowthPerformance';
import styles from './AdminAnalyticsPanel.module.css';
import NewsFunnelPanel from './NewsFunnelPanel';
import {readScdMetrics,NEWS_TOPICS,newsPrioritySignals} from '../../lib/news-admin-metrics';
type Scan={sourceKey:string;createdAt:string;status:string;candidates:number;accepted:number;duplicates:number;
 rejected:number;errors:number;failure:string|null;durationMs:number;rejectionReasons:Record<string,number>|null};
type Publisher={domain:string;lastSeenAt:string;articleCount:number;status:string;lastTitle:string|null};
type Quality={sampledArticles:number;visibleAfterGrouping:number;duplicatePresentationsAvoided:number;
 sampledPublishers:number;sampledTopics:number;within48Hours:number;
 missingUkrainianTitles:number;missingGroundedPreviews:number;noApprovedImage:number;
 observedNotPublisherDated:number;scope:string};
type StabilityTrend={state:string;recentMedian:number|null;baselineMedian:number|null;changePercent:number|null};
type Stability={version:1;watchdog:string;lastWatchdogAt:string|null;global:{rolling24h:number|null;target24h:number;immediateGap:number|null;trend:StabilityTrend};topics:{topic:string;rolling24h:number|null;target24h:number;immediateGap:number|null;trend:StabilityTrend;configuredText:number;warmReserve:number;textAtRisk:number}[];sourceCounts:Record<string,{configured:number;ok:number;quiet:number;empty:number;undated:number;unobserved:number;overdue:number;cooldown:number;error:number}>;referenceStockTrends:Record<string,StabilityTrend|null>;atRiskTotal:number;atRisk:{key:string;topic:string;format:string;status:string;reserve:boolean;lastSuccessAt:string|null;retryUntil:string|null}[]};
type ContinuousHealth={stability?:Stability;uniqueCandidates:number;truncated:boolean;counts:Record<string,number>;states:{key:string;lastAttemptAt:string;lastSuccessAt:string|null;lastStatus:string;lastError:string|null;retryUntil:string|null;rawCount:number|null;freshCount:number|null;acceptedCount:number|null}[];misses:{sourceKey:string;title:string;url:string;reason:string}[];daily:{day:string;topic:string;candidateCount:number;visibleBoth:number;videoCurrent:number|null;researchCurrent:number;socialCurrent:number;status:string;runs:number}[]};
type EditorialShadow={enabled:boolean;error?:string;ruleset?:string;generatedAt?:string;truncated?:boolean;observations?:number;incomplete?:number;unique?:number;counts?:{accept:number;review:number;reject:number;legacyAcceptedOrDuplicate:number;newlyQualified:number;legacyOnly:number;legacyUnknown:number};byTopic?:Record<string,{accept:number;review:number;reject:number}>;bySource?:Record<string,{unique:number;accept:number;review:number;reject:number;rerouted:number}>;byKind?:Record<string,number>;rerouted?:number;routes?:Record<string,number>;reasons?:Record<string,number>;publication?:{stored:number;storedPublished:number;ukTitleReady:number;enTitleReady:number;bothTitlesReady:number}};
type SemanticBudget={capacity?:number;olderCapacity?:number;dayUsed?:number;olderDayUsed?:number;olderThreeHoursUsed?:number;pending?:number;chars?:number;reason:string;nextDaySlotAt?:string|null;nextOlderDaySlotAt?:string|null;nextOlderThreeHoursSlotAt?:string|null;truncated?:boolean};
type Health={visibleFreshness?:{uk:number;en:number;bilingual:number;truncated:boolean};semanticV3?:{publicationBudget?:SemanticBudget;legacyTopicRepair?:{count:number;preview:{title:string;from:string;to:string;source:string}[]};totals?:{missingFresh24h:number;eligibleFresh24h:number};truncated?:boolean};news5r?:EditorialShadow|null;continuous?:ContinuousHealth|null;smartDiscovery?:{coverage?:{topic:string;target:number}[]};scd21?:unknown;generatedAt?:string;freshness?:{state:string;lastScanAt:string|null;lastNewArticleAt:string|null;reason:string};
 runtime?:{schedulerStartedAt:string|null;nextScanAt:string|null;scanInProgress:boolean;lastAttemptError:string|null;lastSkipReason:string|null;editorial:string|null};
 editorial?:{translationEnabled:boolean;scope:string;qualityApproved:boolean;configError?:string|null;pending:number;quarantined?:number;
  headlineBacklog?:{sampled:number;ready:number;missingUk:number;missingEn:number;eligible:number;cooldown:number;manualReview:number};
  teaserDebt?:{sampled:number;sourceBacked:number;missingUk:number;missingEn:number;titleOnly:number}};
 enabled:boolean;registeredSources:number;articleCount:number;publishers:number;
 quality?:Quality;
 sourceActivity24h?:{since:string;attempts:number;candidates:number;accepted:number;duplicates:number;rejected:number;errors:number;byStatus:Record<string,number>};
 untranslated:number;unsummarized:number;unillustrated:number;discoveredSources:Publisher[];editorialAiConfigured:boolean;
 last:{createdAt:string;sources:number;accepted:number;errors:number}|null;
 byTopic:{topic:string;count:number}[];sources:Scan[];history:Scan[]};
const reasons:Record<string,string>={off_topic:'Не відповідає тематиці',editorial_exclusion:'Редакційне виключення',editorial_review:'Потребує редакційної перевірки (не прийнято)',invalid_url:'Некоректна адреса',invalid_publisher:'Некоректний видавець',date_out_of_range:'Дата поза допустимим діапазоном',invalid_title:'Некоректний заголовок',blocked_source:'Стаття заблокованого видавця',archive_not_evergreen:'Архівна стаття не є довготривало актуальною',date_old_non_evergreen:'Старий матеріал без ознак evergreen',date_expired_event:'Подія або прогноз минули',archive_time_sensitive:'Архівний матеріал залежить від дати',archive_age_limit:'Перевищено вік архівного матеріалу',evergreen_cycle_cap:'Ліміт архівного імпорту за цикл',date_unverified:'Непідтверджена дата',date_invalid:'Некоректна дата',date_future:'Майбутня дата'};
function reasonLabel(key:string,uk:boolean){return uk?(reasons[key]||key):key.replaceAll('_',' ');}
function feedStatus(key:string,uk:boolean){return (uk?{ok:'Опрацьовано',empty:'Немає матеріалів',error:'Технічна помилка каналу',cooldown:'Пауза до повтору'}:{ok:'Processed',empty:'No items',error:'Feed error',cooldown:'Retry cooldown'})[key as 'ok'|'empty'|'error'|'cooldown']||key;}
export default function NewsDiagnostics({locale,search,days=7,newsFlow}:{locale:PortalLocale;search?:NewsSearch|null;days?:7|30;newsFlow?:{newsNavigations?:number;newsToolNavigations?:number}}){
 const uk=locale==='uk';
 const [data,setData]=useState<Health|null>(null),[loading,setLoading]=useState(true);
 const [error,setError]=useState(''),[sending,setSending]=useState(false),[notice,setNotice]=useState('');
 const refresh=useCallback(async(silent=false)=>{
  setError('');if(!silent)setLoading(true);
  try{setData(await readApiJson<Health>(await fetch('/api/v1/news/admin/health',{credentials:'same-origin',cache:'no-store'})));}
  catch(e){setError(e instanceof Error?e.message:String(e));}
  finally{setLoading(false);}
 },[]);
 useEffect(()=>{
  void refresh();
  const timer=setInterval(()=>{if(document.visibilityState==='visible')void refresh(true);},45000);
  const focus=()=>{if(document.visibilityState==='visible')void refresh(true);};
  window.addEventListener('focus',focus);
  return()=>{clearInterval(timer);window.removeEventListener('focus',focus)};
 },[refresh]);
 const date=(x:string)=>new Date(x).toLocaleString(uk?'uk-UA':'en-GB');
 async function policy(domain:string,status:'DISCOVERED'|'BLOCKED'|'TRUSTED'){
  setNotice('');setError('');
  try{
   await readApiJson(await fetch('/api/v1/news/admin/sources/'+encodeURIComponent(domain),{
    method:'PATCH',credentials:'same-origin',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({status})}));
   await refresh();
  }catch(e){setError(e instanceof Error?e.message:String(e));}
 }
 async function requestBackfill(){
  if(sending)return;
  setSending(true);setNotice('');setError('');
  try{
   const result=await readApiJson<{requested:boolean;completed:boolean;reason?:string}>(await fetch('/api/v1/news/admin/refresh?backfill=true',{
    method:'POST',credentials:'same-origin',headers:{Accept:'application/json'}
   }));
   setNotice(result.requested?(uk?'Сканування розпочато; статус оновиться автоматично.':
    'Scan started; the status will update automatically.'):
    (uk?'Цикл уже виконується: ':'A scan is already running: ')+(result.reason||''));
   await refresh(true);
  }catch(e){setError(e instanceof Error?e.message:String(e));}
  finally{setSending(false);}
 }
 const scd=readScdMetrics(data?.scd21),fmt=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?v.toLocaleString(uk?'uk-UA':'en-US'):'—',t=(u:string,e:string)=>uk?u:e;
 const priorities=data&&!error?newsPrioritySignals(scd,search,data.freshness?.state):[];
 const stability=!error&&data?.continuous?.stability?.version===1?data.continuous.stability:null;
 const shadow=!error?data?.news5r:null;
 const budget=!error?data?.semanticV3?.publicationBudget:null;
 const topicName=(key:string)=>NEWS_TOPICS.find(x=>x[0]===key)?.[uk?1:2]||key;
 const trendLabel=(value:string)=>({declining:t('Стійке падіння','Sustained decline'),below_target:t('Нижче цілі','Below target'),stable:t('Стабільно','Stable'),insufficient_history:t('Недостатньо історії','Insufficient history'),ok:t('Вчасно','On time'),stale:t('Моніторинг прострочено','Watchdog overdue'),unobserved:t('Ще не виміряно','Not observed'),cooldown:t('Пауза провайдера','Provider cooldown'),overdue:t('Пропущена перевірка','Overdue poll'),quiet:t('Давно немає датованих матеріалів','No recent dated material'),empty:t('Остання перевірка без придатних матеріалів','Last poll returned no usable items'),undated:t('Немає підтвердженої дати видавця','No confirmed publisher date'),error:t('Помилка','Error'),no_recent_success:t('Немає недавнього успіху','No recent success')} as Record<string,string>)[value]||value;
 const metricCards=[[t('Опубліковано','Published'),data?.articleCount],[t('Свіжі UA+EN · сьогодні (Київ)','Fresh UK+EN · today (Kyiv)'),scd?.freshTodayBothKyiv],[t('Видимі UA+EN · 24 год','Visible UK+EN · 24h'),data?.visibleFreshness?.bilingual??scd?.freshBoth24h],[t('Evergreen · 24 год','Evergreen · 24h'),scd?.evergreen24h],[t('Власні · 24 год','Original · 24h'),scd?.original24h],[t('Активні джерела / видавці','Active feeds / publishers'),scd?.activeSources==null||scd.activePublishers==null?null:fmt(scd.activeSources)+' / '+fmt(scd.activePublishers)]];
 return <section className={styles.panel+' '+styles.newsCompact} aria-label={uk?'Діагностика GalaxiNews':'GalaxiNews diagnostics'} data-testid="news-admin-diagnostics">
  <div className={styles.panelHeading}><h3>GalaxiNews</h3><span>{data?.generatedAt?date(data.generatedAt):'—'}</span></div>
  <div className={styles.newsMetrics}>{metricCards.map(([label,value])=><div key={String(label)}><span>{label}</span><strong>{typeof value==='string'?value:fmt(value)}</strong></div>)}</div>
  <p><strong>{t('Сканування','Scanning')}:</strong> {data?.runtime?.scanInProgress?t('Виконується','Running'):data?.enabled===false?t('Вимкнено','Disabled'):data?.last?date(data.last.createdAt):'—'} {data?.last&&' · '+fmt(data.last.accepted)+' '+t('прийнято','accepted')+' · '+fmt(data.last.errors)+' '+t('помилок','errors')}. <strong>{t('Наповнення','Content coverage')}:</strong> {scd?.fresh24h==null?t('SCD 2.1: немає даних','SCD 2.1: unavailable'):fmt(scd.fresh24h)+' '+t('свіжих за 24 год','fresh in 24h')}.</p>
  <NewsFunnelPanel uk={uk} topicName={topicName}/>
  {budget&&<section data-testid="news6-publication-budget" aria-label={t('Квоти публікації V3','V3 publication quotas')}>
   <h3>{t('Квоти публікації V3','V3 publication quotas')}</h3>
   <div className={styles.newsMetrics}>
    {[[t('Використано за 24 год','Used in 24h'),budget.dayUsed,'80'],[t('Старіші за добу','Older in 24h'),budget.olderDayUsed,'16'],[t('Старіші за 3 год','Older in 3h'),budget.olderThreeHoursUsed,'2'],[t('Місць за цикл','Slots this cycle'),budget.capacity,'12'],[t('Старіші: місць','Older slots'),budget.olderCapacity,''],[t('Очікують перекладу','Pending translations'),budget.pending,'24'],[t('Оцінка доступних символів','Estimated character headroom'),budget.chars,'']].map(([label,v,max])=><div key={String(label)}><span>{label}</span><strong>{fmt(v)}{max?' / '+max:''}</strong></div>)}
   </div>
   <p>{t('Причина / стан','Reason / state')}: <b>{reasonLabel(budget.reason,uk)}</b>{budget.nextDaySlotAt&&' · '+t('Наступне добове місце','Next daily slot')+': '+date(budget.nextDaySlotAt)}{budget.nextOlderThreeHoursSlotAt&&' · '+t('Наступне місце старішої черги','Next older slot')+': '+date(budget.nextOlderThreeHoursSlotAt)}</p>
   <p className={styles.caption}>{t('Свіжі кандидати, ще не збережені (попередня оцінка за актуальними вердиктами)','Fresh candidates not yet stored (preview from current verdicts)')}: {fmt(data?.semanticV3?.totals?.missingFresh24h)}. {t('Оцінка не є дозволом на публікацію або гарантованим залишком Azure.','Estimate is not publication approval or confirmed Azure balance.')}{budget.truncated||data?.semanticV3?.truncated?' '+t('Вибірку обмежено.','Sample truncated.'):''}</p>
   {data?.semanticV3?.legacyTopicRepair&&<details><summary>{t('Попередній перегляд виправлень категорій','Category repair preview')}: {fmt(data.semanticV3.legacyTopicRepair.count)}</summary><ul>{data.semanticV3.legacyTopicRepair.preview.map((r,i)=><li key={i}>{r.title} · {topicName(r.from)} → {topicName(r.to)} · {r.source}</li>)}</ul><p>{t('Зміни ще не застосовано.','No records have been changed.')}</p></details>}
  </section>}
  <h3>{t('Пріоритети GalaxiNews','GalaxiNews priorities')}</h3>
  {priorities.length?<ul data-testid="news-growth-priorities">{priorities.map((p,i)=><li key={p.code+i}>{p.code==='scan_health'?t('Перевірити технічний стан сканування.','Inspect scan health.'):p.code==='scd_unavailable'?t('Перевірити підключення статистики SCD 2.1; дефіцити ще невідомі.','Verify SCD 2.1 reporting; category gaps are unknown.'):p.code==='translation_limit'?t('Ліміт перекладу вичерпано; перевірити бюджет і чергу без автоматичного збільшення витрат.','Translation limit reached; inspect budget and backlog without increasing spend.'):p.code==='fresh_gap'?(NEWS_TOPICS.find(x=>x[0]===p.topic)?.[uk?1:2]||p.topic)+': '+fmt(p.observed)+' / '+fmt(p.target)+' — '+t('перевірити джерела та переклад.','Inspect sources and translation.'):p.code==='search_decline'?t('Покази новин знизилися понад 30%; перевірити запити й індексацію.','News impressions fell over 30%; inspect queries and indexing.'):t('Низький CTR новин; перевірити заголовки і відповідність запитам.','Low news CTR; review titles and search intent.')}</li>)}</ul>:<p className={styles.caption}>{t('Немає підтверджених сигналів або даних недостатньо.','No supported signals or insufficient data.')}</p>}
  <h3>{t('Категорії · останні 24 години','Categories · last 24h')}</h3>
  <div className={styles.newsTableWrap}><table className={styles.newsTable}><thead><tr>{[t('Категорія','Category'),'UA','EN',t('Обидві / 24 год','Both / 24h'),t('Сьогодні (Київ)','Today (Kyiv)'),t('Дефіцит до 5','Gap to 5'),t('Нові двомовні / ціль','New bilingual / target'),'Evergreen',t('Джерела','Feeds'),t('Переклад','Pending')].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{NEWS_TOPICS.map(([key,ua,en])=>{const v=scd?.categories[key];return <tr key={key}><td>{uk?ua:en}</td><td>{fmt(v?.freshUk)}</td><td>{fmt(v?.freshEn)}</td><td>{fmt(v?.freshBoth)}</td><td>{fmt(v?.freshTodayBothKyiv)}</td><td>{fmt(v?.freshBoth==null?null:Math.max(0,5-v.freshBoth))}</td><td>{fmt(v?.addedBoth24h)} / {fmt(data?.smartDiscovery?.coverage?.find(c=>c.topic===key)?.target)}</td><td>{fmt(v?.evergreen)}</td><td>{fmt(v?.activeSources)}</td><td>{fmt(v?.pendingTranslation)}</td></tr>;})}</tbody></table></div>
  <p className={styles.caption}>{t('Свіжі сюжети: мінімум 5 обома мовами за добу. Окрема динамічна ціль враховує також архів. Нові двомовні — знайдені за 24 години й доступні зараз; не підсумовуємо UA та EN.','Fresh reporting: at least 5 bilingual stories daily. The separate dynamic target includes archives. New bilingual means discovered within 24h and visible now; UA and EN are not summed.')}</p>
  <h3>{t('Агрегація · 24 години','Aggregation · 24h')}</h3>
  <p>{t('Знайдено','Found')} <b>{fmt(data?.sourceActivity24h?.candidates)}</b> · {t('Відхилено','Rejected')} <b>{fmt(data?.sourceActivity24h?.rejected)}</b> · {t('Дублі','Duplicates')} <b>{fmt(data?.sourceActivity24h?.duplicates)}</b> · {t('Прийнято','Accepted')} <b>{fmt(data?.sourceActivity24h?.accepted)}</b> · {t('Нові доступні обома мовами','New available in both languages')} <b>{fmt(scd?.available24h)}</b> · {t('Зафіксовані переклади заголовків (від SCD 2.3)','Recorded headline translations (since SCD 2.3)')} <b>{scd?.translated24h==null?t('немає даних','unavailable'):fmt(scd.translated24h)}</b></p>
  <p className={styles.caption}>{t('Спроби агрегації не є унікальними сюжетами. Затримка першої публічної появи, хв (якщо зафіксовано): ','Aggregation attempts are not unique stories. First public visibility delay, min (if recorded): ')}{fmt(scd?.medianDelayMinutes)} · {t('Бюджет перекладу: ','Translation budget: ')}{fmt(scd?.translationBudgetUsed)} / {fmt(scd?.translationBudgetLimit)}</p>
  <section aria-label={t('Редакційний відбір','Editorial selection')} data-testid="news5r-editorial-shadow">
   <h3>{t('Редакційний відбір · NEWS5-R','Editorial selection · NEWS5-R')}</h3>
   {!shadow||shadow.error?<p className={styles.caption}>{t('Дані нового відбору недоступні.','New selection data unavailable.')}</p>:!shadow.enabled?<p className={styles.caption}>{t('Новий відбір ще не активовано для спостереження.','Shadow observation is not enabled yet.')}</p>:<>
    <p className={styles.caption}>{shadow.ruleset} · {shadow.generatedAt?date(shadow.generatedAt):'—'} · {t('Останні 7 днів, до 3000 записів джерело/URL. Дедуплікація за URL; не оцінка точності за ручною розміткою.','Last 7 days, up to 3000 source/URL rows. Deduplicated by URL; not human-labelled accuracy.')}{shadow.truncated?' · '+t('Вибірка обмежена','Sample truncated'):''}</p>
    <div className={styles.newsMetrics}>{[[t('Унікальні кандидати','Unique candidates'),shadow.unique],[t('Придатні','Eligible'),shadow.counts?.accept],[t('На перевірці','Review'),shadow.counts?.review],[t('Відхилені','Rejected'),shadow.counts?.reject],[t('Нові придатні після старої відмови','Eligible after legacy rejection'),shadow.counts?.newlyQualified],[t('Змінено тему','Rerouted'),shadow.rerouted]].map(([label,n])=><div key={String(label)}><span>{label}</span><strong>{fmt(n)}</strong></div>)}</div>
    <p>{t('Спостережень джерело/URL','Source/URL observations')}: {fmt(shadow.observations)} · {t('Неповні метадані','Incomplete metadata')}: {fmt(shadow.incomplete)} · {t('Невідоме старе рішення','Unknown legacy outcome')}: {fmt(shadow.counts?.legacyUnknown)} · {t('Лише старий відбір','Legacy-only')}: {fmt(shadow.counts?.legacyOnly)}</p>
    {shadow.publication&&<p>{t('Серед нових придатних уже в БД','Among eligible, stored')}: <b>{fmt(shadow.publication.stored)}</b> · {t('Статус PUBLISHED','PUBLISHED status')}: {fmt(shadow.publication.storedPublished)} · {t('Готові заголовки UA / EN / обидві','Titles ready UK / EN / both')}: {fmt(shadow.publication.ukTitleReady)} / {fmt(shadow.publication.enTitleReady)} / {fmt(shadow.publication.bothTitlesReady)}. <small>{t('Це не підтвердження фактичного показу на сторінці.','This does not establish actual page visibility.')}</small></p>}
    {shadow.byKind&&<p>{t('Придатні за форматом','Eligible by kind')}: {t('новини','news')} {fmt(shadow.byKind.news??0)} · {t('навчальні','evergreen')} {fmt(shadow.byKind.evergreen??0)} · {t('актуальні події','events')} {fmt(shadow.byKind.event??0)}</p>}
    <div className={styles.newsTableWrap}><table className={styles.newsTable}><thead><tr>{[t('Кінцева тема','Assigned topic'),t('Придатні','Eligible'),t('На перевірці','Review'),t('Відхилені','Rejected')].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{Object.entries(shadow.byTopic??{}).map(([key,v])=><tr key={key}><td>{topicName(key)}</td><td>{fmt(v.accept)}</td><td>{fmt(v.review)}</td><td>{fmt(v.reject)}</td></tr>)}</tbody></table></div>
    <details><summary>{t('Розподіл за джерелами, переходи між темами та діагностика','Source breakdown, topic routing and diagnostics')}</summary>
    <p className={styles.caption}>{t('Унікальна URL віднесена до одного репрезентативного джерела. Причини нижче — групи ознак нового рішення, не повна історія.','Each unique URL is attributed to one representative source. Reasons below are decision evidence groups, not the entire history.')}</p>
    <div className={styles.newsTableWrap}><table className={styles.newsTable}><thead><tr>{[t('Джерело','Source'),t('Унікальні','Unique'),t('Придатні','Eligible'),t('На перевірці','Review'),t('Відхилені','Rejected'),t('Інша тема','Rerouted')].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{Object.entries(shadow.bySource??{}).sort((a,b)=>b[1].unique-a[1].unique).map(([key,v])=><tr key={key}><td>{key}</td><td>{fmt(v.unique)}</td><td>{fmt(v.accept)}</td><td>{fmt(v.review)}</td><td>{fmt(v.reject)}</td><td>{fmt(v.rerouted)}</td></tr>)}</tbody></table></div>
    <p>{Object.entries(shadow.routes??{}).map(([key,n])=>key.split(' → ').map(topicName).join(' → ')+': '+fmt(n)).join(' · ')||'—'}</p>
    <p>{Object.entries(shadow.reasons??{}).sort((a,b)=>b[1]-a[1]).map(([key,n])=>reasonLabel(key,uk)+': '+fmt(n)).join(' · ')||'—'}</p>
    </details>
   </>}
  </section>
  <section aria-label={t('Стабільність потоку','Content continuity')} data-testid="news-stability">
   <h3>{t('Стабільність потоку','Content continuity')} · SCD 3.4</h3>
   {!stability?<p className={styles.caption}>{t('Дані моніторингу недоступні. Це не означає, що потік стабільний.','Monitoring data unavailable. This does not mean the feed is stable.')}</p>:<>
    <p role={stability.watchdog==='stale'||stability.global.trend.state==='declining'?'alert':'status'}><b>{t('Моніторинг','Watchdog')}: {trendLabel(stability.watchdog)}</b> · {stability.lastWatchdogAt?date(stability.lastWatchdogAt):'—'} · {t('Свіжі двомовні за 24 год','Fresh bilingual / 24h')}: {fmt(stability.global.rolling24h)} / {stability.global.target24h} · {trendLabel(stability.global.trend.state)} {stability.global.trend.changePercent==null?'':fmt(stability.global.trend.changePercent)+'%'}</p>
    <p className={styles.caption}>{t('Падіння: медіана останніх 3 завершених діб проти попередніх 7, за достатнього покриття моніторингом. Сьогоднішній неповний день не входить у порівняння.','Decline: median of the last 3 completed days against the preceding 7, with sufficient watchdog coverage. The partial current day is excluded.')}</p>
    <div className={styles.newsTableWrap}><table className={styles.newsTable}><thead><tr>{[t('Тема','Topic'),t('24 год / ціль','24h / target'),t('Тенденція','Trend'),t('Джерела','Feeds'),t('Резерв','Reserve'),t('Потребують уваги','At risk')].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{stability.topics.map(s=><tr key={s.topic}><td>{NEWS_TOPICS.find(x=>x[0]===s.topic)?.[uk?1:2]||s.topic}</td><td>{fmt(s.rolling24h)} / {s.target24h}</td><td>{trendLabel(s.trend.state)} {s.trend.changePercent==null?'':fmt(s.trend.changePercent)+'%'}</td><td>{s.configuredText}</td><td>{s.warmReserve}</td><td>{s.textAtRisk}</td></tr>)}</tbody></table></div>
    <p>{t('Доступність інших форматів:','Other format availability:')} {Object.entries(stability.referenceStockTrends).map(([k,v])=>k+': '+(k==='video'?t('агреговані показники не обчислюються','aggregate metrics not calculated'):v?trendLabel(v.state):t('не підключено','not configured'))).join(' · ')}</p>
    <div className={styles.newsTableWrap}><table className={styles.newsTable}><thead><tr>{[t('Формат','Format'),t('Підключено','Configured'),t('Вчасні з датами, де застосовно','On time, dated where applicable'),t('Порожні / без дати / давні','Empty / undated / quiet'),t('Помилки / паузи','Errors / cooldown'),t('Не перевірені / прострочені','Unobserved / overdue')].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{Object.entries(stability.sourceCounts).map(([format,v])=><tr key={format}><td>{format}</td><td>{v.configured}</td><td>{v.ok}</td><td>{v.empty+v.undated+v.quiet}</td><td>{v.error+v.cooldown}</td><td>{v.unobserved+v.overdue}</td></tr>)}</tbody></table></div>
    <p className={styles.caption}>{t('Для досліджень і партнерських дописів це зміна доступного запасу, не кількість нових публікацій за день. Для YouTube вимірюємо лише власний технічний стан перевірок.','For research and partner posts this is available stock, not unique daily publications. YouTube health covers only our own polling operations.')}</p>
    <details><summary>{t('Джерела, що потребують уваги','Sources needing attention')} ({stability.atRiskTotal})</summary>
     <div className={styles.newsTableWrap}><table className={styles.newsTable}><thead><tr>{[t('Джерело','Source'),t('Стан','Status'),t('Останній успіх','Last success'),t('Пауза до','Retry after')].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{stability.atRisk.map(s=><tr key={s.key}><td>{s.key}{s.reserve?' · '+t('резерв','reserve'):''}</td><td>{trendLabel(s.status)}</td><td>{s.lastSuccessAt?date(s.lastSuccessAt):'—'}</td><td>{s.retryUntil?date(s.retryUntil):'—'}</td></tr>)}</tbody></table></div>
     {stability.atRiskTotal>stability.atRisk.length&&<p className={styles.caption}>{t('Показано перші 80 джерел.','First 80 sources shown.')}</p>}
    </details>
   </>}
  </section>
  {data?.continuous&&<details className={styles.advanced} data-testid="news-continuous-health"><summary>SCD 3.0 · {t('Потік контенту','Content pipeline')}</summary>
   <p>{t('Унікальні URL з датою видавця за 24 год','Unique publisher-dated URLs in 24h')}: <b>{fmt(data.continuous.uniqueCandidates)}</b>{data.continuous.truncated?' · '+t('Вибірку обмежено','Sample capped'):''}</p>
   <p>{Object.entries(data.continuous.counts).map(([k,v])=>k+': '+v).join(' · ')}</p>
   <h4>{t('Історія за київським днем','History by Kyiv day')}</h4><p className={styles.caption}>{t('Текст: спостережені двомовні сюжети цього дня; інші формати: доступні на момент перевірки. Відсутній рядок означає відсутність вимірювання.','Text: observed bilingual stories of that day; other formats: available when checked. Missing row means no measurement.')}</p>
   <div className={styles.newsTableWrap}><table className={styles.newsTable}><thead><tr>{[t('День','Day'),t('Тема','Topic'),t('Кандидати','Candidates'),'UA+EN',t('Відео','Videos'),t('Дослідження','Research'),t('Дописи','Posts'),t('Стан','Status')].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{data.continuous.daily.map(d=><tr key={d.day+d.topic}><td>{d.day}</td><td>{d.topic}</td><td>{d.candidateCount}</td><td>{d.visibleBoth}</td><td>{fmt(d.videoCurrent)}</td><td>{d.researchCurrent}</td><td>{d.socialCurrent}</td><td>{d.status}</td></tr>)}</tbody></table></div>
   <h4>{t('Стан джерел','Source state')}</h4><div className={styles.newsTableWrap}><table className={styles.newsTable}><thead><tr>{[t('Канал','Channel'),t('Перевірка','Checked'),t('Статус','Status'),t('Свіжі','Fresh'),t('Прийняті','Accepted'),t('Пауза до','Retry after')].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{data.continuous.states.map(s=><tr key={s.key}><td>{s.key}</td><td>{date(s.lastAttemptAt)}</td><td title={s.lastError||''}>{s.lastStatus}</td><td>{fmt(s.freshCount)}</td><td>{fmt(s.acceptedCount)}</td><td>{s.retryUntil?date(s.retryUntil):'—'}</td></tr>)}</tbody></table></div>
   <h4>{t('Вибірка невидимих кандидатів','Sample of non-visible candidates')}</h4>{data.continuous.misses.map((m,i)=><p key={m.sourceKey+i}>{m.title} · {m.reason} · {m.sourceKey}</p>)}
  </details>}
  <h3>{t('Пошук Google','Google Search')} · {days} {t('днів','days')}</h3>
  <p className={styles.caption}>{search?search.start+' — '+search.end:t('Завершені дані недоступні','Final data unavailable')}</p>
  <div className={styles.newsMetrics}>{[[t('Покази','Impressions'),search?.totals?.impressions],[t('Кліки','Clicks'),search?.totals?.clicks],['CTR',search?.totals?.ctr==null?null:(search.totals.ctr*100).toFixed(2)+'%'],[t('Позиція','Position'),search?.totals?.position],[t('Кліки попереднього періоду','Prior period clicks'),search?.previous?.clicks],[t('Покази попереднього періоду','Prior period impressions'),search?.previous?.impressions]].map(([label,value])=><div key={String(label)}><span>{label}</span><strong>{typeof value==='string'?value:fmt(value)}</strong></div>)}</div>
  <p className={styles.caption}>{t('Попередні дані сьогодні: ','Preliminary today: ')}{search?.live?.date||'—'} · {fmt(search?.live?.impressions)} {t('показів','impressions')} · {fmt(search?.live?.clicks)} {t('кліків','clicks')}. {t('Переходи з новин до інструментів за завершені дні UTC: ','News-to-tool navigation over completed UTC days: ')}{(newsFlow?.newsNavigations||newsFlow?.newsToolNavigations)?fmt(newsFlow?.newsToolNavigations):'—'}</p>
  {search?.daily&&<div className={styles.chartScroll}><div className={styles.chart} role="img" aria-label={t('Покази новин за днями','Daily news impressions')}>{Array.from({length:days},(_,i)=>{const day=new Date(Date.parse(search.start+'T00:00:00Z')+i*86400000).toISOString().slice(0,10),v=search.daily?.find(d=>d.date===day)?.impressions,max=Math.max(1,...(search.daily||[]).map(d=>d.impressions));return <div className={styles.barCell} key={day} title={day+': '+fmt(v)}><span className={styles.barValue}>{fmt(v)}</span><div className={styles.barTrack}>{v!=null&&<div className={styles.bar} style={{height:v?Math.max(3,v/max*100)+'%':'2px'}}/>}</div><span className={styles.dayLabel}>{days===7||i%5===0?day.slice(5):'·'}</span></div>;})}</div></div>}
  <details className={styles.advanced}><summary>{t('Пошукові сторінки, запити та розподіл','Search pages, queries and breakdown')}</summary>
  <p className={styles.caption}>{t('Вибірка, не повний перелік. Категорії визначаються лише з явного маршруту; решта — other.','Sample, not exhaustive. Categories use explicit routes only; remaining pages are other.')}</p>
  {search?.sample?.pages.map(p=><p key={p.path}><a href={p.path}>{p.path}</a> · {fmt(p.clicks)} {t('кліків','clicks')} / {fmt(p.impressions)} {t('показів','impressions')}</p>)}
  {search?.sample&&<>{[...search.sample.byLanguage,...search.sample.byCategory].map((v,i)=><p key={v.key+i}>{v.key}: {fmt(v.clicks)} / {fmt(v.impressions)}</p>)}</>}
  <p>{t('Запити, наявні в поточній, але не в попередній вибірці (не гарантовано нові)','Queries present in the current but not previous sample (not necessarily new)')} · {fmt(search?.querySample.current)} / {fmt(search?.querySample.previous)}</p>
  <p>{t('Нові у вибірці','New to the sample')}: <b>{fmt(search?.querySample.newlyObserved)}</b>{search?.querySample.mayBeTruncated?' · '+t('Вибірка обмежена','Sample capped'):''}. {t('Google приховує частину запитів; покази не означають кліки або індексацію всіх сторінок.','Google withholds some queries; impressions are not clicks or proof that all pages are indexed.')}</p>
  {search?.newQueries?.map(q=><p key={q.query}>{q.query} · {fmt(q.impressions)}</p>)}
  </details>
  <details className={styles.advanced}><summary>{t('Технічна діагностика та джерела','Technical diagnostics and sources')}</summary>
  <p><button type="button" onClick={()=>void refresh()} disabled={loading}>{uk?'Оновити діагностику':'Refresh diagnostics'}</button>{' '}
   <button type="button" onClick={()=>void requestBackfill()} disabled={sending}>{uk?'Повторити початкове наповнення':'Run backfill again'}</button></p>
  {notice&&<p role="status">{notice}</p>}
  {error&&<p role="alert">{error}</p>}
  {loading?<p>{uk?'Завантаження…':'Loading…'}</p>:data&&<>
   <div role="status" data-testid="news-operational-health" style={{border:'1px solid #65819d',borderRadius:12,padding:16,margin:'14px 0',background:'#182b40'}}>
    <strong>{uk?'Стан оновлення новин: ':'News refresh health: '}{data.freshness?.state||'unknown'}</strong>
    <p>{data.freshness?.state==='disabled'?(uk?'Автоматичний збір вимкнено. Перевір змінну NEWS_INGESTION_ENABLED на Oracle.':'Automatic ingestion disabled. Check NEWS_INGESTION_ENABLED on Oracle.'):
     data.freshness?.state==='never_scanned'?(uk?'Немає завершених сканувань. Перевір запуск API.':'No completed scans. Inspect API startup.'):
     data.freshness?.state==='scan_stale'?(uk?'Сканування прострочене: перевір таймер, базу даних і lease.':'Scan overdue: inspect timer, database and lease.'):
     data.freshness?.state==='feed_stale'?(uk?'Сканування є, але немає нових матеріалів: перевір джерела, фільтри та відхилення.':'Scans are running, but no new articles: inspect sources, filters and rejections.'):
     data.freshness?.state==='degraded'?(data.freshness.reason==='fresh_supply_below_target'?(uk?'Видимих свіжих новин менше цілі.':'Visible fresh articles are below target.'):(uk?'Деякі джерела повертають помилки.':'Some sources report errors.')):
     (uk?'Оновлення в очікуваному режимі.':'Updates are within the expected window.')}</p>
    <p className="as-muted">{uk?'Останнє сканування: ':'Last completed scan: '}{data.freshness?.lastScanAt?date(data.freshness.lastScanAt):'—'}
     {' · '}{uk?'Остання нова стаття: ':'Last new article: '}{data.freshness?.lastNewArticleAt?date(data.freshness.lastNewArticleAt):'—'}</p>
    <p className="as-muted">{uk?'Планувальник з: ':'Scheduler since: '}{data.runtime?.schedulerStartedAt?date(data.runtime.schedulerStartedAt):'—'}
     {' · '}{uk?'Наступне сканування: ':'Next scan: '}{data.runtime?.nextScanAt?date(data.runtime.nextScanAt):'—'}
     {' · '}{uk?'Виконується: ':'Running: '}{data.runtime?.scanInProgress?'YES':'NO'}</p>
    {data.runtime?.lastAttemptError&&<p role="alert">{uk?'Помилка циклу: ':'Cycle error: '}{data.runtime.lastAttemptError}</p>}
    {data.runtime?.lastSkipReason&&<p>{uk?'Пропуск: ':'Skip: '}{data.runtime.lastSkipReason}</p>}
    {data.runtime?.editorial&&<p>{uk?'Переклад: ':'Translation: '}{data.runtime.editorial}</p>}
    {data.editorial?.headlineBacklog&&<p data-testid="news-nmt-backlog">
     <strong>{uk?'Стан заголовків (останні ':'Headline state (latest '}{data.editorial.headlineBacklog.sampled}):</strong>
     {' '}{uk?'потрібен UK: ':'needs UK: '}{data.editorial.headlineBacklog.missingUk}
     {' · '}{uk?'потрібен EN: ':'needs EN: '}{data.editorial.headlineBacklog.missingEn}
     {' · '}{uk?'готові до обробки: ':'eligible: '}{data.editorial.headlineBacklog.eligible}
     {' · '}{uk?'очікують повтору: ':'on cooldown: '}{data.editorial.headlineBacklog.cooldown}
     {' · '}{uk?'ручна перевірка: ':'manual review: '}{data.editorial.headlineBacklog.manualReview}
    </p>}
    {data.editorial?.teaserDebt&&<p data-testid="news-teaser-coverage">
      <strong>{uk?'Описи з підтверджених джерел: ':'Source-backed excerpts: '}{data.editorial.teaserDebt.sourceBacked}</strong>
      {' · '}{uk?'Немає UK: ':'Missing UK: '}{data.editorial.teaserDebt.missingUk}
      {' · '}{uk?'Немає EN: ':'Missing EN: '}{data.editorial.teaserDebt.missingEn}
      {' · '}{uk?'Без опису джерела: ':'No publisher excerpt: '}{data.editorial.teaserDebt.titleOnly}
     </p>}
    {data.editorial?.configError&&<p role="alert">{uk?'Помилка конфігурації NMT: ':'NMT config error: '}{data.editorial.configError}</p>}
    {data.editorial&&<p>{uk?'Режим локалізації: ':'Localization scope: '}{data.editorial.scope}
     {' · '}{uk?'Необроблених заголовків: ':'Unlocalized titles: '}{data.editorial.pending}
     {' · '}{uk?'Потрібна ручна перевірка: ':'Manual review needed: '}{data.editorial.quarantined??0}</p>}
   </div>
   <div className="as-admin-grid">
    <div className="as-admin-metric"><span>{uk?'Опублікованих':'Published'}</span><strong>{data.articleCount}</strong></div>
    <div className="as-admin-metric"><span>{uk?'Переклад NMT':'NMT translation'}</span>
    <strong>{data.editorial?.translationEnabled?(data.editorial.qualityApproved?'READY':'APPROVAL REQUIRED'):'OFF'}</strong></div>
    <div className="as-admin-metric"><span>{uk?'Видавців':'Publishers'}</span><strong>{data.publishers}</strong></div>
    <div className="as-admin-metric"><span>{uk?'Налаштованих каналів':'Candidate channels'}</span><strong>{data.registeredSources}</strong></div>
    <div className="as-admin-metric"><span>{uk?'Без української назви':'Missing Ukrainian titles'}</span><strong>{data.untranslated}</strong></div>
    <div className="as-admin-metric"><span>{uk?'Без опису':'Missing teasers'}</span><strong>{data.unsummarized}</strong></div>
    <div className="as-admin-metric"><span>{uk?'Без обкладинки':'Missing cover'}</span><strong>{data.unillustrated}</strong></div>
    <div className="as-admin-metric"><span>{uk?'Збір увімкнено':'Ingestion enabled'}</span><strong>{data.enabled?'ON':'OFF'}</strong></div>
   </div>
   {data.quality&&<>
    <h3>{uk?'Якість стрічки (останні 600 публікацій)':'Feed quality (latest 600 articles)'}</h3>
    <div className="as-admin-grid" data-testid="news-quality-summary">
     <div className="as-admin-metric"><span>{uk?'Унікальних сюжетів':'Distinct stories'}</span><strong>{data.quality.visibleAfterGrouping}</strong></div>
     <div className="as-admin-metric"><span>{uk?'Повтори згруповано':'Related cards grouped'}</span><strong>{data.quality.duplicatePresentationsAvoided}</strong></div>
     <div className="as-admin-metric"><span>{uk?'За останні 48 годин':'Within 48 hours'}</span><strong>{data.quality.within48Hours}</strong></div>
     <div className="as-admin-metric"><span>{uk?'Лише дата спостереження':'Observed date only'}</span><strong>{data.quality.observedNotPublisherDated}</strong></div>
     <div className="as-admin-metric"><span>{uk?'Без джерельного опису':'Missing sourced preview'}</span><strong>{data.quality.missingGroundedPreviews}</strong></div>
    </div>
    <p className="as-muted">{uk?'Лише останні 600 записів; ці числа не підтверджують видавничих ліцензій.':
     'Latest 600 records only; these counts do not establish publisher licensing.'}</p>
   </>}
   <p className="as-muted">{data.last?(uk?'Останнє повне сканування: ':'Last completed scan: ')+date(data.last.createdAt)+
    ' · '+data.last.sources+' '+(uk?'каналів':'channels')+', '+data.last.accepted+' '+(uk?'нових':'new')+', '+data.last.errors+' '+(uk?'помилок':'errors'):
    (uk?'Завершених сканувань ще не було.':'No completed scans yet.')}</p>
   <p>{data.byTopic.map(x=><span key={x.topic} style={{display:'inline-block',margin:'0 10px 8px 0'}}>{x.topic}: <b>{x.count}</b></span>)}</p>
   <h3>{uk?'Динамічний реєстр видавців':'Discovered publishers'}</h3>
   <p className="as-muted">{uk?'Видавці виявляються через незалежний світовий індекс і нові релевантні публікації. Виявлення не означає автоматичного дозволу на зображення чи повні тексти.':
   'Publishers are discovered automatically from global indexes. Discovery does not grant rights to images or article bodies.'}</p>
   <div className="as-table-wrap"><table><thead><tr><th>{uk?'Домен':'Domain'}</th><th>{uk?'Статей':'Articles'}</th><th>{uk?'Статус':'Status'}</th><th>{uk?'Дія':'Action'}</th></tr></thead>
   <tbody>{data.discoveredSources.map(pub=><tr key={pub.domain}>
    <td><strong>{pub.domain}</strong><small style={{display:'block'}}>{date(pub.lastSeenAt)}</small></td>
    <td>{pub.articleCount}</td><td>{pub.status}</td><td>
    <button type="button" onClick={()=>void policy(pub.domain,pub.status==='BLOCKED'?'DISCOVERED':'BLOCKED')}>
     {pub.status==='BLOCKED'?(uk?'Розблокувати':'Unblock'):(uk?'Заблокувати':'Block')}</button>{' '}
    {pub.status!=='BLOCKED'&&<button type="button" onClick={()=>void policy(pub.domain,pub.status==='TRUSTED'?'DISCOVERED':'TRUSTED')}>
     {pub.status==='TRUSTED'?(uk?'Скасувати довіру':'Untrust'):(uk?'Перевірені метадані':'Trust metadata')}</button>}
    </td></tr>)}</tbody></table></div>
   <h3>{uk?'Діагностика каналів':'Feed diagnostics'}</h3>
   {data.sourceActivity24h&&<div data-testid="news-source-activity24h"><strong>{uk?'Останні 24 години':'Last 24 hours'}</strong><div className="as-admin-grid">{[[uk?'Записи спроб':'Attempt records',data.sourceActivity24h.attempts],[uk?'Кандидати':'Candidates',data.sourceActivity24h.candidates],[uk?'Нові матеріали':'New items',data.sourceActivity24h.accepted],[uk?'Дублі':'Duplicates',data.sourceActivity24h.duplicates],[uk?'Відхилені статті':'Rejected articles',data.sourceActivity24h.rejected],[uk?'Технічні помилки':'Technical errors',data.sourceActivity24h.errors],[uk?'Невдалі канали (спроби)':'Failed feed attempts',data.sourceActivity24h.byStatus.error??0],[uk?'Пауза (записи)':'Cooldown records',data.sourceActivity24h.byStatus.cooldown??0]].map(([label,value])=><div className="as-admin-metric" key={String(label)}><span>{label}</span><strong>{Number(value).toLocaleString(uk?'uk-UA':'en-US')}</strong></div>)}</div></div>}
   <p className="as-muted">{uk?'Остання зафіксована спроба кожного каналу (з останніх 120 записів), а не підсумок за весь день. Дублі та відхилення — матеріали; технічні помилки — невдалі операції. Канал може бути доступним навіть за відсутності нових статей.':'Latest recorded attempt per feed (within the latest 120 records), not a daily total. Duplicates and rejections are items; technical errors are failed operations. A feed can be healthy without new articles.'}</p>
   <div className="as-table-wrap"><table><thead><tr>
    <th>{uk?'Джерело':'Source'}</th><th>{uk?'Стан':'Status'}</th><th>{uk?'Отримано':'Received'}</th>
    <th>{uk?'Нових':'New'}</th><th>{uk?'Дублі':'Duplicates'}</th><th>{uk?'Відхилено':'Rejected'}</th>
    <th>{uk?'Причини відхилення статей':'Article rejection reasons'}</th><th>{uk?'Технічні помилки / повтор':'Technical errors / retry'}</th>
   </tr></thead><tbody>{data.sources.length?data.sources.map(x=><tr key={x.sourceKey}>
    <td><strong>{x.sourceKey}</strong><small style={{display:'block'}}>{date(x.createdAt)}</small></td>
    <td>{feedStatus(x.status,uk)}</td><td>{x.candidates}</td><td>{x.accepted}</td><td>{x.duplicates}</td><td>{x.rejected}</td>
    <td><small>{Object.entries(x.rejectionReasons||{}).map(([key,n])=>reasonLabel(key,uk)+': '+n).join('; ')||'—'}</small></td><td><strong>{x.errors}</strong>{x.failure&&<small style={{display:'block',overflowWrap:'anywhere'}}>{x.failure}</small>}{x.errors>0&&!x.failure&&<small style={{display:'block'}}>{uk?'Помилки обробки матеріалів':'Item processing errors'}</small>}</td>
   </tr>):<tr><td colSpan={8}>{uk?'Немає записів. Запусти сканування.':'No source attempts yet.'}</td></tr>}</tbody></table></div>
  </>}
 </details>
 </section>;
}
