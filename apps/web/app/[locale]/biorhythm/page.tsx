import {notFound} from 'next/navigation';
import type {Metadata} from 'next';
import PortalShell from '../../components/PortalShell';
import BiorhythmOnly from '../../components/aura/BiorhythmOnly';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Galaxiora · Biorhythms',robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{locale:string}>}){
 const {locale}=await params;if(process.env.GAURA_PREVIEW_ENABLED!=='1'||(locale!=='uk'&&locale!=='en'))notFound();
 return <PortalShell locale={locale} active="aura" languagePath="biorhythm"><BiorhythmOnly locale={locale}/></PortalShell>;
}
