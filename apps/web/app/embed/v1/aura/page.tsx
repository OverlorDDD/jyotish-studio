import {notFound} from 'next/navigation';
import type {Metadata} from 'next';
import AuraExperience from '../../../components/aura/AuraExperience';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'GalaxiAura widget preview',robots:{index:false,follow:false}};
export default async function Embed({searchParams}:{searchParams:Promise<{lang?:string}>}){
 if(process.env.GAURA_PREVIEW_ENABLED!=='1')notFound();
 const q=await searchParams;return <AuraExperience embedded locale={q.lang==='uk'?'uk':'en'}/>;
}
