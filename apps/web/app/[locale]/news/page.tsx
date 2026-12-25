import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import NewsPortal from '../../components/news/NewsPortal';
import {isPortalLocale} from '../../../lib/brand';
import {indexRobots} from '../../../lib/site-indexing';

export const dynamic='force-dynamic';
type Props={params:Promise<{locale:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {locale}=await params;if(!isPortalLocale(locale))return {};
 const uk=locale==='uk';
 const title=uk?'Що зараз на небі: новини планет, Місяця й накшатр | Galaxiora':'What Is in the Sky Now: Planets, Moon and Nakshatras | Galaxiora';
 const description=uk?'Події неба з точним часом і поясненням для вашого знака Місяця: переходи планет, молодик і повня, затемнення, накшатра дня, карта дня й практика.':
  'Sky events with exact times and a line for your Moon sign: planetary ingresses, New and Full Moon, eclipses, the nakshatra, card and practice of the day.';
 return {title,description,robots:{...indexRobots(),'max-image-preview':'large'},
  alternates:{canonical:'/'+locale+'/news',languages:{uk:'/uk/news',en:'/en/news','x-default':'/en/news'},
   types:{'application/rss+xml':'/'+locale+'/news/rss.xml'}},
  openGraph:{type:'website',siteName:'Galaxiora',title,description,url:'/'+locale+'/news',locale:uk?'uk_UA':'en_US',images:['/opengraph-image']},
  twitter:{card:'summary_large_image',title,description,images:['/opengraph-image']}};
}
export default async function NewsPage({params}:Props){
 const {locale}=await params;if(!isPortalLocale(locale))notFound();
 return <NewsPortal locale={locale as 'uk'|'en'}/>;
}
