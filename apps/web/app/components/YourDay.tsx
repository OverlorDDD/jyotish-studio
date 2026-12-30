'use client';
/** The day for one sign, on the natal page. Texts and sky are the ones of the horoscope pages (lib/sky),
 * counted in the browser and loaded only when a sign is known. Nothing is sent anywhere. */
import {useEffect,useState} from 'react';
import {SIGNS,dayLabel,glyph,kyivToday,signPath,type HoroSystem} from '../../lib/horoscope-signs';
import {reportGrowthEvent} from '../../lib/growth-metrics';
import styles from './YourDay.module.css';
type Text={uk:string;en:string};
type Day={date:string;head:Text;text:Text;step:Text};
async function readDay(system:HoroSystem,sign:number):Promise<Day>{
 const date=kyivToday(),now=Date.now();
 const r=system==='vedic'?(await import('../../lib/sky/vedic-sky')).vedicReading(sign,date,now):(await import('../../lib/sky/reading')).signReading(sign,date,now);
 return {date,head:r.head,text:r.text,step:r.step};
}
export default function YourDay({lang,system,sign,onForget}:{lang:'uk'|'en';system:HoroSystem;sign:number;onForget?:()=>void}){
 const uk=lang==='uk',info=SIGNS[sign-1],[day,setDay]=useState<Day|null>(null),[failed,setFailed]=useState(false);
 useEffect(()=>{let live=true;setDay(null);setFailed(false);
  readDay(system,sign).then(d=>{if(live){setDay(d);reportGrowthEvent('natal_day_shown');}}).catch(()=>{if(live)setFailed(true);});
  return()=>{live=false;};},[system,sign]);
 if(!info||failed)return null;
 return <section className={styles.day} data-testid="your-day" aria-labelledby="your-day-title" aria-busy={!day}>
  <p className={styles.meta}><span aria-hidden="true">{glyph(info)}</span> {system==='vedic'?(uk?'Ведичний Місяць: ':'Vedic Moon: '):(uk?'Сонце: ':'Sun: ')}{uk?info.uk:info.en}{day?' · '+dayLabel(day.date,lang):''}</p>
  <h2 id="your-day-title">{uk?'Ваш день':'Your day'}{day?'. '+day.head[lang]:''}</h2>
  <p>{day?.text[lang]}</p>
  <p className={styles.step}>{day?.step[lang]}</p>
  <div className={styles.links}><a href={signPath(lang,system,info.slug)}>{uk?'Увесь гороскоп на сьогодні':'The full horoscope for today'}</a>
   {onForget&&<button type="button" onClick={onForget}>{uk?'Забути мій знак':'Forget my sign'}</button>}</div>
  {onForget&&<p className={styles.note}>{uk?'Знак пам’ятає лише цей браузер. Дати народження в ньому немає.':'Only this browser remembers the sign. It holds no birth date.'}</p>}
 </section>;
}
/** Where to go after the reading. */
export function NextSteps({lang,nakshatra}:{lang:'uk'|'en';nakshatra?:{name:string;slug:string}|null}){
 const uk=lang==='uk',channel=uk?'https://t.me/galaxiora_ua':'https://t.me/galaxiora_en';
 const items=[{href:'/'+lang+'/my-universe',title:uk?'Мій всесвіт':'My Universe',text:uk?'Ваш тиждень наперед, важливі дати й настрій близьких.':'Your week ahead, important dates and the mood of your people.'},
  {href:'/'+lang+'/panchanga',title:uk?'Панчанга на сьогодні':'Panchanga for today',text:uk?'Який сьогодні місячний день і коли краще братися до справ.':'Today’s lunar day and the better hours for your tasks.'},
  ...(nakshatra?[{href:'/'+lang+'/nakshatra/'+nakshatra.slug,title:(uk?'Ваша накшатра: ':'Your nakshatra: ')+nakshatra.name,text:uk?'Місячна стоянка, під якою ви народилися.':'The lunar mansion you were born under.'}]:[]),
  {href:'/'+lang+'/horoscope/compatibility',title:uk?'Порівняти знаки з кимось':'Compare signs with someone',text:uk?'Оберіть два знаки й подивіться, що каже традиція.':'Pick two signs and see what the tradition says.'}];
 return <nav className={styles.next} data-testid="next-steps" aria-labelledby="next-steps-title" onClick={e=>{if((e.target as Element).closest('a'))reportGrowthEvent('natal_next_clicked');}}>
  <h2 id="next-steps-title">{uk?'Що далі':'What next'}</h2>
  <ul>{items.map(x=><li key={x.href}><a href={x.href}>{x.title}</a><p>{x.text}</p></li>)}</ul>
  <p className={styles.channel}>{uk?'Гороскопи й події неба є і в Telegram: ':'Horoscopes and sky events are on Telegram too: '}<a href={channel} target="_blank" rel="noopener noreferrer">{uk?'канал Galaxiora':'the Galaxiora channel'}</a></p>
 </nav>;
}
