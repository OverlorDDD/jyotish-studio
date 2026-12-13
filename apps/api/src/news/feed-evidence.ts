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
 // Explicit Hindi terms, not language or publisher as a topic proxy.
 if(/टैरो|टैरो कार्ड/u.test(title))out.push('tarot');
 if(/ज्योतिष|ज्योतिषीय|पंचांग|पञ्चाङ्ग|पंचाग|नक्षत्र|कुंडली|कुण्डली|मुहूर्त|राशिफल|ग्रह गोचर/u.test(title))out.push('jyotish');
 if(/योगासन|प्राणायाम|सूर्य नमस्कार|योग अभ्यास/u.test(title))out.push('yoga');
 if(/ध्यान साधना|ध्यान अभ्यास|ध्यान की तकनीक|विपश्यना|माइंडफुलनेस/u.test(title))out.push('meditation');
 if(/वेदांत|वेदान्त|उपनिषद|भगवद्?\s*गीता|हिंदू मंदिर|हिन्दू मंदिर|सनातन धर्म/u.test(title))out.push('vedic');
 if(/आत्म विकास|आत्म-विकास|व्यक्तित्व विकास|आत्म सुधार/u.test(title))out.push('self-development');
 if(/खगोल विज्ञान|खगोलशास्त्र|दूरबीन|उल्का वर्षा|चंद्र ग्रहण|सूर्य ग्रहण/u.test(title))out.push('astronomy');
 if(/\b(?:vahanam|vahana|rathotsavam|abhishekam|abhisheka|sankeertana|sankirtana|brahmotsavam[s]?)\b/i.test(title)&&/\b(?:goddess|deity|divine|devotees?|temple|procession|padmavathi|swamy|govinda|tiruchanoor|tirumala|chariot)\b/i.test(title))out.push('vedic');
 if((FESTIVAL.test(title)&&CULTURAL.test(title))||/\bhindu\s+(?:temple|festival|community|pilgrim|ritual)/i.test(title)||/\b(?:vedic chanting|religious discourses?|harikatha|adhyayanotsavam[s]?|brahmotsavam[s]?|pavitrotsavam[s]?)\b/i.test(title)&&/\b(?:temple|tirumala|tirupati|tiruchanoor|devotees?|festival|chanting|spiritual|programmes?|commences?|ceremony)\b/i.test(title))out.push('vedic');
 if(PLANET.test(title)&&ASTRO_CONTEXT.test(title)&&ZODIAC.test(title))out.push('astrology');
 if(/\b(?:rashi|rashis)\b/i.test(title)&&/\b(?:horoscope|astrolog\w*|planetary|nakshatra|panchang|gochar)\b/i.test(title))out.push('jyotish');
 if(/\b(?:breathwork|breathing exercises?)\b/i.test(title)&&/\b(?:yoga|pranayama|asana)\b/i.test(title))out.push('yoga');
 if(/\b(?:mindful(?:ness)?|meditat\w*|vipassana|zazen)\b/i.test(title)&&/\b(?:retreat|practice|training|research|study|stress|attention)\b/i.test(title))out.push('meditation');
 return out;
}
export function chooseExplicitTopic(title:string,matches:readonly Topic[]):Topic|null{
 // Explicit Tarot and Panchanga terms disambiguate Hindi forecast headlines.
 if(matches.includes('tarot')&&/टैरो/u.test(title))return 'tarot';
 if(matches.includes('jyotish')&&/पंचांग|पञ्चाङ्ग|पंचाग|ज्योतिष|नक्षत्र|कुंडली|कुण्डली|मुहूर्त|राशिफल/u.test(title))return 'jyotish';
 // Do not send temple/festival news to Jyotish just because it names a tithi.
 if(matches.includes('vedic')&&((FESTIVAL.test(title)&&CULTURAL.test(title))||/\b(?:vedic chanting|harikatha|adhyayanotsavam[s]?|brahmotsavam[s]?|pavitrotsavam[s]?)\b/i.test(title))&&!JYOTISH.test(title))return 'vedic';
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
 if(!value||!/(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})|\d{1,2}:\d{2}(?::\d{2})?\s*(?:GMT|UTC|UT|EST|EDT|CST|CDT|MST|MDT|PST|PDT|[+-]\d{4}))$/i.test(value))return null;
 const ms=Date.parse(value);return Number.isFinite(ms)?new Date(ms):null;
}

/** Normalize only explicit calendar syntax for freshness guards, not display
 * text or interpretation. No inferred year or publication time. */
export function calendarEvidence(title:string):string{
 return title.replace(/[\u0966-\u096f]/gu,d=>String(d.charCodeAt(0)-0x0966))
  .replace(/जनवरी|फरवरी|फ़रवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|सितम्बर|अक्टूबर|अक्तूबर|नवंबर|नवम्बर|दिसंबर|दिसम्बर/gu,m=>({
   'जनवरी':'January','फरवरी':'February','फ़रवरी':'February','मार्च':'March','अप्रैल':'April','मई':'May','जून':'June','जुलाई':'July','अगस्त':'August','सितंबर':'September','सितम्बर':'September','अक्टूबर':'October','अक्तूबर':'October','नवंबर':'November','नवम्बर':'November','दिसंबर':'December','दिसम्बर':'December'
  } as Record<string,string>)[m])
  .replace(/(\d{1,2})\s*से\s*(\d{1,2})/gu,'$1-$2')
  .replace(/साप्ताहिक/gu,' weekly ').replace(/मासिक/gu,' monthly ')
  .replace(/दैनिक/gu,' daily ').replace(/राशिफल/gu,' horoscope ')
  .replace(/आज का|आज की|आज के/gu,' today ').replace(/कल का|कल की|कल के/gu,' tomorrow ');
}
