import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound,redirect} from 'next/navigation';
import PortalShell from '../../components/PortalShell';
import {isPortalLocale,portalPath} from '../../../lib/brand';
import {money} from '../../../lib/billing-shop';
import {LANGUAGES,nameOf,say,SPECIALTIES} from '../../../lib/experts';
import {readExperts} from '../../../lib/experts-server';
import {indexRobots,publicSiteOrigin} from '../../../lib/site-indexing';
import styles from './Experts.module.css';
export const dynamic='force-dynamic';
type Props={params:Promise<{locale:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {locale}=await params,uk=locale==='uk',base=publicSiteOrigin()||'https://galaxiora.com',data=await readExperts();
 return {title:uk?'Наші експерти: астрологи з перевіреними дипломами':'Our Experts: Astrologers with Verified Diplomas',
  description:uk?'Астрологи Galaxiora: спеціалізація, мови, дипломи й ціни консультацій.':'Galaxiora astrologers: specialties, languages, diplomas and consultation prices.',
  alternates:{canonical:base+'/'+locale+'/experts',languages:{en:base+'/en/experts',uk:base+'/uk/experts','x-default':base+'/en/experts'}},
  robots:indexRobots(data?.mode==='live'&&data.experts.length>0)};
}
export default async function ExpertsPage({params}:Props){
 const {locale}=await params;if(!isPortalLocale(locale))notFound();
 const data=await readExperts();
 // While the list is closed the old address keeps leading to the question form.
 if(!data)redirect(portalPath(locale,'tarot')+'#human-readings');
 const uk=locale==='uk';
 return <PortalShell locale={locale} languagePath="experts"><article className={styles.page}>
  {data.mode==='preview'&&<p className={styles.preview} role="note">{uk?'Перегляд адміністратора. Відвідувачі цього списку не бачать.':'Administrator preview. Visitors cannot see this list.'}</p>}
  <header><h1>{uk?'Наші експерти':'Our experts'}</h1><p>{uk?'Оберіть астролога за темою, мовою та ціною. Дипломи кожного ми перевірили особисто.':'Choose an astrologer by topic, language and price. We have checked everyone’s diplomas ourselves.'}</p></header>
  {data.experts.length?<ul className={styles.grid}>{data.experts.map(e=>{const from=e.offers.length?Math.min(...e.offers.map(o=>uk?o.priceUah:o.priceUsd)):null;return <li key={e.slug} className={styles.card}>
   {/* eslint-disable-next-line @next/next/no-img-element -- private-until-published API image, already 640 px WebP */}
   {e.photo&&<img src={e.photo} alt="" width={96} height={96} className={styles.photo}/>}
   <div><h2><Link href={'/'+locale+'/experts/'+e.slug}>{nameOf(e,uk)}</Link></h2>
    <p>{e.specialties.map(s=>say(SPECIALTIES[s],uk)).join(', ')}</p>
    <p className={styles.quiet}>{(uk?'Мови: ':'Languages: ')+e.languages.map(l=>say(LANGUAGES[l],uk)).join(', ')}</p>
    <p className={styles.quiet}>{e.academy.length>0?(uk?'Диплом Galaxiora Academy':'Galaxiora Academy diploma'):(uk?'Диплом перевірено':'Diploma verified')}</p>
    {from!==null&&<p className={styles.price}>{(uk?'від ':'from ')+money(from*100,uk?'UAH':'USD',uk)}</p>}</div>
  </li>;})}</ul>:<p>{uk?'Перші експерти зараз заповнюють анкети.':'Our first experts are filling in their profiles.'}</p>}
 </article></PortalShell>;
}
