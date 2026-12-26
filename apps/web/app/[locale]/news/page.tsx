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
 const title=uk?'Новини астрології та неба: що відбувається зараз | Galaxiora':'Astrology and Sky News: What Is Happening Now | Galaxiora';
 const description=uk?'Астрологія, астрономія, Таро й практика простими словами: що скоро зміниться на небі, гороскоп на сьогодні, карта дня та свіжі статті щодня.':
  'Astrology, astronomy, Tarot and practice in plain words: what is about to change in the sky, today’s horoscope, the card of the day and new articles daily.';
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
