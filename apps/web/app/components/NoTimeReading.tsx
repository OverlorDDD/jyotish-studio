/** What a birth date alone can honestly say, and what only a birth time adds. */
import {FEELINGS} from '../../lib/moon-feelings';
import {SIGNS,signPath} from '../../lib/horoscope-signs';
import styles from './NatalFirstLook.module.css';
export default function NoTimeReading({lang,moons}:{lang:'uk'|'en';moons:number[]}){
 const uk=lang==='uk';
 return <section className={styles.noTime} data-testid="no-time-reading" aria-labelledby="no-time-title">
  <h2 id="no-time-title" tabIndex={-1}>{uk?'Що видно без часу народження':'What shows without a birth time'}</h2>
  {moons.length>1&&<p>{uk?'Того дня Місяць перейшов з одного знака в інший. Прочитайте обидва описи: один із них ваш.':'The Moon changed signs that day. Read both descriptions: one of them is yours.'}</p>}
  {moons.map(n=><div key={n}><h3>{uk?'Місяць: '+SIGNS[n-1].uk:'Moon in '+SIGNS[n-1].en}</h3><p>{FEELINGS[n-1][lang]}</p>
   <a href={signPath(lang,'vedic',SIGNS[n-1].slug)}>{uk?'Гороскоп для цього знака на сьогодні':'Today’s horoscope for this sign'}</a></div>)}
  <h3>{uk?'Що додасть час':'What the time adds'}</h3>
  <p>{uk?'Асцендент змінюється приблизно кожні дві години, а від нього залежать доми, робота, стосунки й 16 карт. Тому без часу ми їх не показуємо.':'The ascendant changes about every two hours, and the houses, work, relationships and 16 charts depend on it. Without a time we do not show them.'}</p>
  <p>{uk?'Спитайте батьків або пошукайте виписку з пологового будинку. Якщо знаєте хоча б годину, цього досить для початку.':'Ask your parents or look for the hospital record. If you know at least the hour, that is enough to start.'}</p>
 </section>;
}
