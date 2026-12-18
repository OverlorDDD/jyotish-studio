import {newsTitle,type NewsItem,type NewsLocale,type NewsReference} from './news-public.ts';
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

/** Two meaningful matching words, same topic; never claim a video depicts the event. */
export function relatedReferenceVideo(item:NewsItem,rows:readonly NewsReference[]){
 const stop=new Set(['about','after','before','today','tomorrow','guide','learn','practice','video','news','yoga','tarot','astrology','meditation','vedic','astronomy','jyotish','with','from','your','this','that','what','when','will','into','the','and']);
 const tokens=(title:string)=>new Set((title.toLowerCase().match(/[\p{L}]{4,}/gu)||[]).filter(w=>!stop.has(w)));
 const wanted=tokens(item.title+' '+(item.titleEn||''));
 const ranked=rows.filter(r=>r.format==='video'&&r.topic===item.topic).map(r=>({r,score:[...tokens(r.title)].filter(w=>wanted.has(w)).length})).filter(x=>x.score>=2).sort((a,b)=>b.score-a.score||b.r.dateLabel.localeCompare(a.r.dateLabel));
 return ranked[0]?.r??null;
}
