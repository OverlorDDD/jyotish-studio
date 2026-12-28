import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import PortalShell from '../../components/PortalShell';
import {isPortalLocale} from '../../../lib/brand';
import {readShopCatalog} from '../../../lib/billing-server';
import {indexRobots,publicSiteOrigin} from '../../../lib/site-indexing';
import CourseShop from './CourseShop';
export const dynamic='force-dynamic';
type Props={params:Promise<{locale:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>};
const one=(v:string|string[]|undefined)=>typeof v==='string'?v:undefined;
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {locale}=await params,uk=locale==='uk',base=publicSiteOrigin()||'https://galaxiora.com',catalog=await readShopCatalog();
 return {title:uk?'Курси Джйотіш: рівні, програма й ціни':'Vedic Astrology Courses: Levels, Syllabus and Prices',
  description:uk?'П’ять рівнів Galaxiora Academy. Перший безкоштовний, рівні II–V платні. Уроки, вправи, іспит і диплом кожного рівня.':'Five Galaxiora Academy levels. Level I is free, Levels II–V are paid. Lessons, practice, an exam and a diploma at each level.',
  alternates:{canonical:base+'/'+locale+'/courses',languages:{en:base+'/en/courses',uk:base+'/uk/courses','x-default':base+'/en/courses'}},
  robots:indexRobots(catalog?.mode==='live'&&catalog.checkout)};
}
export default async function CoursesPage({params,searchParams}:Props){
 const {locale}=await params;if(!isPortalLocale(locale))notFound();
 const catalog=await readShopCatalog();if(!catalog)notFound();
 const query=await searchParams;
 return <PortalShell locale={locale} languagePath="courses"><CourseShop locale={locale} catalog={catalog} orderId={one(query.order)} partner={one(query.ref)}/></PortalShell>;
}
