/** A story picture. Tarot stories show the very cards they are about. Decorative: the title says it all. */
import type {Cover} from '../../../lib/news-cover';
import styles from './NewsHub.module.css';
/** The planet maps are CC BY 4.0, so the credit stays on every page that shows them. */
export function CoverCredit({locale}:{locale:'uk'|'en'}){
 return <p className={styles.credit}>{locale==='uk'?'Ілюстрації Galaxiora. Карти планет: ':'Illustrations by Galaxiora. Planet maps: '}<a href="https://www.solarsystemscope.com/textures/" rel="noopener noreferrer nofollow" target="_blank">Solar System Scope</a>, <a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener noreferrer nofollow" target="_blank">CC BY 4.0</a>{locale==='uk'?'. Карта Місяця: NASA.':'. Moon map: NASA.'}</p>;
}
export default function CoverArt({cover,large,eager}:{cover:Cover;large?:boolean;eager?:boolean}){
 return <span className={styles.cover} aria-hidden="true">
  <img src={large?cover.src:cover.small} srcSet={cover.small+' 640w, '+cover.src+' 1280w'} sizes={large?'(max-width:900px) 100vw, 780px':'(max-width:560px) 100vw, 400px'} width={1280} height={720} alt="" loading={eager?'eager':'lazy'} fetchPriority={eager?'high':undefined} decoding="async"/>
  {cover.cards&&<span className={styles.fan}>{cover.cards.map(c=><img key={c} src={c.replace('.webp','-sm.webp')} width={300} height={470} alt="" loading={eager?'eager':'lazy'} decoding="async"/>)}</span>}
 </span>;
}
