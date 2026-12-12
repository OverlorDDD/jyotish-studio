/** Pure evidence helpers. Only topical evidence; no source/URL-only admission
 * and no invented date precision. Historical replay uses the production classifier. */
import type {Topic} from '../news-domain.ts';
const FESTIVAL=/\b(?:ekadashi|ekadasi|sankranti|amavasya|purnima|poornima|vrata|vrat|puja|pooja|darshan|yatra|kumbh mela|gita jayanti|mahashivaratri|navaratri|diwali|deepavali|dattatreya|gurucharitra|tirumala|jagannath|sanatana dharma)\b/i;
const CULTURAL=/\b(?:temples?|shrine|rituals?|festivals?|devotees?|pilgrimage|scripture|chanting|recitation|traditions?|ceremony|worship)\b/i;
const JYOTISH=/\b(?:jyoti(?:sh|s)[a]?|vedic astrolog\w*|sidereal|nak(?:sh|s)atras?|panchang[a]?|muhurta[m]?|muhurat[a]?|kundal[il]i?|vimshottari|navam(?:sh|s)a|lagna|graha|gochar|dasha)\b/i;
const PLANET=/\b(?:mercury|venus|mars|jupiter|saturn|rahu|ketu|sun|moon)\b/i;
const ASTRO_CONTEXT=/\b(?:retrograde|transits?|enters?|ingress|conjunction|trine|sextile|square|opposition)\b/i;
const ZODIAC=/\b(?:rashi|rashis|zodiac|aries|taurus|gemini|cancer|leo|virgo|libra|scorpio|sagittarius|capricorn|aquarius|pisces)\b/i;
export function additionalTopicEvidence(title:string):Topic[]{
 const out:Topic[]=[];
 if((FESTIVAL.test(title)&&CULTURAL.test(title))||/\bhindu\s+(?:temple|festival|community|pilgrim|ritual)/i.test(title))out.push('vedic');
 if(PLANET.test(title)&&ASTRO_CONTEXT.test(title)&&ZODIAC.test(title))out.push('astrology');
 if(/\b(?:rashi|rashis)\b/i.test(title)&&/\b(?:horoscope|astrolog\w*|planetary|nakshatra|panchang|gochar)\b/i.test(title))out.push('jyotish');
 if(/\b(?:breathwork|breathing exercises?)\b/i.test(title)&&/\b(?:yoga|pranayama|asana)\b/i.test(title))out.push('yoga');
 if(/\b(?:mindful(?:ness)?|meditat\w*|vipassana|zazen)\b/i.test(title)&&/\b(?:retreat|practice|training|research|study|stress|attention)\b/i.test(title))out.push('meditation');
 return out;
}
export function chooseExplicitTopic(title:string,matches:readonly Topic[]):Topic|null{
 // Do not send temple/festival news to Jyotish just because it names a tithi.
 if(matches.includes('vedic')&&FESTIVAL.test(title)&&CULTURAL.test(title)&&!JYOTISH.test(title))return 'vedic';
 return null;
}
function attr(tag:string,key:string){
 return new RegExp('(?:^|\\s)'+key+'\\s*=\\s*(?:"([^"]*)"|\\x27([^\\x27]*)\\x27)','i').exec(tag)?.slice(1).find(Boolean)||'';
}
export function atomArticleLink(node:string){
 const links=[...node.matchAll(/<link\b[^>]*>/gi)].map(x=>({href:attr(x[0],'href'),rel:attr(x[0],'rel').toLowerCase(),type:attr(x[0],'type').toLowerCase()}));
 const link=links.find(x=>x.href&&(!x.rel||x.rel==='alternate')&&(!x.type||x.type==='text/html'||x.type==='application/xhtml+xml'));
 return link?.href||'';
}
export function feedLanguage(header:string,language:string){
 const from=attr(header,'xml:lang')||language;
 const m=from.trim().match(/^([a-z]{2,3})(?:[-_][a-z0-9]{2,8})*$/i);
 return m?m[1].toLowerCase():'';
}
export function explicitPublicationInstant(value:string):Date|null{
 // ISO 8601 with timezone, or RSS RFC822 date with explicit timezone. A
 // date-only or local wall time cannot be called a verified publication instant.
 if(!value||!/(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})|\d{1,2}:\d{2}(?::\d{2})?\s*(?:GMT|UTC|UT|[+-]\d{4}))$/i.test(value))return null;
 const ms=Date.parse(value);return Number.isFinite(ms)?new Date(ms):null;
}
