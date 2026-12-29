import type {Metadata} from 'next';
import {cookies} from 'next/headers';
import {notFound} from 'next/navigation';
import PortalShell from '../../components/PortalShell';
import {isPortalLocale} from '../../../lib/brand';
import type {Program} from '../../../lib/referrals';
import {indexRobots,publicSiteOrigin} from '../../../lib/site-indexing';
import PartnerProgram from './PartnerProgram';
export const dynamic='force-dynamic';
type Props={params:Promise<{locale:string}>};
async function read():Promise<Program|null>{
 try{const s=(await cookies()).get('jyotish_session')?.value,r=await fetch((process.env.INTERNAL_API_ORIGIN||'http://127.0.0.1:4000')+'/api/v1/referrals/program',{cache:'no-store',signal:AbortSignal.timeout(3000),headers:s?{Cookie:'jyotish_session='+s}:{}});return r.ok?await r.json() as Program:null;}catch{return null;}
}
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {locale}=await params,uk=locale==='uk',base=publicSiteOrigin()||'https://galaxiora.com',data=await read();
 return {title:uk?'Партнерська програма Galaxiora: 15% із продажу':'Galaxiora Partner Programme: 15% per Sale',description:uk?'Рекомендуйте курси й консультації Galaxiora своїй аудиторії та отримуйте 15%.':'Recommend Galaxiora courses and consultations to your audience and earn 15%.',
  alternates:{canonical:base+'/'+locale+'/partner-program',languages:{en:base+'/en/partner-program',uk:base+'/uk/partner-program','x-default':base+'/en/partner-program'}},robots:indexRobots(data?.mode==='live')};
}
export default async function Page({params}:Props){
 const {locale}=await params;if(!isPortalLocale(locale))notFound();const data=await read();if(!data)notFound();
 return <PortalShell locale={locale} languagePath="partner-program"><PartnerProgram locale={locale} initial={data} origin={publicSiteOrigin()||'https://galaxiora.com'}/></PortalShell>;
}
