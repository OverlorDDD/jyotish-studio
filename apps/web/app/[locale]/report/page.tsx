import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import PortalShell from '../../components/PortalShell';
import {isPortalLocale} from '../../../lib/brand';
import {readShopCatalog} from '../../../lib/billing-server';
import {indexRobots,publicSiteOrigin} from '../../../lib/site-indexing';
import ReportShop from './ReportShop';
export const dynamic='force-dynamic';
type Props={params:Promise<{locale:string}>;searchParams:Promise<{order?:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {locale}=await params,uk=locale==='uk',base=publicSiteOrigin()||'https://galaxiora.com',data=await readShopCatalog();
 return {title:uk?'PDF-звіт натальної карти Джйотіш':'Vedic Birth Chart Report in PDF',description:uk?'Усі 16 карт, дванадцять сфер життя простими словами, плюси, мінуси й періоди життя в одному PDF.':'All 16 charts, twelve areas of life in plain words, strengths, weaknesses and life periods in one PDF.',
  alternates:{canonical:base+'/'+locale+'/report',languages:{en:base+'/en/report',uk:base+'/uk/report','x-default':base+'/en/report'}},robots:indexRobots(data?.mode==='live'&&data.checkout)};
}
export default async function ReportPage({params,searchParams}:Props){
 const {locale}=await params;if(!isPortalLocale(locale))notFound();
 const catalog=await readShopCatalog();if(!catalog?.products.some(p=>p.code==='natal-report'))notFound();
 const {order}=await searchParams;
 return <PortalShell locale={locale} languagePath="report"><ReportShop locale={locale} catalog={catalog} orderId={order&&/^[0-9a-f-]{36}$/i.test(order)?order:undefined}/></PortalShell>;
}
