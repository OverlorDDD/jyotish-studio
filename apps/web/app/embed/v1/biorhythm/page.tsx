import {notFound} from 'next/navigation';
import type {Metadata} from 'next';
import BiorhythmOnly from '../../../components/aura/BiorhythmOnly';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Galaxiora biorhythm widget preview',robots:{index:false,follow:false}};
export default async function Embed({searchParams}:{searchParams:Promise<{lang?:string}>}){
 if(process.env.GAURA_PREVIEW_ENABLED!=='1')notFound();
 const q=await searchParams;return <BiorhythmOnly embedded locale={q.lang==='uk'?'uk':'en'}/>;
}
