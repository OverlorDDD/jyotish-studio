import Link from 'next/link';
import type {PortalLocale} from '../../lib/brand';
import {cityClock,cityLimbAt,type CityDay} from '../../lib/panchanga-city-day';
import {NAKSHATRA_SLUGS} from '../../lib/nakshatra-slugs';
import styles from './PanchangaToday.module.css';

/** The three things people look Panchanga up for: the lunar day, the Moon's nakshatra and Rahu Kalam.
 * Today it names what lasts right now; for another date, what lasts at sunrise. */
export default function PanchangaSkyToday({locale,day,place,now}:{locale:PortalLocale;day:CityDay;place:string;now:number|null}){
 const uk=locale==='uk',zone=day.location.timeZone;
 try{
  const at=now??Date.parse(day.sunriseUtc),tithi=cityLimbAt(day,'tithi',at,locale),star=cityLimbAt(day,'nakshatra',at,locale);
  const until=(x:{until:string|null;next:string|null})=>!x.until?(uk?'До наступного сходу Сонця не зміниться.':'Does not change before the next sunrise.')
   :uk?'До '+x.until+(x.next?', потім '+x.next+'.':'.'):'Until '+x.until+(x.next?', then '+x.next+'.':'.');
  const rahu=day.daytimeKalas?.rahuKalam;
  return <section className={styles.card} aria-labelledby="pt-sky" data-testid="panchanga-sky-today">
   <div className={styles.secHead}><h2 id="pt-sky">{now!==null?(uk?'Тітхі й накшатра сьогодні':'Tithi and nakshatra today'):(uk?'Тітхі й накшатра дня':'Tithi and nakshatra of the day')}</h2>
    <span>{place}</span></div>
   <dl className={styles.sky}>
    <div><dt>{uk?'Тітхі, місячний день':'Tithi, the lunar day'}</dt><dd>{tithi.value}</dd>
     <dd>{until(tithi)}</dd></div>
    <div><dt>{uk?'Накшатра, де стоїть Місяць':'Nakshatra, where the Moon stands'}</dt>
     <dd><Link href={'/'+locale+'/nakshatra/'+NAKSHATRA_SLUGS[star.number-1]}>{star.value}</Link></dd>
     <dd>{until(star)}</dd></div>
    {rahu&&<div><dt>{uk?'Раху-кала':'Rahu Kalam'}</dt><dd>{cityClock(rahu.fromUtc,zone,locale)}–{cityClock(rahu.untilUtc,zone,locale)}</dd>
     <dd>{uk?'За традицією в цей час не починають важливих справ.':'By tradition, nothing important is started at this time.'}</dd></div>}
   </dl>
  </section>;
 }catch{return null;}
}
