import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import PortalShell from '../../../components/PortalShell';
import PassportCard,{passportTitle} from '../../../components/horoscope/PassportCard';
import base from '../../../components/horoscope/Horoscope.module.css';
import styles from '../../../components/horoscope/PassportCard.module.css';
import {isPortalLocale} from '../../../../lib/brand';
import {parsePassportCode} from '../../../../lib/passport-code';
type Props={params:Promise<{locale:string;code:string}>};
/** A link a person sends to friends. Not a search landing: always noindex and absent from the sitemap. */
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {locale,code}=await params,signs=parsePassportCode(code);
 if(!isPortalLocale(locale)||!signs)return {robots:{index:false,follow:false}};
 const title=(locale==='uk'?'Зоряний паспорт: ':'Star Passport: ')+passportTitle(signs,locale);
 const description=locale==='uk'?'А ви точно знаєте свій знак? Перевірте за одну дату народження.':'Are you sure you know your sign? Check with one birth date.';
 return {title:title+' | Galaxiora',description,robots:{index:false,follow:true},alternates:{canonical:'/'+locale+'/passport/'+code},
  openGraph:{type:'website',siteName:'Galaxiora',title,description,url:'/'+locale+'/passport/'+code,locale:locale==='uk'?'uk_UA':'en_US'},twitter:{card:'summary_large_image',title,description}};
}
export default async function SharedPassport({params}:Props){
 const {locale,code}=await params,signs=parsePassportCode(code);
 if(!isPortalLocale(locale)||!signs)notFound();
 const uk=locale==='uk';
 return <PortalShell locale={locale} active="astrology" languagePath={'passport/'+code}>
  <div className={base.wrap}>
   <PassportCard signs={signs} locale={locale} heading="h1"/>
   <section className={styles.cta}><h2>{uk?'А ви точно знаєте свій знак?':'Are you sure you know yours?'}</h2>
    <p>{uk?'На Заході й у ведичній астрології він часто різний. Досить дати народження, без реєстрації.':'In Western and Vedic astrology it is often different. Your birth date is enough, no sign-up.'}</p>
    <Link href={'/'+locale+'/astrology/jyotish'}>{uk?'Показати мої знаки':'Show my signs'}</Link></section>
  </div>
 </PortalShell>;
}
