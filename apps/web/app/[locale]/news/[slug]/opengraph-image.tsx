import {fetchAutoArticle} from '../../../../lib/auto-news';
import {cover,eventCover,storyCover} from '../../../../lib/news-cover';
import {TOPIC_COPY,fetchNewsStory,isNewsTopic,isOwn,newsTitle,storyKey,type NewsLocale} from '../../../../lib/news-public';
import {rubricArt} from '../../../../lib/news-rubric-art';
import {composeSkyArticle} from '../../../../lib/news-sky';
import {OG_SIZE} from '../../../../lib/og-cards';
import {SHARE_TYPE,pageCard,shareCard} from '../../../../lib/share-cards';

/** Weekly and monthly reports keep their own artwork. */
const rubricPicture=(r:{kind:'week'|'month';key:string}|null|undefined)=>r?rubricArt(r.kind,r.key)?.jpg||null:null;
/** The preview says what the story is about: its own title on the picture chosen for it. */
export const alt='GalaxiNews — Galaxiora';
export const size=OG_SIZE;
export const contentType=SHARE_TYPE;
export const dynamic='force-dynamic';
export default async function StoryImage({params}:{params:Promise<{locale:string;slug:string}>}){
 const {locale:raw,slug}=await params,locale:NewsLocale=raw==='uk'?'uk':'en',action=locale==='uk'?'Читати':'Read';
 if(isNewsTopic(slug))return shareCard({kicker:'GalaxiNews',title:TOPIC_COPY[slug][locale],action,image:storyCover({id:slug,topic:slug,titleEn:''}).src});
 const key=storyKey(slug),auto=key?await fetchAutoArticle(key):null;
 if(auto){
  const art=storyCover({id:auto.id,topic:auto.topic,titleEn:auto.en.title});
  return shareCard({kicker:TOPIC_COPY[auto.topic][locale],title:auto[locale].title,action,image:art.src,cards:art.cards});
 }
 const item=key?(await fetchNewsStory(key))?.item:null;
 if(!item)return pageCard('news',locale);
 const own=isOwn(item)&&item.event?composeSkyArticle(item.event):null,title=own?own.headline[locale]:newsTitle(item,locale);
 if(!title)return pageCard('news',locale);
 return shareCard({kicker:TOPIC_COPY[item.topic]?.[locale]||'GalaxiNews',title,action,
  image:rubricPicture(item.rubric)||(item.event?cover(eventCover(item.event)):storyCover({id:item.id,topic:item.topic,titleEn:item.titleEn||item.title})).src});
}
