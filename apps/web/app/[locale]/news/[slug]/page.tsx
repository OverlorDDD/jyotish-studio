import {cache} from 'react';
import {composeRubric,type RubricData} from '../../../../lib/news-rubric';
import type {Metadata} from 'next';
import {notFound,permanentRedirect,redirect} from 'next/navigation';
import NewsPortal from '../../../components/news/NewsPortal';
import NewsStory from '../../../components/news/NewsStory';
import AutoStory from '../../../components/news/AutoStory';
import {autoPath,fetchAutoArticle,languagesOf} from '../../../../lib/auto-news';
import {isPortalLocale} from '../../../../lib/brand';
import {indexRobots,publicIndexingEnabled,publicSiteOrigin} from '../../../../lib/site-indexing';
import {isIndexable} from '../../../../lib/index-policy';
import {TOPIC_COPY,fetchNewsFeed,fetchNewsStory,fetchRubricData,fetchSkyEvents,isNewsTopic,isOwn,kyivDate,newsTeaser,newsTitle,
 storyIndexable,storyKey,storySlug,type NewsItem,type NewsLocale} from '../../../../lib/news-public';
import {composeSkyArticle} from '../../../../lib/news-sky';
import {rubricArt} from '../../../../lib/news-rubric-art';

export const dynamic='force-dynamic';
type Props={params:Promise<{locale:string;slug:string}>};

// Request-local cache shared by generateMetadata and the story render.
// Never fetch a rubric for syndicated articles or use the generic weekly
// teaser if the actual dated highlights are already available.
const readRubric=cache(fetchRubricData);
function rubricDescription(data:RubricData|null,locale:NewsLocale){
 return data?composeRubric(data,()=>undefined).lead[locale]:undefined;
}

