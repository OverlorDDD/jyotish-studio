import Link from 'next/link';
import {ArrowLeft,ShieldCheck} from 'lucide-react';
import PortalShell from './PortalShell';
import PublishedAcademyQuiz from './PublishedAcademyQuiz';
import GlossaryText from './GlossaryText';
import GalaxiComBridge from './GalaxiComBridge';
import EditorialBody from './EditorialBody';
import {PEDIA_CATEGORIES} from '../../lib/pedia-content';
import {coverPath,entryBase} from '../../lib/editorial-public';
import {articleStructuredData} from '../../lib/seo-structured';
import type {PublishedContent,Locale} from '../../lib/editorial-public';
export default function EditorialArticle({entry,locale}:{entry:PublishedContent;locale:Locale}){
 const uk=locale==='uk',academy=entry.kind==='ACADEMY',base=entryBase(entry),author=entry.document.author,both=entry.languages.length>1;
 const cover=entry.document.cover;
 const topic=PEDIA_CATEGORIES.find(x=>x.id===entry.topic);
 const jsonLd=articleStructuredData({locale,path:'/'+locale+'/'+base+'/'+entry.slug,
  title:entry.document.title[locale],description:entry.document.summary[locale],publishedAt:entry.publishedAt,modifiedAt:entry.updatedAt,image:cover?coverPath(cover.id):undefined,author:author?.name});
 return <PortalShell locale={locale} active={academy?'learn':'yoga'} languagePath={both?base+'/'+entry.slug:base}>
  {jsonLd&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd}}/>}
  <div className="as-wellness as-wellness-detail as-academy-detail">
   <Link href={'/'+locale+'/'+base} className="as-wellness-back"><ArrowLeft size={16}/>{author?(uk?'До блогу':'Back to the blog'):uk?'До бібліотеки':'Back to library'}</Link>
   <article className="as-academy-article">
    <header className="as-wellness-detail-head"><span className="as-overline">{academy&&topic?<Link href={'/'+locale+'/pedia/topic/'+topic.id}>{topic.title[locale]}</Link>:entry.topic.toUpperCase()} · GALAXIORA</span>
     <h1><GlossaryText text={entry.document.title[locale]} locale={locale}/></h1><p><GlossaryText text={entry.document.summary[locale]} locale={locale}/></p>
     {author&&<p className="as-article-author">{uk?'Автор: ':'By '}<strong>{author.name}</strong></p>}
     {academy&&<small>{uk?'Опубліковано: ':'Published: '}{new Date(entry.publishedAt).toLocaleDateString(uk?'uk-UA':'en-GB')}</small>}</header>
    {cover&&/^[a-f0-9]{64}$/.test(cover.id)?<figure className="as-editorial-cover"><img src={coverPath(cover.id)} alt={cover.alt[locale]} decoding="async"/>{cover.credit?<figcaption>{cover.credit}</figcaption>:null}</figure>:null}
    <EditorialBody body={entry.document.body[locale]} locale={locale} steps={!academy&&entry.topic!=='breathing'} outside={!!author}/>
    {author?.about?<aside className="as-wellness-note"><div><strong>{author.name}</strong><p>{author.about}</p></div></aside>:null}
    {!academy&&entry.document.safety?<aside className="as-wellness-note"><ShieldCheck size={22}/><div><strong>{uk?'Безпека':'Safety'}</strong><p><GlossaryText text={entry.document.safety[locale]} locale={locale}/></p></div></aside>:null}
    {academy&&entry.document.quiz?<PublishedAcademyQuiz quiz={entry.document.quiz} locale={locale} slug={entry.slug}/>:null}
    <GalaxiComBridge kind={entry.kind} slug={entry.slug} title={entry.document.title[locale]} locale={locale}/>
   </article>
  </div>
 </PortalShell>;
}
