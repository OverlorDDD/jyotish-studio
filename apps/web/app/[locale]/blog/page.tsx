import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import PortalShell from '../../components/PortalShell';
import {EntryCards} from '../../components/EditorialPublishedCards';
import {isPortalLocale} from '../../../lib/brand';
import {indexRobots} from '../../../lib/site-indexing';
import {publishedList,blogItems} from '../../../lib/editorial-public';
export const dynamic='force-dynamic';
type Props={params:Promise<{locale:string}>};
const COPY={
 uk:{title:'Блог Galaxiora',description:'Статті запрошених авторів про астрологію, Таро, йогу та місячний календар.',
  intro:'Тут пишуть запрошені автори. Під кожною статтею є ім’я того, хто її написав.',empty:'Перші статті скоро з’являться. Хочете писати для нас? Напишіть на сторінці «Співпраця».',join:'Стати автором'},
 en:{title:'Galaxiora Blog',description:'Posts by guest authors about astrology, Tarot, yoga and the lunar calendar.',
  intro:'Guest authors write here. Every post carries the name of the person who wrote it.',empty:'The first posts are coming soon. Would you like to write for us? Get in touch on the Partnerships page.',join:'Become an author'}
} as const;
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {locale}=await params;
 if(!isPortalLocale(locale))return {};
 const items=await publishedList('ACADEMY'),t=COPY[locale];
 const languages=(['uk','en'] as const).filter(l=>blogItems(items,l).length>0);
 // An empty list stays out of search until the first post.
 return {title:t.title,description:t.description,robots:languages.includes(locale)?indexRobots():{index:false,follow:true},
  alternates:{canonical:'/'+locale+'/blog',languages:Object.fromEntries(languages.map(l=>[l,'/'+l+'/blog']))}};
}
export default async function BlogPage({params}:Props){
 const {locale}=await params;
 if(!isPortalLocale(locale))notFound();
 const t=COPY[locale],items=blogItems(await publishedList('ACADEMY'),locale);
 return <PortalShell locale={locale} active="learn" languagePath="blog">
  <div className="as-wellness">
   <header className="as-wellness-detail-head"><span className="as-overline">GALAXIORA</span><h1>{t.title}</h1><p>{items.length?t.intro:t.empty}</p></header>
   {items.length>0&&<EntryCards items={items} locale={locale}/>}
   <p className="as-blog-join"><a className="as-button as-button-secondary" href={'/'+locale+'/partners'}>{t.join}</a></p>
  </div>
 </PortalShell>;
}
