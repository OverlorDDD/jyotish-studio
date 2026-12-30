import type {Metadata} from 'next';
import {notFound,redirect} from 'next/navigation';
import EditorialArticle from '../../../components/EditorialArticle';
import {isPortalLocale} from '../../../../lib/brand';
import {indexRobots} from '../../../../lib/site-indexing';
import {publishedDetail,entryAlternates,entryPath,coverPath} from '../../../../lib/editorial-public';
export const dynamic='force-dynamic';
type Props={params:Promise<{locale:string;slug:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {locale,slug}=await params;
 if(!isPortalLocale(locale))return {};
 const entry=await publishedDetail('ACADEMY',slug);
 if(!entry||!entry.document.author||!entry.languages.includes(locale))return {robots:{index:false,follow:false}};
 const {title,summary,cover,author}=entry.document;
 return {title:title[locale]+' | Galaxiora',description:summary[locale],authors:[{name:author.name}],robots:indexRobots(),alternates:entryAlternates(entry,locale),
  openGraph:{type:'article',title:title[locale],description:summary[locale],...(cover?{images:[{url:coverPath(cover.id),alt:cover.alt[locale]}]}:{})}};
}
export default async function BlogPostPage({params}:Props){
 const {locale,slug}=await params;
 if(!isPortalLocale(locale))notFound();
 const entry=await publishedDetail('ACADEMY',slug);
 if(!entry)notFound();
 // Unsigned materials live in GalaxiPedia; a post opens in the language it is written in.
 if(!entry.document.author||!entry.languages.includes(locale))redirect(entryPath(entry,entry.languages.includes(locale)?locale:entry.languages[0]));
 return <EditorialArticle entry={entry} locale={locale}/>;
}
