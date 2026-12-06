import {newsTitle,type NewsItem,type NewsLocale} from './news-public.ts';
/** Small editorial allowlist. Link only; no player, cookies, API or video schema.
 * Source: NASA Video, YouTube listing checked 2026-12-06.
 * This is a general explanation, never a claim of footage of the story's event. */
export const LUNAR_ECLIPSE={title:'How Does a Lunar Eclipse Work?',publisher:'NASA Video',url:'https://www.youtube.com/watch?v=mbT50-rppaU',language:'en',checkedOn:'2026-12-06'} as const;
export function relatedNewsVideo(item:NewsItem,locale:NewsLocale){
 if(!['astronomy','astrology','jyotish'].includes(item.topic))return null;
 const title=newsTitle(item,locale);if(!title)return null;
 const evidence=title+' '+item.title;
 return /\blunar eclipses?\b|місячн[\p{L}]*\s+затемнен/iu.test(evidence)?LUNAR_ECLIPSE:null;
}
