import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {isPortalLocale} from '../../../../lib/brand';
import BreathingWidget from './BreathingWidget';

type Props={params:Promise<{locale:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {locale}=await params;
 return {title:locale==='uk'?'Дихальний таймер | Galaxiora':'Breathing timer | Galaxiora',robots:{index:false,follow:false}};
}
export default async function BreathingEmbedPage({params}:Props){
 const {locale}=await params;
 if(!isPortalLocale(locale))notFound();
 return <BreathingWidget locale={locale}/>;
}
