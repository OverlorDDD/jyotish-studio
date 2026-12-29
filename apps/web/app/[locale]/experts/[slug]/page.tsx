import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import PortalShell from '../../../components/PortalShell';
import {isPortalLocale} from '../../../../lib/brand';
import {money} from '../../../../lib/billing-shop';
import {bioOf,daysText,LANGUAGES,nameOf,OFFERS,say,SPECIALTIES} from '../../../../lib/experts';
import {readExpert} from '../../../../lib/experts-server';
import {indexRobots,publicSiteOrigin} from '../../../../lib/site-indexing';
import ConsultationForm from './ConsultationForm';
import styles from '../Experts.module.css';
export const dynamic='force-dynamic';
type Props={params:Promise<{locale:string;slug:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {locale,slug}=await params,uk=locale==='uk',base=publicSiteOrigin()||'https://galaxiora.com',data=await readExpert(slug);
 if(!data)return {robots:{index:false,follow:true}};
 const e=data.expert,path='/experts/'+e.slug;
 return {title:nameOf(e,uk)+(uk?', астролог Galaxiora':', Galaxiora astrologer'),description:bioOf(e,uk).slice(0,155),
  alternates:{canonical:base+'/'+locale+path,languages:{en:base+'/en'+path,uk:base+'/uk'+path,'x-default':base+'/en'+path}},robots:indexRobots(data.mode==='live')};
}
export default async function ExpertPage({params}:Props){
 const {locale,slug}=await params;if(!isPortalLocale(locale))notFound();
 const data=await readExpert(slug);if(!data)notFound();
 const uk=locale==='uk',e=data.expert,years=e.practiceSince?new Date().getUTCFullYear()-e.practiceSince:0;
 return <PortalShell locale={locale} languagePath={'experts/'+e.slug}><article className={styles.page}>
  <p><Link href={'/'+locale+'/experts'}>{uk?'← Усі експерти':'← All experts'}</Link></p>
  <header className={styles.head}>
   {/* eslint-disable-next-line @next/next/no-img-element -- private-until-published API image, already 640 px WebP */}
   {e.photo&&<img src={e.photo} alt={nameOf(e,uk)} width={200} height={200} className={styles.portrait}/>}
   <div><h1>{nameOf(e,uk)}</h1><p>{e.specialties.map(s=>say(SPECIALTIES[s],uk)).join(', ')}</p>
    <p className={styles.quiet}>{(uk?'Мови: ':'Languages: ')+e.languages.map(l=>say(LANGUAGES[l],uk)).join(', ')}{e.practiceSince&&years>0?(uk?' · Практикує з '+e.practiceSince+' року':' · Practising since '+e.practiceSince):''}</p></div>
  </header>
  <section className={styles.block}>{bioOf(e,uk).split(/\n+/).map((p,i)=><p key={i}>{p}</p>)}</section>
  <section className={styles.block}><h2>{uk?'Консультації':'Consultations'}</h2><ul className={styles.offers}>{e.offers.map(o=><li key={o.kind}><div><h3>{say(OFFERS[o.kind]?.name,uk)}</h3><p>{say(OFFERS[o.kind]?.text,uk)}</p><p className={styles.quiet}>{uk?'Відповідь ':'Delivered '}{daysText(o.days,uk)}</p></div><strong className={styles.price}>{money((uk?o.priceUah:o.priceUsd)*100,uk?'UAH':'USD',uk)}</strong></li>)}</ul>
   {data.ordering==='off'&&<p className={styles.quiet}>{uk?'Замовлення відкриємо незабаром.':'Ordering opens soon.'}</p>}</section>
  {data.ordering!=='off'&&e.offers.length>0&&<ConsultationForm locale={locale} slug={e.slug} offers={e.offers} mode={data.ordering} signedIn={data.signedIn}/>}
  <section className={styles.block}><h2>{uk?'Дипломи':'Diplomas'}</h2><ul>
   {e.academy.map(d=><li key={d.id}><Link href={'/'+locale+'/academy/verify?number='+encodeURIComponent(d.id)}>Galaxiora Academy, {d.level}</Link>: {d.title}, {d.year}</li>)}
   {e.diplomas.map(d=><li key={d.title+d.school+d.year}>{d.title}, {d.school}, {d.year} <span className={styles.badge}>{uk?'документ перевірено':'document checked'}</span></li>)}</ul>
   <p className={styles.quiet}>{uk?'Ми звіряємо ім’я, школу й дату в документі. Диплом підтверджує навчання, а не точність прогнозів.':'We check the name, school and date on the document. A diploma confirms training, not the accuracy of predictions.'}</p></section>
 </article></PortalShell>;
}
