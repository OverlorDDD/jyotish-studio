'use client';
/** One page to open every morning: my day, week, people, card, dates and period.
 * Guests: signs remembered by this browser. Members: the main chart of the account. */
import {useCallback,useEffect,useState} from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {SIGNS,shortDay,glyph,kyivToday,signPath,weekdayLabel} from '../../../lib/horoscope-signs';
import {forgetSigns,rememberSigns} from '../horoscope/MySign';
import {loadMySigns,type MySigns} from '../../../lib/my-signs';
import {passportCode,passportSigns,type PassportResult} from '../../../lib/passport-code';
import {NAKSHATRA_SLUGS,nakshatraSlugByName} from '../../../lib/nakshatra-slugs';
import {PERIOD,calendarFile,daysFor,importantDates,nextLord,starSlug,type DayCard,type Important,type Sky} from '../../../lib/my-universe';
import {nakshatraByNumber} from '../../../lib/nakshatra-guides';
import {todayNotes,type TodayNote} from '../../../lib/today-notes';
import MyCircle,{TONE} from './MyCircle';
import MoonForm,{type Found} from './MoonForm';
import tarot from '../tarot/TarotHub.module.css';
import styles from './MyUniverse.module.css';
const TarotDailyCard=dynamic(()=>import('../tarot/TarotDailyCard'),{ssr:false,loading:()=><div className={styles.card} style={{minHeight:420}}/>});
const ShareRow=dynamic(()=>import('../horoscope/ShareRow'),{ssr:false});
const KEY='gx-passport-result';
type Me=Sky&{west:number;vedic:number;account:boolean};
type Dasha={lord:string;start:string;end:string;antardasha:{lord:string;end:string}|null};
type Computed={today:string;now:number;week:DayCard[];dates:Important[];notes:TodayNote[]};
const fromPassport=(r:PassportResult|null):Me|null=>{const p=passportSigns(r);if(!r||!p?.moon)return null;
 const slug=r.timeKnown?nakshatraSlugByName(r.vedic.nakshatra?.name):null;return {west:p.west.n,vedic:p.vedic.n,moon:p.moon.n,star:slug?(NAKSHATRA_SLUGS as readonly string[]).indexOf(slug)+1:null,account:false};};
