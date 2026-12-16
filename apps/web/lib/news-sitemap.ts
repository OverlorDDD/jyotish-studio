/** First-party canonical URLs only; calculated sky articles use the same
 * bilingual headline composition as the existing story route, but retain
 * the established storySlug even when the stored localized title is empty. */
import {newsTitle,storySlug,storyIndexable,type NewsItem} from './news-public.ts';
import {composeSkyArticle} from './news-sky.ts';
export function ownStorySitemapEntries(own:readonly NewsItem[],base:string){
 return own.filter(storyIndexable).flatMap(i=>{
  const article=i.event?composeSkyArticle(i.event):null;
  const languages:Record<string,string>={};
  for(const l of ['uk','en'] as const)if(article?.headline[l]||newsTitle(i,l))languages[l]=[base,l,'news',storySlug(i,l)].join('/');
  if(languages.en)languages['x-default']=languages.en;
  return (['uk','en'] as const).filter(l=>languages[l]).map(l=>({url:languages[l],lastModified:i.publishedAt,alternates:{languages}}));
 });
}
