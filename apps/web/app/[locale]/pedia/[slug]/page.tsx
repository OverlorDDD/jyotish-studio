import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound,redirect,permanentRedirect} from 'next/navigation';
import {ArrowLeft,ArrowRight,ArrowUpRight} from 'lucide-react';
import PortalShell from '../../../components/PortalShell';
import AcademyQuiz from '../../../components/AcademyQuiz';
import GlossaryText from '../../../components/GlossaryText';
import {ACADEMY_LESSONS,ACADEMY_TOPICS,academyBySlug} from '../../../../lib/academy-content';
import {PEDIA_ARTICLES,pediaArticleBySlug} from '../../../../lib/pedia-content';
import PediaExamples from '../../../components/PediaExamples';
import PediaGuide from '../../../components/PediaGuide';
import {isPortalLocale} from '../../../../lib/brand';
import {indexRobots} from '../../../../lib/site-indexing';
import {publishedDetail,entryAlternates,entryPath,PARTNER_PREVIOUS,PARTNER_CMS,coverPath} from '../../../../lib/editorial-public';
import EditorialArticle from '../../../components/EditorialArticle';
import GalaxiComBridge from '../../../components/GalaxiComBridge';
import {articleStructuredData} from '../../../../lib/seo-structured';
export const dynamicParams=true;
type Params={params:Promise<{locale:string;slug:string}>};
export function generateStaticParams(){return (['uk','en'] as const).flatMap(locale=>[...ACADEMY_LESSONS,...PEDIA_ARTICLES].map(item=>({locale,slug:item.slug})));}
export async function generateMetadata({params}:Params):Promise<Metadata>{
 const {locale,slug}=await params,lesson=academyBySlug(slug);
 if(!isPortalLocale(locale))return {};
 if(slug===PARTNER_PREVIOUS&&await publishedDetail('ACADEMY',PARTNER_CMS))return {alternates:{canonical:'/'+locale+'/pedia/'+PARTNER_CMS}};
 const guide=pediaArticleBySlug(slug);
 if(guide)return {title:guide.title[locale]+' | GalaxiPedia',description:guide.summary[locale],
  robots:indexRobots(),alternates:{canonical:'/'+locale+'/pedia/'+slug,
  languages:{uk:'/uk/pedia/'+slug,en:'/en/pedia/'+slug,'x-default':'/en/pedia/'+slug}}};
 if(!lesson){
  const cms=await publishedDetail('ACADEMY',slug);
  if(!cms||!cms.languages.includes(locale))return {robots:{index:false,follow:false}};
  return {title:cms.document.title[locale]+' | GalaxiPedia',description:cms.document.summary[locale],robots:indexRobots(),...(cms.document.cover?{openGraph:{title:cms.document.title[locale],description:cms.document.summary[locale],images:[{url:coverPath(cms.document.cover.id),alt:cms.document.cover.alt[locale]}]}}:{}),alternates:entryAlternates(cms,locale)};
 }
 return {title:lesson.title[locale]+' | GalaxiPedia',description:lesson.description[locale],
  robots:indexRobots(),alternates:{canonical:'/'+locale+'/pedia/'+slug,
   languages:{uk:'/uk/pedia/'+slug,en:'/en/pedia/'+slug,'x-default':'/en/pedia/'+slug}}};
}
export default async function AcademyLessonPage({params}:Params){
 const {locale,slug}=await params,lesson=academyBySlug(slug);
 if(!isPortalLocale(locale))notFound();
 if(slug===PARTNER_PREVIOUS&&await publishedDetail('ACADEMY',PARTNER_CMS))permanentRedirect('/'+locale+'/pedia/'+PARTNER_CMS);
 const guide=pediaArticleBySlug(slug);
 if(guide)return <PediaGuide article={guide} locale={locale}/>;
 if(!lesson){
  const cms=await publishedDetail('ACADEMY',slug);
  if(!cms)notFound();
  if(!cms.languages.includes(locale)||cms.document.author)redirect(entryPath(cms,cms.languages.includes(locale)?locale:cms.languages[0]));
  return <EditorialArticle entry={cms} locale={locale}/>;
 }
 const uk=locale==='uk',position=ACADEMY_LESSONS.findIndex(l=>l.slug===slug),
  next=ACADEMY_LESSONS[position+1],topic=ACADEMY_TOPICS.find(t=>t.id===lesson.topic)!;
 const nextTopic=next&&next.topic!==lesson.topic?ACADEMY_TOPICS.find(t=>t.id===next.topic):undefined;
 const jsonLd=articleStructuredData({locale,path:'/'+locale+'/pedia/'+slug,
  title:lesson.title[locale],description:lesson.description[locale]});
 return <PortalShell locale={locale} active="learn" languagePath={'pedia/'+slug}>
  {jsonLd&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd}}/>}
  <div className="as-wellness as-academy-detail">
   <nav className="as-pedia-breadcrumb" aria-label={uk?'Навігація':'Breadcrumbs'}>
    <Link href={'/'+locale+'/pedia'}><ArrowLeft size={16} aria-hidden="true"/>GalaxiPedia</Link>
    <span aria-hidden="true">/</span>
    <Link href={'/'+locale+'/pedia/topic/'+topic.id}>{topic.title[locale]}</Link>
    <span aria-hidden="true">/</span>
    <span aria-current="page">{lesson.title[locale]}</span>
   </nav>
   <article className="as-academy-article">
    <header className="as-wellness-detail-head">
     <span className="as-overline">{topic.title[locale]} · {lesson.minutes} {uk?'хв читання':'min read'}</span>
     <h1>{lesson.title[locale]}</h1><p><GlossaryText text={lesson.description[locale]} locale={locale}/></p>
    </header>
    <nav className="as-lesson-contents" aria-label={uk?'Зміст уроку':'On this page'}>
     <strong>{uk?'У цьому уроці':'In this lesson'}</strong>
     {lesson.sections.map((section,i)=><a href={'#part-'+(i+1)} key={i}>{i+1}. {section.heading[locale]}</a>)}
     <a href="#knowledge-check">{uk?'Перевірка знань':'Knowledge check'}</a>
    </nav>
    <div className="as-lesson-sections">{lesson.sections.map((section,i)=>
     <section className="as-lesson-section" key={i} id={'part-'+(i+1)}>
      <span className="as-overline">{uk?'РОЗДІЛ':'CHAPTER'} {String(i+1).padStart(2,'0')}</span>
      <h2><GlossaryText text={section.heading[locale]} locale={locale}/></h2>
      {section.paragraphs.map((p,j)=><p key={j}><GlossaryText text={p[locale]} locale={locale}/></p>)}
     </section>
    )}</div>
    <aside className="as-lesson-takeaways"><h2>{uk?'Головне з уроку':'Key takeaways'}</h2>
     <ul>{lesson.takeaways.map((item,i)=><li key={i}><GlossaryText text={item[locale]} locale={locale}/></li>)}</ul>
     <PediaExamples slug={slug} locale={locale}/>
    </aside>
    <div id="knowledge-check"><AcademyQuiz locale={locale} quiz={lesson.quiz} slug={slug}/></div>
    <GalaxiComBridge kind="ACADEMY" slug={slug} title={lesson.title[locale]} locale={locale}/>
    <div className="as-lesson-navigation">
     <Link href={'/'+locale+'/'+lesson.related} className="as-button as-button-secondary">{uk?'Спробувати на практиці':'Explore related tool'} <ArrowUpRight size={16}/></Link>
     {next?<Link className="as-button as-button-primary" href={'/'+locale+'/pedia/'+next.slug}>{nextTopic?(uk?'Далі — ':'Next topic — ')+nextTopic.title[locale]:(uk?'Наступний урок':'Next lesson')} <ArrowRight size={16}/></Link>:
     <Link className="as-button as-button-primary" href={'/'+locale+'/pedia'}>{uk?'До бібліотеки':'Back to library'} <ArrowRight size={16}/></Link>}
    </div>
   </article>
  </div></PortalShell>;
}