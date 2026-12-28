import {notFound} from 'next/navigation';
import type {Metadata} from 'next';
import PortalShell from '../../components/PortalShell';
import PanchangaHub from '../../components/PanchangaHub';
import {PanchangaSearchGuide} from '../../components/SearchGuides';
import PanchangaCityIndex from '../../components/PanchangaCityIndex';
import PanchangaQuickLinks from '../../components/PanchangaQuickLinks';
import PanchangaFaq from '../../components/PanchangaFaq';
import {BRAND,isPortalLocale,type PortalLocale} from '../../../lib/brand';
import {fetchDefaultDay} from '../../../lib/panchanga-default-day';
import {indexRobots} from '../../../lib/site-indexing';
const SEO_COPY={"uk":{"title":"Панчанга сьогодні — Тітхі та Накшатра","description":"Тітхі, накшатра й схід Сонця для вашого міста. Перегляньте п’ять складників Панчанги та сприятливі години для починань за правилами мухурти."},"en":{"title":"Panchang Today by City — Tithi & Nakshatra","description":"Find tithi, nakshatra and sunrise for your city. See the five limbs of Panchanga and favourable times for new starts based on traditional Muhurta rules."}} as const;
export async function generateMetadata({params}:{params:Promise<{locale:string}>}):Promise<Metadata>{
 const {locale}=await params;
 if(!isPortalLocale(locale))return {};
 const current=SEO_COPY[locale],path="panchanga";
 const canonical='/'+locale+'/'+path;
 return {title:current.title+' | Galaxiora',description:current.description,robots:indexRobots(),
  alternates:{canonical,languages:{uk:'/uk/'+path,en:'/en/'+path,'x-default':'/en/'+path}},
  openGraph:{title:current.title,description:current.description,type:'website',locale:locale==='uk'?'uk_UA':'en_US',
   url:canonical,siteName:'Galaxiora',images:['/opengraph-image']},
  twitter:{card:'summary_large_image',title:current.title,description:current.description,images:['/opengraph-image']}};
}
// Send one instant to both renders, including across local midnight.
export const dynamic='force-dynamic';
export function generateStaticParams(){return BRAND.locales.map(locale=>({locale}));}
export default async function PanchangaPage({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const {locale}=await params;if(!isPortalLocale(locale))notFound();
 const query=await searchParams,initialTime=Date.now();
 // A link to another date or city starts empty, never with the default day.
 const initialDay=query.date||query.city?null:await fetchDefaultDay(locale,initialTime);
 return <PortalShell locale={locale as PortalLocale} active="panchanga" languagePath="panchanga">
  <PanchangaQuickLinks locale={locale as PortalLocale}/>
  <PanchangaHub locale={locale as PortalLocale} initialTime={initialTime} initialDay={initialDay}/>
  <PanchangaFaq locale={locale as PortalLocale}/>
  <details style={{width:'min(100% - 32px,1024px)',boxSizing:'border-box',margin:'0 auto 28px',padding:'16px clamp(16px,3vw,26px)',
   borderRadius:'20px',border:'1px solid rgba(214,185,127,.26)',background:'linear-gradient(145deg,#1b2b44,#16243a)',color:'#e6ecf5'}}>
   <summary style={{cursor:'pointer',fontWeight:700,color:'#e8c08a'}}>{locale==='uk'?'Як читати Панчангу: короткий довідник':'How to read Panchanga: guide'}</summary>
   <PanchangaSearchGuide locale={locale as PortalLocale}/>
  </details>

  <PanchangaCityIndex locale={locale as PortalLocale}/>
 </PortalShell>;
}
