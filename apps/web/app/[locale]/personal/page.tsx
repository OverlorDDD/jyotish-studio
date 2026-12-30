import type {Metadata} from 'next';
import {notFound,redirect} from 'next/navigation';
import {isPortalLocale} from '../../../lib/brand';
/** The former private dashboard. Old links and bookmarks lead to the public page; private data never lived in this URL. */
export const metadata:Metadata={robots:{index:false,follow:true}};
export default async function PersonalPage({params}:{params:Promise<{locale:string}>}){
 const {locale}=await params;if(!isPortalLocale(locale))notFound();
 redirect('/'+locale+'/my-universe');
}
