/** IQ1: which public pages we ask search engines to index.
 * One rule for both the robots meta and the sitemap, so they can never disagree.
 * A page that is left out stays public, linked and usable: it is `noindex, follow`.
 * Never block these paths in robots.txt: crawlers must be able to read the noindex.
 * Background and measurements: docs/seo/iq1-index-quality-20261225.md, docs/seo/iq2-index-focus-20261228.md */
import {SIGNS,HORO_YEAR} from './horoscope-signs.ts';
import {parsePair} from './compatibility.ts';
import {tarotCardBySlug} from './tarot-meanings.ts';
import {tarotGuideBySlug} from './tarot-guides.ts';
import {panchangaCityBySlug} from './panchanga-cities.ts';
import {isNewsTopic} from './news-public.ts';

/** One city answers «Panchanga for a city». Six city pages shared 85–88% of their text; Kyiv alone is about 90% its own. */
export const INDEXED_CITIES:readonly string[]=['kyiv'];
/** Yearly sign pages that have their own written text: «leo» or «vedic/leo». Generated ones share up to 89% with a neighbour. */
export const WRITTEN_YEARS:readonly string[]=[];
/** A page that repeats another one names it as canonical: it works for people, search engines get the main page. */
const MERGED:Readonly<Record<string,string>>={'yoga/gentle-breath':'yoga'};
export const canonicalSuffix=(suffix:string):string=>MERGED[suffix]??suffix;


/** `suffix` is the path without the locale: «horoscope/leo/week», «tarot/cards/death». */
export function isIndexable(suffix:string):boolean{
 const p=suffix.split('/').filter(Boolean);
 if(p[0]==='horoscope'){
  // 78 pairs assembled from shared element/aspect texts. The hub and the calculator stay.
  if(p[1]==='compatibility')return !(p[2]&&parsePair(p[2]));
  const rest=p[1]==='vedic'?p.slice(2):p.slice(1);
  // One page per sign answers «today» and the days ahead. A yearly page opens when its own text is written.
  if(SIGNS.some(s=>s.slug===rest[0]))return !rest[1]||rest[1]===String(HORO_YEAR)&&WRITTEN_YEARS.includes((p[1]==='vedic'?'vedic/':'')+rest[0]);
  return true;
 }
 // A card page opens for indexing as soon as an in-depth guide is written for it.
 if(p[0]==='tarot'&&p[1]==='cards'&&p[2]&&tarotCardBySlug(p[2]))return tarotGuideBySlug(p[2])!=null;
 if(p[0]==='panchanga'&&p[1]&&panchangaCityBySlug(p[1]))return INDEXED_CITIES.includes(p[1]);
 // The forum has no public discussions yet; open it again when it does.
 if(p[0]==='community')return false;
 // Topic pages repeat the hub in a short form. Our own stories and the news hub stay.
 if(p[0]==='news'&&p[1]&&isNewsTopic(p[1]))return false;
 return true;
}
