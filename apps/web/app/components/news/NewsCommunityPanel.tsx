import Link from 'next/link';
import type {NewsLocale} from '../../../lib/news-public';
import styles from './News.module.css';

/** First-party navigation, not advertising inventory. No third-party embed,
 * tracking pixel or additional request on the editorial critical path. */
export default function NewsCommunityPanel({locale}:{locale:NewsLocale}){
 const uk=locale==='uk';
 return <section className={styles.panel+' '+styles.panelGold} aria-labelledby="news-community" data-testid="news-community">
  <h2 id="news-community">{uk?'Більше від Galaxiora':'More from Galaxiora'}</h2>
  <p>{uk?'Навчайтеся в Академії та продовжуйте читати нас у Telegram.':'Explore the Academy and keep reading Galaxiora on Telegram.'}</p>
  <Link className={styles.panelLink} href={'/'+locale+'/academy'}>{uk?'Курси Академії':'Academy courses'}</Link>
  <br/>
  <a className={styles.panelLink} href={uk?'https://t.me/galaxiora_ua':'https://t.me/galaxiora_en'} target="_blank" rel="noopener noreferrer">{uk?'Наш канал у Telegram':'Our Telegram channel'}</a>
 </section>;
}