function headline(item:NewsItem,locale:NewsLocale){
 const a=isOwn(item)&&item.event?composeSkyArticle(item.event):null;
 return {title:a?a.headline[locale]:newsTitle(item,locale),lead:a?a.lead[locale]:newsTeaser(item,locale)};
}
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {locale,slug}=await params;if(!isPortalLocale(locale))return {};
 const uk=locale==='uk';
 if(isNewsTopic(slug)){
  const c=TOPIC_COPY[slug],name=uk?c.uk:c.en;
  const title=uk?name+' — новини | GalaxiNews':name+' News | GalaxiNews';
  const description=uk?c.leadUk:c.leadEn;
  return {title,description,robots:{...indexRobots(isIndexable('news/'+slug)),'max-image-preview':'large'},
   alternates:{canonical:'/'+locale+'/news/'+slug,languages:{uk:'/uk/news/'+slug,en:'/en/news/'+slug,'x-default':'/en/news/'+slug}},
   openGraph:{type:'website',siteName:'Galaxiora',title,description,url:'/'+locale+'/news/'+slug,locale:uk?'uk_UA':'en_US'}};
 }
 const key=storyKey(slug),auto=key?await fetchAutoArticle(key):null;
 if(auto){
  const a=auto[locale],path=autoPath(auto,locale),langs=languagesOf(auto);
  const languages:Record<string,string>=Object.fromEntries(langs.map(l=>[l,autoPath(auto,l)]));if(langs.length>1)languages['x-default']=languages.en;
  return {title:a.title+' | Galaxiora',description:a.lead,alternates:{canonical:path,languages},
   robots:auto.indexable?{...indexRobots(),'max-image-preview':'large'}:{index:false,follow:true},
   openGraph:{type:'article',siteName:'Galaxiora',title:a.title,description:a.lead,url:path,locale:uk?'uk_UA':'en_US',publishedTime:auto.publishedAt}};
 }
 const data=key?await fetchNewsStory(key):null;
 if(!data)return {title:'GalaxiNews',robots:{index:false,follow:true}};
 const item=data.item,h=headline(item,locale);
 const other:NewsLocale=uk?'en':'uk',otherTitle=headline(item,other).title;
 const path='/'+locale+'/news/'+storySlug(item,locale);
 const languages:Record<string,string>={[locale]:path};
 if(otherTitle)languages[other]='/'+other+'/news/'+storySlug(item,other);
 if(languages.en)languages['x-default']=languages.en;
 const own=storyIndexable(item);
 const rubric=own&&item.rubric?await readRubric(item.rubric.kind,item.rubric.key):null;
 const summary=rubricDescription(rubric,locale)||h.lead;
 return {title:(h.title||'GalaxiNews')+' | GalaxiNews',description:summary?.slice(0,300)||undefined,
  robots:own?{...indexRobots(),'max-image-preview':'large'}:{index:false,follow:true},
  alternates:{canonical:path,languages},
  openGraph:{type:'article',siteName:'Galaxiora',title:h.title||'GalaxiNews',description:summary||undefined,url:path,
   locale:uk?'uk_UA':'en_US',publishedTime:item.portalPublishedAt||(item.publishedAccuracy==='observed'?undefined:item.publishedAt),section:uk?TOPIC_COPY[item.topic]?.uk:TOPIC_COPY[item.topic]?.en}};
}
export default async function NewsSlugPage({params}:Props){
 const {locale:raw,slug}=await params;if(!isPortalLocale(raw))notFound();
 const locale=raw as NewsLocale;
 // The personal feed of other publishers' headlines is closed.
 if(slug==='for-you')permanentRedirect('/'+locale+'/news');
 if(isNewsTopic(slug))return <NewsPortal locale={locale} topic={slug}/>;
 const key=storyKey(slug);if(!key)notFound();
 const auto=await fetchAutoArticle(key);
 if(auto){
  // A text in one language opens in that language; the other may be added later, so this is not permanent.
  const langs=languagesOf(auto);if(!langs.includes(locale))redirect(autoPath(auto,langs[0]));
  if('/'+locale+'/news/'+slug!==autoPath(auto,locale))permanentRedirect(autoPath(auto,locale));
  return <AutoStory article={auto} locale={locale}/>;
 }
 const data=await fetchNewsStory(key);if(!data)notFound();
 const item=data.item,h=headline(item,locale);
 // Stories of other publishers are no longer republished; old links lead to the topic.
 if(!isOwn(item))permanentRedirect('/'+locale+'/news/'+(isNewsTopic(item.topic)?item.topic:''));
 if(!h.title)notFound();
 const canonical=storySlug(item,locale);
 if(slug!==canonical)permanentRedirect('/'+locale+'/news/'+canonical);
 const own=isOwn(item);
 const [events,ownFeed,rubricData]=own?await Promise.all([fetchSkyEvents(kyivDate(new Date(Date.now()-86400000)),21),
  fetchNewsFeed({locale,scope:'own',limit:48,sort:'latest'}),
  item.rubric?readRubric(item.rubric.kind,item.rubric.key):Promise.resolve(null)]):[[],{items:[]},null];
 const base=publicSiteOrigin(),url=(base||'https://galaxiora.com')+'/'+locale+'/news/'+canonical;
 const jsonLd=own&&base&&publicIndexingEnabled()?JSON.stringify({
  '@context':'https://schema.org','@type':'NewsArticle',headline:h.title,description:rubricDescription(rubricData,locale)||h.lead||undefined,
  datePublished:item.portalPublishedAt||(item.publishedAccuracy==='observed'?undefined:item.publishedAt),dateModified:item.portalPublishedAt||(item.publishedAccuracy==='observed'?undefined:item.publishedAt),inLanguage:locale==='uk'?'uk-UA':'en',
  mainEntityOfPage:url,image:[(item.rubric&&rubricArt(item.rubric.kind,item.rubric.key)?base+rubricArt(item.rubric.kind,item.rubric.key)!.jpg:url+'/opengraph-image')],
  author:{'@type':'Organization',name:'Galaxiora',url:base},
  publisher:{'@type':'Organization',name:'Galaxiora',logo:{'@type':'ImageObject',url:base+'/galaxiora-favicon.png'}},
  isAccessibleForFree:true,articleSection:locale==='uk'?TOPIC_COPY[item.topic]?.uk:TOPIC_COPY[item.topic]?.en
 }).replace(/</g,'\\u003c'):null;
 return <NewsStory item={item} related={data.related} events={events} ownItems={ownFeed.items} locale={locale} jsonLd={jsonLd} shareUrl={url} rubricData={rubricData}/>;
}
