import {notFound} from 'next/navigation';
import type {Metadata} from 'next';
import AuraExperience from '../../components/aura/AuraExperience';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'GalaxiAura · Preview',robots:{index:false,follow:false}};
export default async function AuraPage({params}:{params:Promise<{locale:string}>}){
 const {locale}=await params;if(process.env.GAURA_PREVIEW_ENABLED!=='1'||(locale!=='uk'&&locale!=='en'))notFound();
 return <main style={{maxWidth:900,margin:'auto',padding:12}}><a href={'/'+locale+'/partners'}>{locale==='uk'?'← Партнери':'← Partners'}</a><AuraExperience locale={locale}/></main>;
}
