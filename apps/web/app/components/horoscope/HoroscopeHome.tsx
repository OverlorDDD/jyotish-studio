/** Western / Vedic switch shared by all horoscope pages. */
import Link from 'next/link';
import styles from './Horoscope.module.css';
import type {HoroLocale,HoroSystem} from '../../../lib/horoscope-signs';
export function SystemSwitch({locale,system,hrefs}:{locale:HoroLocale;system:HoroSystem;hrefs:{western:string;vedic:string}}){
 const uk=locale==='uk';
 return <nav className={styles.switch} aria-label={uk?'Система астрології':'Astrology system'}>
  <Link href={hrefs.western} aria-current={system==='western'?'page':undefined}>{uk?'Західний':'Western'}<small>{uk?'за датою народження':'by birthday'}</small></Link>
  <Link href={hrefs.vedic} aria-current={system==='vedic'?'page':undefined}>{uk?'Ведичний':'Vedic'}<small>{uk?'за знаком Місяця':'by Moon sign'}</small></Link>
 </nav>;
}