const years=(ms:number,uk:boolean)=>{const m=Math.max(1,Math.round(ms/2629800000)),y=Math.floor(m/12),r=m%12;return [y?y+(uk?' р.':' y'):'',r||!y?r+(uk?' міс.':' mo'):''].filter(Boolean).join(' ');};
export default function MyUniverse({lang}:{lang:'uk'|'en'}){
 const uk=lang==='uk',[me,setMe]=useState<Me|null>(null),[ready,setReady]=useState(false),[mine,setMine]=useState<MySigns|null>(null),[dasha,setDasha]=useState<Dasha|null>(null),[data,setData]=useState<Computed|null>(null),[open,setOpen]=useState(0),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
 const load=useCallback(async()=>{
  let local:Me|null=null;try{local=fromPassport(JSON.parse(localStorage.getItem(KEY)||'null'));}catch{/* storage blocked */}
  if(local){setMe(local);setReady(true);}
  const account=await loadMySigns();setMine(account);
  if(account?.status==='available'&&account.signs){const s=account.signs;setMe({west:s.westernSun,vedic:s.vedicSun,moon:s.moon,star:s.nakshatra.index+1,account:true});
   try{const r=await fetch('/api/v1/personal/overview',{credentials:'same-origin',cache:'no-store'});setDasha(r.ok?(await r.json()).activeDasha??null:null);}catch{setDasha(null);}
  }else{setMe(local);setDasha(null);}
  setReady(true);
 },[]);
 useEffect(()=>{void load();const again=()=>void load();window.addEventListener('galaxiora:auth-changed',again);return()=>window.removeEventListener('galaxiora:auth-changed',again);},[load]);
 // The page is often left open overnight: a new day starts by itself when the reader returns.
 const [day,setDay]=useState('');useEffect(()=>{const check=()=>{if(!document.hidden)setDay(kyivToday());};check();document.addEventListener('visibilitychange',check);return()=>document.removeEventListener('visibilitychange',check);},[]);
 const moon=me?.moon,star=me?.star,end=dasha?.end,lord=dasha?.lord;
 useEffect(()=>{if(!moon||!day)return;setOpen(0);const now=Date.now(),who={moon,star};
  setData({today:day,now,week:daysFor(who,day,7,now),dates:[],notes:[]});
  const later=setTimeout(()=>{const period=end&&lord?{date:end.slice(0,10),title:PERIOD[nextLord(lord)].title}:null;
   setData(d=>d&&{...d,dates:importantDates(who,day,period),notes:todayNotes(day).filter(n=>n.topic==='yoga'||n.topic==='self-development')});},60);
  return()=>clearTimeout(later);
 },[moon,star,day,end,lord]);
 const found=(x:Found)=>{try{localStorage.setItem(KEY,JSON.stringify({western:x.passport.western,vedic:x.passport.vedic,ayanamshaDegrees:x.passport.ayanamshaDegrees,timeKnown:x.passport.timeKnown}));}catch{/* private mode */}
  rememberSigns({western:SIGNS[x.passport.western.sunSign-1].slug,vedic:SIGNS[x.moon-1].slug});setMe(fromPassport(x.passport));};
 const forget=()=>{try{localStorage.removeItem(KEY);}catch{/* private mode */}forgetSigns();setMe(null);setData(null);};
 const pick=async(chartId:string)=>{setBusy(true);setFailed(false);try{const r=await fetch('/api/v1/personal/primary-chart',{method:'PUT',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({chartId})});await r.text();if(!r.ok)throw Error();location.reload();}catch{setFailed(true);setBusy(false);}};
 const calendar=()=>{if(!data)return;const url=URL.createObjectURL(new Blob([calendarFile(data.dates,lang,new Date().toISOString().replace(/[-:]|\.\d+/g,''))],{type:'text/calendar;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='galaxiora-dates.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);};
 if(!ready)return <div className={styles.root} data-testid="my-universe" aria-busy="true"><div className={styles.card} style={{minHeight:360}} role="status">{uk?'Відкриваємо ваш всесвіт…':'Opening your universe…'}</div></div>;
 if(!me)return <div className={styles.root} data-testid="my-universe"><section className={styles.start} data-testid="universe-start"><h2>{uk?'Коли ви народилися?':'When were you born?'}</h2>
  <p>{uk?'Порахуємо, де стояв Місяць, і покажемо ваш день, тиждень і важливі дати. Без реєстрації.':'We will find where the Moon stood and show your day, week and important dates. No sign-up.'}</p>
  <MoonForm lang={lang} button={uk?'Показати мій день':'Show my day'} onFound={found}/>
  <p className={styles.small}>{uk?'Дату ми не зберігаємо. Браузер запам’ятає лише знаки.':'We do not keep the date. Your browser remembers only the signs.'}</p></section></div>;
 const chosen=data?.week[open],trio=[[uk?'Місяць':'Moon',me.moon],[uk?'Ведичне Сонце':'Vedic Sun',me.vedic],[uk?'Західне Сонце':'Western Sun',me.west]] as const,code=passportCode({west:SIGNS[me.west-1],vedic:SIGNS[me.vedic-1],moon:SIGNS[me.moon-1]});
 const nak=me.star?nakshatraByNumber(me.star):null,left=(d:string)=>data?Math.round((Date.parse(d)-Date.parse(data.today))/864e5):0,span=dasha?Date.parse(dasha.end)-Date.parse(dasha.start):0,gone=dasha?Math.min(1,Math.max(0,(Date.now()-Date.parse(dasha.start))/span)):0;
 return <div className={styles.root} data-testid="my-universe">
  <ul className={styles.trio} aria-label={uk?'Ваші знаки':'Your signs'}>{trio.map(([label,n])=><li key={label}><span aria-hidden="true">{glyph(SIGNS[n-1])}</span><small>{label}</small><strong>{SIGNS[n-1][lang]}</strong></li>)}
   {nak&&<li><span aria-hidden="true">✦</span><small>{uk?'Зоря народження':'Birth star'}</small><Link href={'/'+lang+'/nakshatra/'+starSlug(nak.number)}>{nak.name[lang]}</Link></li>}</ul>
  {data&&chosen&&<section className={styles.today} data-tone={chosen.tone} data-testid="universe-day" aria-labelledby="day-title">
   <div className={styles.days} role="group" aria-label={uk?'Сім днів':'Seven days'}>{data.week.map((d,i)=><button type="button" key={d.date} aria-pressed={i===open} data-tone={d.tone} onClick={()=>setOpen(i)} aria-label={(i===0?(uk?'Сьогодні, ':'Today, '):'')+shortDay(d.date,lang)+', '+TONE[d.tone][lang]}><small>{weekdayLabel(d.date,lang)}</small><b>{Number(d.date.slice(8))}</b><i aria-hidden="true"/></button>)}</div>
   <div aria-live="polite"><p className={styles.when}>{open===0?(uk?'Сьогодні, ':'Today, '):open===1?(uk?'Завтра, ':'Tomorrow, '):''}{shortDay(chosen.date,lang)} · <strong>{TONE[chosen.tone][lang]}</strong></p><h2 id="day-title">{chosen.head[lang]}</h2><p>{chosen.text[lang]}</p><p className={styles.step}>{chosen.step[lang]}</p>
   {chosen.tara&&<p className={styles.small}>{uk?'За вашою зорею: ':'By your birth star: '}{chosen.tara.text[lang]}.</p>}</div>
   <Link href={signPath(lang,'vedic',SIGNS[me.moon-1].slug)}>{uk?'Увесь гороскоп на сьогодні':'The full horoscope for today'}</Link></section>}
  {data&&<MyCircle lang={lang} me={me} today={data.today} now={data.now}/>}
  <div className={tarot.page+' '+styles.tarot}><TarotDailyCard locale={lang} embedded/></div>
  <div className={styles.two}>
   <section className={styles.card} data-testid="universe-dates" aria-labelledby="dates-title"><h2 id="dates-title">{uk?'Ваші дати':'Your dates'}</h2>
    {!data?.dates.length?<p role="status">{uk?'Рахуємо…':'Calculating…'}</p>:<><ol className={styles.dates}>{data.dates.map(x=><li key={x.date+x.kind} data-kind={x.kind}><time dateTime={x.date}>{shortDay(x.date,lang)}<small>{left(x.date)===0?(uk?'сьогодні':'today'):left(x.date)===1?(uk?'завтра':'tomorrow'):left(x.date)>90?x.date.slice(0,4):(uk?'за '+left(x.date)+' дн.':'in '+left(x.date)+' days')}</small></time><div><strong>{x.title[lang]}</strong><p>{x.text[lang]}</p></div></li>)}</ol>
     <button type="button" className="as-button as-button-primary" onClick={calendar}>{uk?'Додати в мій календар':'Add to my calendar'}</button><p className={styles.small}>{uk?'Файл відкриється в календарі телефону. О 9 ранку він нагадає про дату.':'The file opens in your phone calendar and reminds you at 9 a.m.'}</p></>}</section>
   <section className={styles.card} data-testid="universe-period" aria-labelledby="period-title">{dasha&&PERIOD[dasha.lord]?<><h2 id="period-title">{uk?'Ваш період: ':'Your period: '}{PERIOD[dasha.lord].title[lang].toLowerCase()}</h2><p>{PERIOD[dasha.lord].text[lang]}</p>
     <div className={styles.bar} role="img" aria-label={Math.round(gone*100)+'%'}><i style={{width:gone*100+'%'}}/></div><p className={styles.ends}><span>{dasha.start.slice(0,4)}</span><strong>{uk?'лишилося ':'left: '}{years(Date.parse(dasha.end)-Date.now(),uk)}</strong><span>{dasha.end.slice(0,4)}</span></p>
     {dasha.antardasha&&dasha.antardasha.lord!==dasha.lord&&PERIOD[dasha.antardasha.lord]&&<p><strong>{uk?'Усередині нього зараз: ':'Inside it now: '}{PERIOD[dasha.antardasha.lord].title[lang].toLowerCase()}</strong> {uk?'до ':'until '}{shortDay(dasha.antardasha.end.slice(0,10),lang)} {dasha.antardasha.end.slice(0,4)}.</p>}
     <p>{uk?'Далі: ':'Next: '}{PERIOD[nextLord(dasha.lord)].title[lang].toLowerCase()}.</p><Link href={'/'+lang+'/astrology/jyotish'}>{uk?'Читати трактування моєї карти':'Read my chart'}</Link></>:
     <><h2 id="period-title">{uk?'Ваш період життя':'Your period of life'}</h2><p>{uk?'Життя ділиться на періоди по 6–20 років, і в кожного своя тема. Щоб побачити свій, потрібні час і місце народження.':'Life is divided into periods of 6–20 years, each with its own theme. To see yours, we need your birth time and place.'}</p>
      <Link className="as-button as-button-secondary" href={'/'+lang+'/astrology/jyotish'}>{uk?'Побудувати повну карту':'Build the full chart'}</Link><p className={styles.small}>{uk?'Збережіть карту в акаунті, і період з’явиться тут.':'Save the chart in your account and the period will appear here.'}</p></>}</section></div>
  {!!data?.notes.length&&<div className={styles.two} data-testid="universe-notes">{data.notes.map(n=><section className={styles.card} key={n.topic}><p className={styles.when}>{n.kicker[lang]}</p><h2>{n.title[lang]}</h2>{n.topic==='yoga'?<><p>{n.text[lang]}</p><Link href={'/'+lang+'/'+n.href}>{n.link[lang]}</Link></>:<p>{uk?'Подумайте над цим перед сном. Завтра буде інше.':'Think about it before sleep. Tomorrow brings another one.'}</p>}</section>)}</div>}
  <ShareRow locale={lang} title={uk?'Покажіть свої знаки друзям':'Show your signs to friends'} text={uk?'Мій зоряний паспорт: '+SIGNS[me.moon-1].uk+' за Місяцем. А ви?':'My star passport: Moon in '+SIGNS[me.moon-1].en+'. And you?'} path={'/'+lang+'/passport/'+code} image={'/'+lang+'/passport/'+code+'/story'} only={['Telegram','Viber','WhatsApp']}/>
  <footer className={styles.foot}>{me.account?<><p>{uk?'Рахуємо за картою з вашого акаунта':'Counted from the chart in your account'}{mine?.chart?.place?': '+mine.chart.place:''}.</p>
    {(mine?.charts.length??0)>1&&<label>{uk?'Моя карта':'My chart'}<select data-testid="primary-chart-select" value={mine?.chart?.id??''} disabled={busy} onChange={e=>void pick(e.target.value)}>{mine!.charts.map(c=><option key={c.id} value={c.id}>{[c.date,c.place].filter(Boolean).join(' · ')}</option>)}</select></label>}{failed&&<p role="alert">{uk?'Не вдалося змінити карту. Спробуйте ще раз.':'Could not change the chart. Try again.'}</p>}
    <Link href={'/'+lang+'/account'}>{uk?'Налаштування акаунта':'Account settings'}</Link></>:<button type="button" onClick={forget}>{uk?'Забути мене й почати спочатку':'Forget me and start over'}</button>}</footer>
 </div>;
}
