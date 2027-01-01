import type {MetadataRoute} from 'next';
import {academyProductionEnabled} from '../lib/academy-preview';
import {publicIndexingEnabled,publicSiteOrigin,SEO_PATHS} from '../lib/site-indexing';
import {YOGA_PRACTICES} from '../lib/yoga-content';
import {ACADEMY_LESSONS} from '../lib/academy-content';
import {PEDIA_ARTICLES,PEDIA_CATEGORIES} from '../lib/pedia-content';
import {MOON_SIGN_GUIDES} from '../lib/moon-sign-guides';
import {ALL_PAIRS} from '../lib/compatibility';
import {HORO_YEAR} from '../lib/horoscope-signs';
import {TAROT_LIBRARY} from '../lib/tarot-meanings';
import {PANCHANGA_CITIES} from '../lib/panchanga-cities';
import {NAKSHATRA_GUIDES} from '../lib/nakshatra-guides';
import {publishedList,partnerCmsExists,entryAlternates,blogItems,PARTNER_PREVIOUS} from '../lib/editorial-public';
import {NEWS_TOPICS,fetchNewsFeed} from '../lib/news-public';
import {approvedAutoRows,autoPath,languagesOf} from '../lib/auto-news';
import {canonicalSuffix,isIndexable} from '../lib/index-policy';
import {signalCache,storyEntries,validInstant} from '../lib/sitemap-evidence';
export const dynamic='force-dynamic';
const readSignals=signalCache();
const paths=(locale:'en'|'uk',suffix:string)=>'/'+locale+(suffix?'/'+suffix:'');
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 if(!publicIndexingEnabled())return [];
 const base=publicSiteOrigin()!;
 const now=new Date();
 const [signals,yoga,academy,ownUk,ownEn]=await Promise.all([readSignals(now),publishedList('YOGA'),publishedList('ACADEMY'),
  fetchNewsFeed({locale:'uk',scope:'own',limit:48,sort:'latest'}),fetchNewsFeed({locale:'en',scope:'own',limit:48,sort:'latest'})]);
 // Horoscopes v3: every sign × period in both systems, the hubs, Star Passport and the 78 compatibility pairs.
 const allPages=[...new Set([...SEO_PATHS,...(academyProductionEnabled()?['academy']:[]),...(process.env.GAURA_PREVIEW_ENABLED==='1'&&process.env.GAURA_PUBLIC_INDEXING==='1'?['aura']:[]),'horoscope/vedic','horoscope/my-sign',
  ...MOON_SIGN_GUIDES.flatMap(s=>['','/tomorrow','/week','/month','/'+HORO_YEAR].flatMap(p=>['horoscope/'+s.slug+p,'horoscope/vedic/'+s.slug+p])),
  'horoscope/compatibility',...ALL_PAIRS.map(p=>'horoscope/compatibility/'+p.slug),
  ...YOGA_PRACTICES.map(p=>'yoga/'+p.slug),...ACADEMY_LESSONS.map(l=>'pedia/'+l.slug),...PEDIA_ARTICLES.filter(a=>!(partnerCmsExists(academy)&&a.slug===PARTNER_PREVIOUS)).map(a=>'pedia/'+a.slug),
  ...PEDIA_CATEGORIES.map(c=>'pedia/topic/'+c.id),
  ...TAROT_LIBRARY.map(card=>'tarot/cards/'+card.slug),
  ...PANCHANGA_CITIES.map(city=>'panchanga/'+city.slug),
  'nakshatra',...NAKSHATRA_GUIDES.map(item=>'nakshatra/'+item.slug),
  ...NEWS_TOPICS.map(t=>'news/'+t)])];
 // /en and /uk redirect, and / is a 200 alias with canonical /en/astrology/jyotish.
 // Sitemap must list only final indexable URLs; never announce redirect aliases.
 const localized:MetadataRoute.Sitemap=allPages.filter(suffix=>suffix!=='').filter(suffix=>isIndexable(suffix)&&canonicalSuffix(suffix)===suffix).flatMap(suffix=>(['en','uk'] as const).map(locale=>({
  url:base+paths(locale,suffix),
  alternates:{languages:{en:base+paths('en',suffix),uk:base+paths('uk',suffix),'x-default':base+paths('en',suffix)}},
  lastModified:signals.get(paths(locale,suffix)),
 })));
 // Editorial materials and blog posts are listed only in the languages they are written in.
 for(const item of [...yoga,...academy]){
  const published=validInstant(item.publishedAt,now.getTime()),updated=validInstant(item.updatedAt,now.getTime());
  if(allPages.includes((item.kind==='YOGA'?'yoga/':'pedia/')+item.slug))continue;
  for(const locale of item.languages){
   const alt=entryAlternates(item,locale);
   localized.push({url:base+alt.canonical,alternates:{languages:Object.fromEntries(Object.entries(alt.languages).map(([l,p])=>[l,base+p]))},
    lastModified:published?(updated&&updated>published?updated:published):undefined});
  }
 }
 const blogLocales=(['uk','en'] as const).filter(l=>blogItems(academy,l).length>0);
 for(const locale of blogLocales)localized.push({url:base+paths(locale,'blog'),alternates:{languages:Object.fromEntries(blogLocales.map(l=>[l,base+paths(l,'blog')]))}});
 localized.push(...storyEntries(base,ownUk.items,ownEn.items,now.getTime()));
 // Automatic articles enter the sitemap one by one, after the owner approves each.
 for(const row of await approvedAutoRows()){
  const langs=languagesOf(row),languages:Record<string,string>=Object.fromEntries(langs.map(l=>[l,base+autoPath(row,l)]));
  if(langs.length>1)languages['x-default']=base+autoPath(row,'en');
  for(const locale of langs)localized.push({url:base+autoPath(row,locale),alternates:{languages},lastModified:new Date(row.publishedAt)});
 }
 return localized;
}
