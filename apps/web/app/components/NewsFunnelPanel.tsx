'use client';
import {useState} from 'react';
import {readApiJson} from '../../lib/api-response';
import styles from './AdminAnalyticsPanel.module.css';

type Evidence={uniqueSeen:number;newlySeen:number;publisherDated:number;observedBoth:number};
type Articles={inserted:number;olderAtInsert:number;ownInserted:number;versionedInserted:number;observedUk:number;observedEn:number;observedBoth:number;latencySample:number;within30m:number;medianMinutes:number|null};
type Scan={attempts:number;successful:number;failed:number;cooldown:number;candidateOccurrences:number;acceptedOccurrences:number;duplicateOccurrences:number;rejectedOccurrences:number;errors:number;statuses:Record<string,number>};
type Source=Evidence&{key:string;topic:string;publisher:string|null;kind:string;v3Approved:boolean;scans:Scan};
type Window=Evidence&{label:string;since:string;scan:Scan;articles:Articles;sources:Source[];topics:(Evidence&{topic:string;configured:number;articles:Articles})[]};
type Funnel={generatedAt:string;configured:number;approved:number;reserve:number;truncated:boolean;coverage:{firstScan:string|null;firstRecordedCandidate:string|null;firstVisibility:string|null};
 leases:{id:string;expiresAt:string}[];leasesTruncated:boolean;windows:Window[];
 current:{uk:number;en:number;bilingual:number;truncated:boolean};promotion:{poolSourceRows:number;distinctEligibleFresh:number;selectableFreshThisCycle:number;firstSeenOver30m:number;oldestFirstSeenAt:string|null;inheritedArchivePressure:boolean;policy:{reason:string;dailyFree:number;olderDayUsed:number;chars:number;pending:number;nextDaySlotAt:string|null}}};

