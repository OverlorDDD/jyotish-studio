import {notFound} from 'next/navigation';
import type {Metadata} from 'next';
import PortalShell from '../../components/PortalShell';
import AuraExperience from '../../components/aura/AuraExperience';
import {publicIndexingEnabled} from '../../../lib/site-indexing';
export const dynamic='force-dynamic';
export async function generateMetadata({params}:{params:Promise<{locale:string}>}):Promise<Metadata>{
 const {locale}=await params;if(locale!=='uk'&&locale!=='en')notFound();
 const uk=locale==='uk',title=uk?'GalaxiAura — портрет аури та біоритми | Galaxiora':'GalaxiAura — Aura portrait & biorhythms | Galaxiora';
 const description=uk?'Створіть кольоровий портрет аури за допомогою камери, дослідіть чотири біоритми та збережіть персональний звіт GalaxiAura.':'Create a color aura portrait with your camera, explore four birth-date biorhythm cycles and save your personal GalaxiAura report.';
 return {title,description,robots:{index:process.env.GAURA_PREVIEW_ENABLED==='1'&&process.env.GAURA_PUBLIC_INDEXING==='1'&&publicIndexingEnabled(),follow:true},alternates:{canonical:'/'+locale+'/aura',languages:{uk:'/uk/aura',en:'/en/aura','x-default':'/en/aura'}},openGraph:{title,description,type:'website',locale:uk?'uk_UA':'en_US'}};
}
export default async function AuraPage({params}:{params:Promise<{locale:string}>}){
 const {locale}=await params;if(process.env.GAURA_PREVIEW_ENABLED!=='1'||(locale!=='uk'&&locale!=='en'))notFound();
 return <PortalShell locale={locale} active="aura" languagePath="aura"><AuraExperience locale={locale}/></PortalShell>;
}
