/** The first words after a calculation are about the person: short thoughts from the same verified reading. */
import {FEELINGS} from '../../lib/moon-feelings';
import {isReader10,type Reader10UI} from './Reader10View';
import {isBook,type BookUI} from './BookReading';
import styles from './NatalFirstLook.module.css';
export function natalHighlights(reader:unknown,uk:boolean):{title:string;text:string}[]{
 if(!isReader10(reader))return [];
 const chapter=(id:string)=>(reader as Reader10UI).chapters.find(c=>c.id===id),self=chapter('self'),work=chapter('work'),now=chapter('timing');
 // The lead names the period, the last sentence of its first paragraph says until when.
 const period=now?.details&&[now.lead,now.paragraphs[0]?.split(/(?<=[.!?]) /).pop()].filter(Boolean).join(' ');
 // An AI rewrite may move paragraphs, so feelings are found by their text and simply left out if absent.
 return [{title:uk?'Ваш характер':'Your character',text:self?.paragraphs[0]},{title:uk?'Ваші почуття':'Your feelings',text:self?.paragraphs.find(p=>FEELINGS.some(f=>p.startsWith(f.uk)||p.startsWith(f.en)))},
  {title:uk?'Робота':'Work',text:work&&[work.lead,work.paragraphs[0]].filter(Boolean).join(' ')},{title:uk?'Ваш період':'Your period',text:period||undefined}].filter((x):x is {title:string;text:string}=>!!x.text);
}
/** The same words as in the book below, so the page never says two different things. */
function bookHighlights(b:BookUI,uk:boolean){const a=b.areas[0],work=b.areas[9],now=b.now;
 return [{title:uk?'Ваш характер':'Your character',text:a.paragraphs[0]},{title:uk?'Ваші почуття':'Your feelings',text:a.paragraphs[1]},{title:uk?'Робота':'Work',text:work.lead+' '+work.paragraphs[0]},
  ...(now?[{title:uk?'Ваш період':'Your period',text:now.title+', '+b.labels.until+now.dates.split(' – ').pop()+'. '+now.text}]:[])];}
export default function NatalHighlights({reader,book,lang,busy}:{reader:unknown;book?:unknown;lang:'uk'|'en';busy:boolean}){
 const uk=lang==='uk',items=isBook(book)?bookHighlights(book,uk):natalHighlights(reader,uk);
 if(!items.length)return busy?<p className={styles.waiting} role="status">{uk?'Читаємо вашу карту…':'Reading your chart…'}</p>:null;
 return <div className={styles.highlights} data-testid="natal-highlights">
  <ul>{items.map(x=><li key={x.title}><h2>{x.title}</h2><p>{x.text}</p></li>)}</ul>
  <a href="#interpretation">{uk?'Читати все трактування':'Read the full reading'}</a>
 </div>;
}