export default function NewsFunnelPanel({uk,topicName}:{uk:boolean;topicName:(key:string)=>string}){
 const t=(u:string,e:string)=>uk?u:e;
 const [data,setData]=useState<Funnel|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[period,setPeriod]=useState('7d');
 const w=data?.windows.find(v=>v.label===period);
 const n=(x:number|null|undefined)=>x==null?'—':x.toLocaleString(uk?'uk-UA':'en-GB',{maximumFractionDigits:1});
 const date=(s:string|null)=>s?new Date(s).toLocaleString(uk?'uk-UA':'en-GB'):'—';
 const load=async()=>{setBusy(true);setError('');try{setData(await readApiJson<Funnel>(await fetch('/api/v1/news/admin/funnel',{credentials:'same-origin',cache:'no-store'})))}catch{setError(t('Не вдалося виміряти потік. Повтори пізніше.','Could not measure the pipeline. Try again later.'))}finally{setBusy(false)}};
 return <details className={styles.advanced} data-testid="news6-funnel">
  <summary>{t('Повний потік і продуктивність джерел','Full funnel and source yield')}</summary>
  <p className={styles.caption}>{t('Лише читання. Детальна перевірка запускається вручну; вона не сканує сторонні сайти й не витрачає бюджет перекладу.','Read-only, on demand. This does not fetch external sources or spend translation budget.')}</p>
  <button type="button" disabled={busy} onClick={()=>void load()}>{busy?t('Обчислення…','Calculating…'):data?t('Оновити вимірювання','Refresh measurement'):t('Завантажити вимірювання','Load measurement')}</button>
  {error&&<p role="alert">{error}</p>}
  {data&&<>
   <p>{t('Виміряно','Measured')}: {date(data.generatedAt)} · {t('Налаштовані','Configured')}: {n(data.configured)} · V3: {n(data.approved)} · {t('Резервні','Reserve')}: {n(data.reserve)}</p>
   <p>{t('Фактично доступно за 24 год: укр. / англ. / обома мовами','Currently visible 24h: UK / EN / both')}: <b>{n(data.current.uk)} / {n(data.current.en)} / {n(data.current.bilingual)}</b>{data.current.truncated&&' · '+t('Вибірка обмежена','Sample capped')}</p>
   <p>{t('Точний повторний відбір V3, у межах поточного пулу','Exact V3 replay within the current capped pool')}: {t('свіжих придатних','eligible fresh')} <b>{n(data.promotion.distinctEligibleFresh)}</b> · {t('можуть бути вибрані зараз','selectable now')}: {n(data.promotion.selectableFreshThisCycle)} · {t('виявлено понад 30 хв тому','first seen over 30 min ago')}: {n(data.promotion.firstSeenOver30m)}. {t('Причина квоти','Budget reason')}: {data.promotion.policy.reason}.</p>
   {data.promotion.inheritedArchivePressure&&<p role="alert">{t('Успадкована архівна квота заповнила добовий ліміт; є придатні свіжі кандидати.','Inherited archive usage filled the daily allowance; eligible fresh candidates exist.')}</p>}
   <p className={styles.caption}>{t('Вік першого спостереження не доводить, що кандидат увесь цей час був придатним. Наступне добове місце','First-seen age is not proof of continuous eligibility. Next daily slot')}: {date(data.promotion.policy.nextDaySlotAt)}.</p>
   <p>{t('Історія зафіксована від','Earliest retained records')}: {t('сканування','scans')} {date(data.coverage.firstScan)} · {t('кандидати','candidates')} {date(data.coverage.firstRecordedCandidate)} · {t('видимість','visibility')} {date(data.coverage.firstVisibility)}.</p>
   {data.truncated&&<p role="alert">{t('Дані обмежені, підсумки не є повними.','Data capped; totals are incomplete.')}</p>}
   <label>{t('Період','Period')}{' '}<select value={period} onChange={e=>setPeriod(e.target.value)}><option value="24h">24h</option><option value="7d">7d</option><option value="28d">28d</option></select></label>
   {w&&<>
    <div className={styles.newsMetrics}>{[[t('Сканування (з паузами)','Attempts (incl. cooldown)'),w.scan.attempts],[t('Успішні перевірки','Successful checks'),w.scan.successful],[t('Помилки перевірки','Failed checks'),w.scan.failed],[t('Повторні входження RSS','Candidate occurrences'),w.scan.candidateOccurrences],[t('Унікальні URL','Unique URLs observed'),w.uniqueSeen],[t('Вперше виявлено','First seen'),w.newlySeen],[t('За датою видавця','Publisher-dated'),w.publisherDated],[t('Прийняті входження','Accepted occurrences'),w.scan.acceptedOccurrences],[t('Дублікати (входження)','Duplicate occurrences'),w.scan.duplicateOccurrences],[t('Відхилені входження','Rejected occurrences'),w.scan.rejectedOccurrences],[t('Збережено','Stored inserts'),w.articles.inserted],[t('Старі на момент додавання','Older at insertion'),w.articles.olderAtInsert],[t('Власні','First-party inserts'),w.articles.ownInserted],[t('Спостережено UA + EN','Recorded UK + EN'),w.articles.observedBoth],[t('Медіана до спостереження, хв','Median to observation, min'),w.articles.medianMinutes],[t('До 30 хв / вибірка','Within 30m / sample'),w.articles.within30m+' / '+w.articles.latencySample]].map(([label,value])=><div key={String(label)}><span>{label}</span><strong>{typeof value==='string'?value:n(value as number|null)}</strong></div>)}</div>
    <p className={styles.caption}>{t('Історична видимість — перше записане спостереження, не поточна стрічка. Для медіани використані лише матеріали з обома спостереженнями та зафіксованим першим виявленням; це не частка всіх придатних кандидатів.','Historical visibility is first recorded observation, not the current feed. Latency uses only rows with both observations and a first-seen timestamp; it is not a rate for all eligible candidates.')}</p>
    <h4>{t('За категоріями','By topic')}</h4>
    <div className={styles.newsTableWrap}><table className={styles.newsTable}><thead><tr>{[t('Тема','Topic'),t('Джерела','Sources'),t('URL','URLs'),t('Дати видавців','Publisher dates'),t('Додано','Inserted'),t('Спостережено UA+EN','Observed UK+EN')].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{w.topics.map(r=><tr key={r.topic}><td>{topicName(r.topic)}</td><td>{r.configured}</td><td>{r.uniqueSeen}</td><td>{r.publisherDated}</td><td>{r.articles.inserted}</td><td>{r.articles.observedBoth}</td></tr>)}</tbody></table></div>
    <h4>{t('Продуктивність налаштованих джерел','Configured source yield')}</h4>
    <p className={styles.caption}>{t('Сортування за пов’язаними URL, видимими обома мовами. Один URL може належати кільком джерелам або категоріям, тому рядки не додаються.','Sorted by linked URLs observed in both locales. One URL can appear under multiple sources or topics, so rows are not additive.')}</p>
    <div className={styles.newsTableWrap}><table className={styles.newsTable}><thead><tr>{[t('Джерело','Source'),t('Успіх / помилки','Success / errors'),t('Свіжі URL','Publisher-dated URLs'),t('Нові URL','New URLs'),t('Спостережено UA+EN','Observed UK+EN')].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{w.sources.map(r=><tr key={r.key}><td>{r.publisher||r.key} · {topicName(r.topic)}{r.kind==='reserve'?' · '+t('резерв','reserve'):''}{r.v3Approved?' · V3':''}</td><td>{r.scans.successful} / {r.scans.failed}</td><td>{r.publisherDated}</td><td>{r.newlySeen}</td><td>{r.observedBoth}</td></tr>)}</tbody></table></div>
   </>}
   <p>{t('Активні lease','Active leases')}: {data.leases.length?data.leases.map(l=>l.id+' → '+date(l.expiresAt)).join(' · '):t('немає','none')}{data.leasesTruncated?' …':''}</p>
  </>}
 </details>;
}
