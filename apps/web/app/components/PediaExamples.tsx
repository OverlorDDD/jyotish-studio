import Link from 'next/link';
import {PEDIA_EXAMPLES} from '../../lib/pedia-reading-paths';

export default function PediaExamples({slug,locale}:{slug:string;locale:'uk'|'en'}){
 const examples=PEDIA_EXAMPLES[slug];
 if(!examples?.length)return null;
 return <nav aria-label={locale==='uk'?'Приклади до теми':'Examples for this topic'} data-testid="pedia-examples">
  <h3>{locale==='uk'?'Розглянь на прикладах':'Explore the examples'}</h3>
  <ul>{examples.map(item=><li key={item.path}>
   <Link prefetch={false} href={'/'+locale+'/'+item.path}>{item[locale]}</Link>
  </li>)}</ul>
 </nav>;
}
