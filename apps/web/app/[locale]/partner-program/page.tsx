import {permanentRedirect,notFound} from 'next/navigation';
import {isPortalLocale} from '../../../lib/brand';
/** The programme now lives on the partners page. */
export default async function Page({params}:{params:Promise<{locale:string}>}){
 const {locale}=await params;if(!isPortalLocale(locale))notFound();
 permanentRedirect('/'+locale+'/partners#contact');
}
