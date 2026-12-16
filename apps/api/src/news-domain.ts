/** GalaxiNews World: source metadata only; no copied full article texts or AI-invented facts. */
import {astronomyTitleEvidence} from './news/topic-evidence.ts';
import {additionalTopicEvidence,chooseExplicitTopic,feedLanguage,atomArticleLink,explicitPublicationInstant,calendarEvidence} from './news/feed-evidence.ts';
export const TOPICS=['jyotish','astrology','tarot','yoga','meditation','vedic','self-development','astronomy'] as const;
export type Topic=typeof TOPICS[number];
export const EXTRA_INTEREST_TAGS=['natal-charts','nakshatras','mantras','pranayama'] as const;
export const INTEREST_TAGS=[...TOPICS,...EXTRA_INTEREST_TAGS] as const;
export type InterestTag=typeof INTEREST_TAGS[number];
const interestTerms:Record<typeof EXTRA_INTEREST_TAGS[number],RegExp>={
 'natal-charts':/natal chart|birth chart|horoscope chart|натальн.{0,10}карт|карта народження/i,
 nakshatras:/nakshatra|nakshatras|накшатр/i,
 mantras:/mantras?|мантр/i,
 pranayama:/pranayama|breathwork|дихальн.{0,15}практик|пранаям/i
};
export const EXTRA_INTEREST_LABELS:Record<typeof EXTRA_INTEREST_TAGS[number],{uk:string;en:string}>={
 'natal-charts':{uk:'Натальні карти',en:'Natal charts'},
 nakshatras:{uk:'Накшатри',en:'Nakshatras'},
 mantras:{uk:'Мантри',en:'Mantras'},
 pranayama:{uk:'Пранаяма',en:'Pranayama'}
};
export type Candidate={url:string;title:string;publishedAt:Date;source:string;language:string;
 categories?:string[];description?:string;imageUrl?:string;imageLicense?:string;imageCredit?:string;imageFeedPreview?:boolean;publishedAccuracy?:'published'|'observed';hint?:Topic;allowSnippet?:boolean;allowEvergreenArchive?:boolean;smartDiscovery?:boolean;archiveOnly?:boolean;curatedSource?:boolean};
const terms:Record<Topic,RegExp>={
 jyotish:/jyotish|vedic astrolog|nakshatra|vimshottari|navamsha|dasha|сидерич|джйотіш|накшатр/i,
 astrology:/astrolog|horoscope|zodiac|birth chart|natal chart|retrograde|гороскоп|астролог|зодіак|натальн/i,
 tarot:/tarot|rider.waite|arcana|таро|аркан/i,
 yoga:/\byoga\b|yogic|asana|pranayama|йог|асан|пранаям/i,
 meditation:/meditat|mindfulness|mantra|медитац|мантр/i,
 vedic:/vedic|vedanta|bhagavad.gita|upanishad|hindu tradition|hinduism|ведичн|ведант|упанішад|індуїзм/i,
 'self-development':/self.development|personal growth|self.discovery|духовн.{0,10}практик|саморозвит|особистісн.{0,10}розвит/i,
 astronomy:/astronom|telescope|solar eclipse|lunar eclipse|meteor shower|night sky|full moon|new moon|supermoon|moon phase|sunspot|solar flare|aurora|comet|asteroid|meteor|planets? (?:visible|tonight)|equinox|solstice|galax|nebula|star cluster|constellation|телескоп|затемнен|метеорн|повня|молодик|комет|астероїд|полярн.{0,6}сяйв/i
};
export const TOPIC_LABELS:Record<Topic,{uk:string;en:string}>={
 jyotish:{uk:'Джйотіш',en:'Jyotish'},astrology:{uk:'Астрологія',en:'Astrology'},
 tarot:{uk:'Таро',en:'Tarot'},yoga:{uk:'Йога',en:'Yoga'},
 meditation:{uk:'Медитація',en:'Meditation'},vedic:{uk:'Ведична традиція',en:'Vedic traditions'},
 'self-development':{uk:'Саморозвиток',en:'Self-development'},astronomy:{uk:'Астрономія',en:'Astronomy'}
};
export function canonicalUrl(input:string):string|null{
 try{
  const u=new URL(input.trim());
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hostname.length>200||
   u.hostname==='localhost'||u.hostname.endsWith('.local')||u.hostname.endsWith('.localhost')||
   /^(?:\d{1,3}\.){3}\d{1,3}$/.test(u.hostname)||u.hostname.includes(':'))return null;
  for(const k of [...u.searchParams.keys()])if(/^utm_|^(fbclid|gclid|ref_src|mc_cid|mc_eid)$/i.test(k))u.searchParams.delete(k);
  u.hash='';return u.toString();
 }catch{return null;}
}
/** Keep only displayable text; no copied HTML, scripts, or full article bodies. */
export function cleanDescription(input:string):string{
 return input.slice(0,18000).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1')
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ')
  .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ')
  .replace(/<[^>]*>/g,' ')
  .replace(/&(?:nbsp|amp|lt|gt|quot|apos|#39);/gi,(m)=>{
   const e:{[k:string]:string}={'&nbsp;':' ','&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&#39;':"'"};
   return e[m.toLowerCase()]||m;
  }).replace(/&#(\d+);/g,(_,v)=>{const n=Number(v);return n>31&&n<1114112?String.fromCodePoint(n):'';})
  .replace(/\s+/g,' ').trim();
}
/** Strip RSS syndication footer without fabricating or rewriting source facts. */
export function cleanPublisherExcerpt(input:string):string{
 const text=cleanDescription(input);
 const footer=text.search(/(?:^|\s)The post\s+.{1,300}?\s+(?:first appeared|appeared first)\s+on\b/iu);
 return (footer<0?text:text.slice(0,footer)).trim();
}
/** The Galaxiora editorial newsdesk does not aggregate polemics or hostile debunking.
 * Flag clear critique headlines; ambiguous opinion pieces need human review.
 * Do not automatically exclude neutral reporting just because it mentions skepticism. */
export function editorialDecision(title:string,description=''): 'REJECT'|'REVIEW'|'ACCEPT' {
 const headline=cleanDescription(title).toLowerCase();
 const teaser=cleanDescription(description).toLowerCase().slice(0,500);
 const content=headline+' '+teaser;
 if(/(?:astrology|horoscope|tarot|vedic astrology|horoscopes).{0,50}(?:is fake|is a fraud|is a scam|pseudoscience|debunked|bunk|quackery|nonsense|doesn.t work)|(?:debunk(?:ing|ed)?|expos(?:e|ing)|why not to believe).{0,45}(?:astrology|horoscopes|tarot)|(?:астрологія|таро|гороскопи).{0,50}(?:псевдонаук|шахрайств|обман|вигадк)|(?:викриття|розвінчан).{0,40}(?:астролог|таро|гороскоп)/i.test(content))return 'REJECT';
 if(/(?:is astrology|astrology and science|skepti(?:c|k)|critici[sz]m|critical look|the problem with horoscopes|чи працює астрологія|критика астрології)/i.test(headline))return 'REVIEW';
 return 'ACCEPT';
}
export function publisherDomain(raw:string):string|null {
 const u=canonicalUrl(raw);if(!u)return null;
 const host=new URL(u).hostname.toLowerCase();
 return host.startsWith('www.')?host.slice(4):host;
}
/** Older curated tutorials can remain relevant; never extend a daily forecast,
 * dated event, offer or announcement. Keep the true publication timestamp. */
export function eligibleEvergreenArchive(c:Candidate,now=Date.now()):boolean{
 if(!c.allowEvergreenArchive||!c.hint||!['jyotish','tarot','yoga','meditation','vedic','self-development'].includes(c.hint))return false;
 const age=(now-c.publishedAt.getTime())/86400000;
 const text=cleanDescription(c.title);
 if(!Number.isFinite(age)||age<0||age>365)return false;
 if(/\b(?:today|tomorrow|yesterday|this week|next week|weekly|monthly|daily|forecast|horoscope|rashifal|webinar|workshop|retreat|training|sale|offer|registration|announce|20\d{2})\b|сьогодні|завтра|гороскоп|прогноз/iu.test(text))return false;
 return /\b(?:how to|guide|meaning|symbolism|practice|technique|principles|understand|learn|learning|habits?|boundaries|self.compassion|self.discovery|let(?:ting)? go|personal growth|reflection|tarot spread|philosophy|interpretation|natal chart|nakshatra|pranayama|asana|mantra)\b/iu.test(text);
}
/** Deterministic topic evidence: title beats an incidental description term.
 * No source-name-only classification for global index hits. Curated source
 * hints break ties only when actual topical evidence is present. */
const smartTerms:Record<Topic,RegExp>={
 jyotish:/\b(?:jyoti(?:sh|s)[a]?|vedic astrolog\w*|sidereal zodiac|nak(?:sh|s)atras?|vimshottari|navam[sh]+a|navamsa|dashas?|grahas?|bhavas?|lagna|ayanamsh?a|kundal[il]i?|gochar[a]?|panchang[a]?|muhurat[a]?|muhurta[m]?|amavasya|purnima|sankranti|ekadashi|rahu|ketu|ashtakavarga|divisional charts?)\b|джйотіш|накшатр/i,
 astrology:/\b(?:astrolog\w*|horoscopes?|zodiac|birth charts?|natal charts?|retrograde|rising sign|planetary transits?)\b|астролог|гороскоп|натальн/i,
 tarot:/\b(?:tarot|rider.waite|major arcana|minor arcana|court cards?|tarot spreads?|(?:ace|two|three|four|five|six|seven|eight|nine|ten|page|knight|queen|king) of (?:cups|swords|wands|pentacles))\b|таро|аркан/i,
 yoga:/\b(?:yoga|yogic|asanas?|pranayama|hatha|ashtanga|vinyasa|yoga nidra|sun salutation)\b|йог|пранаям/i,
 meditation:/\b(?:meditat\w*|mindfulness|mindful breathing|mantras?|zazen|vipassana|loving.kindness|mindful awareness)\b|медитац|мантр/i,
 vedic:/\b(?:vedic|vedanta|upanishads?|bhagavad.gita|hinduism|hindu tradition|sanatana dharma|sanskrit|advaita|atman|brahman|satsang|bhakti|ekadashi|sankranti|amavasya|purnima)\b|ведичн|ведант|упанішад|індуїзм/i,
 'self-development':/\b(?:self[ -](?:development|improvement|awareness|compassion|esteem|worth|discovery|acceptance|respect|care|love)|personal growth|habits?|healthy boundaries|boundaries|people.pleasing|perfectionism|procrastination|overthinking|confidence|resilience|letting go|emotional (?:regulation|intelligence|resilience)|gratitude|purpose in life|inner peace|life lessons|decision.making|mental models|meaningful life|forgiveness|how to say no|stop comparing|being yourself|personal values|make better decisions|emotional health|psychological maturity|reclaim your no|say yes to yourself|(?:unlock|process|understand|regulate|release) (?:deeply buried |buried |difficult |suppressed )?emotions)\b|саморозвит|самосвідом|особистісн.{0,10}розвит|особист.{0,10}кордон/i,
 astronomy:/\b(?:astronom\w*|telescope|eclipses?|meteor showers?|night sky|moon phases?|supermoon|sunspots?|solar flares?|aurora|comets?|asteroids?|meteors?|galaxies|galaxy|nebula|star clusters?|constellations?|exoplanets?|black holes?|space mission|solstice|equinox|mars rover|planetary science|space telescope|spacecraft|supernovae?|neutron stars?|cosmic rays|solar system|lunar surface|star formation|white dwarfs?|stellar evolution|planetary nebulae?|(?:nancy grace )?roman space telescope|nancy grace roman|low[ -]earth orbit|geomagnetic storms?|space weather|pulsars?|heliophysics|orbital debris|europa clipper)\b|астроном|телескоп|затемнен|метеорн/i
};
export function isAstrologicalYogaTitle(title:string):boolean{return /\b(?:ravi\s+pushya|guru\s+pushya|shukla|shukra|siddha|sarvartha\s+siddhi|amrita\s+siddhi|raj[a]?|gaja\s+kesari|dhan[a]?|vyatipata|vaidhriti)\s+yoga\b/i.test(title);}
// Fold Sanskrit transliteration marks only on Latin characters, retaining Ukrainian letters.
function foldLatin(value:string){return value.replace(/\p{Script=Latin}\p{M}*/gu,x=>x.normalize('NFD').replace(/\p{M}/gu,''));}
export function smartNewsTopic(c:Candidate):{primary:Topic;matched:Topic[]}|null{
 const title=foldLatin(cleanDescription(c.title)),desc=foldLatin(cleanDescription(c.description||'').slice(0,600));
 // Ads, course launches and commercial/medical promises are not educational
 // stories. No AI or broad source-only fallback.
 if(/\b(?:discount|coupon|buy now|sale ends|book (?:your|a) (?:(?:tarot|astrology|jyotish) )?(?:reading|consultation)|register now|enroll now|limited.time offer|cures? cancer|guaranteed cure)\b/i.test(title))return null;
 // Named astrological yogas are combinations, not exercise practices.
 const astroYoga=isAstrologicalYogaTitle(title);
 if(astroYoga)return {primary:'jyotish',matched:['jyotish','astrology']};
 const extra=additionalTopicEvidence(title);
 // Dedicated curated source context plus specific content, not source-name-only admission.
 if(c.curatedSource&&c.hint==='yoga'&&/\b(?:downward[ -]facing dog|child.s pose|warrior (?:i{1,3}|[123])|cat[ -]cow|tree pose|cobra pose|savasana|shavasana|restorative poses?|sun salutations?)\b/i.test(title))extra.push('yoga');
 if(c.curatedSource&&c.hint==='self-development'&&/\b(?:mobility|flexibility|stretching|gymnastics|bodyweight)\b/i.test(title)&&/\b(?:routine|exercises?|practice|training|beginners?|drills?|workout|progressions?)\b/i.test(title)&&!/\b(?:championship|competition|results|medal|Olympics|injur(?:y|ies))\b/i.test(title))extra.push('self-development');
 if(c.curatedSource&&c.hint==='meditation'&&/\b(?:guided relaxation|body scan|breath awareness|breathing practice|breathing exercise|silent sitting)\b/i.test(title))extra.push('meditation');
 const inTitle=TOPICS.filter(t=>smartTerms[t].test(title)||extra.includes(t)||(t==='astronomy'&&astronomyTitleEvidence({...c,title})));
 const inDesc=TOPICS.filter(t=>smartTerms[t].test(desc));
 const matched=[...new Set([...inTitle,...inDesc])];
 const priority:Topic[]=['jyotish','tarot','yoga','vedic','meditation','astrology','self-development','astronomy'];
 // Explicit discipline beats generic benefits: yoga for confidence stays yoga;
 // a title about personal boundaries is growth even if description says mindfulness.
 const titlePriority=priority.filter(t=>inTitle.includes(t));
 const primary=chooseExplicitTopic(title,inTitle)||(inTitle.includes('jyotish')?'jyotish':null)
  ||(c.curatedSource&&c.hint==='astronomy'&&inTitle.includes('astronomy')?'astronomy':null)
  ||(c.curatedSource&&c.hint&&c.hint!=='self-development'&&inTitle.includes(c.hint)?c.hint:null)
  ||titlePriority[0]
  ||(c.curatedSource&&c.hint&&inDesc.includes(c.hint)&&/\b(?:how|why|what|guide|learn|understand|practice|meaning|ways|lessons)\b/i.test(title)?c.hint:null);
 // Trusted publisher taxonomy disambiguates an already eligible astrology
 // headline; it never admits a new headline or overrides another discipline.
 // This fixes the legacy AstroSage path without expanding publishing rights.
 if(primary==='astrology'&&c.curatedSource&&c.hint==='jyotish'&&
   (c.categories??[]).some(label=>/^(?:vedic[\s_-]+astrology|jyotish|sidereal[\s_-]+astrology)$/iu.test(label.trim()))){
  return {primary:'jyotish',matched:[...new Set<Topic>(['jyotish',...matched])]};
 }
 // Index hits require explicit title evidence. A dedicated publisher with a
 // generic educational headline also needs topic evidence in its description.
 return primary?{primary,matched}:null;
}
export const SCD_EVERGREEN_TAG='scd:evergreen-v2';
export const SCD_TOPIC_EVIDENCE_TAG='scd:topic-evidence-v1';
export const SCD_MAX_ARCHIVE_DAYS=1826;
// Ordinary publisher reporting remains useful for a week; dated predictions
// still have their own shorter expiry. No original dates are rewritten.
const RECENT_REPORTING_MS=7*86400000;
const EDUCATIONAL_TITLE=/\b(?:how to|what (?:is|are|does)|guide to|meaning|symbolism|history of|principles?|understand\w*|techniques?|traditions?|philosophy|interpretation|how (?:does|do))\b|що таке|значення|традиці|як працює/iu;
const CURRENT_TITLE=/\b(?:today|tonight|tomorrow|yesterday|this (?:week|month|year)|next (?:week|month|year)|daily horoscope|weekly horoscope|monthly horoscope|weekly forecast|monthly forecast|rashifal|webinar|workshop|retreat|registration|announce\w*|breaking|just discovered|new discovery|20\d{2}|retrograde begins|retrograde ends|christmas|new year)\b|сьогодні|завтра|вчора|гороскоп на|прогноз на/iu;
const EVENT_TITLE=/\b(?:forecast|horoscopes?|(?:full|new|super|blood) moon|(?:solar|lunar) eclipse|(?:planetary|mercury|venus|mars|jupiter|saturn|rahu|ketu) transit|transit of|enters? (?:the sign|aries|taurus|gemini|cancer|leo|virgo|libra|scorpio|sagittarius|capricorn|aquarius|pisces)|(?:ravi|guru) pushya yoga|shukla yoga)\b|гороскоп|прогноз|повня|молодик|транзит/iu;
export function timeSensitiveTitle(title:string):boolean{
 const calendar=calendarEvidence(title);
 return CURRENT_TITLE.test(calendar)||(!EDUCATIONAL_TITLE.test(calendar)&&EVENT_TITLE.test(calendar));
}
export function kyivNewsDay(ms:number):string{
 return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Kyiv',year:'numeric',month:'2-digit',day:'2-digit'}).format(ms);
}
export function kyivNewsDayStart(now:Date):Date{
 // Binary search in absolute time handles both winter and summer offsets.
 const key=kyivNewsDay(now.getTime());let lo=now.getTime()-36*3600000,hi=now.getTime();
 while(hi-lo>1){const mid=Math.floor((lo+hi)/2);if(kyivNewsDay(mid)===key)hi=mid;else lo=mid;}
 return new Date(hi);
}
const MONTHS='january february march april may june july august september october november december'.split(' ');
/** Explicit weekly forecast range: infer the year only from its original publication,
 * never from the current clock. Keep the original source date and bound duration. */
export function forecastRangeEnd(title:string,publishedAt:Date):string|null{
 title=calendarEvidence(title).replace(/\b(\d{1,2})-(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\b/gi,'$3 $1-$2');
 if(!/\b(?:weekly|week|horoscopes?|forecast)\b/i.test(title)||!Number.isFinite(publishedAt.getTime()))return null;
 const m=title.match(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2})(?:st|nd|rd|th)?\s*[-–—]\s*(?:(january|february|march|april|may|june|july|august|september|october|november|december)\s+)?(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(20\d{2}))?\b/i);
 const reverse=title.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s*[-–—]\s*(\d{1,2})(?:st|nd|rd|th)?\s+(january|february|march|april|may|june|july|august|september|october|november|december)(?:,?\s+(20\d{2}))?\b/i);
 if(!m&&!reverse)return null;
 const first=MONTHS.indexOf((m?m[1]:reverse![2]).toLowerCase());
 const last=MONTHS.indexOf((m?(m[3]||m[1]):reverse![4]).toLowerCase());
 const d1=+(m?m[2]:reverse![1]),d2=+(m?m[4]:reverse![3]);
 const year=m?m[5]:reverse![5];
 const sourceYear=publishedAt.getUTCFullYear(),day=86400000;
 for(const y of year?[+year]:[sourceYear,sourceYear+1,sourceYear-1]){
  const start=new Date(Date.UTC(y-(last<first?1:0),first,d1)),end=new Date(Date.UTC(y,last,d2));
  if(start.getUTCMonth()!==first||start.getUTCDate()!==d1||end.getUTCMonth()!==last||end.getUTCDate()!==d2)continue;
  const duration=(end.getTime()-start.getTime())/day;
  if(duration<0||duration>8||Math.abs(start.getTime()-publishedAt.getTime())>14*day)continue;
  return end.toISOString().slice(0,10);
 }
 return null;
}
export function explicitEventDay(title:string):string|null{
 title=calendarEvidence(title);
 // Only explicit, valid event dates; avoid guessing a missing year.
 const m=title.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
 const named=title.match(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2})(?:st|nd|rd|th)?[,]?\s+(20\d{2})\b/i);
 const reverse=title.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(january|february|march|april|may|june|july|august|september|october|november|december)[,]?\s+(20\d{2})\b/i);
 const parts=m?[+m[1],+m[2],+m[3]]:named?[+named[3],MONTHS.indexOf(named[1].toLowerCase())+1,+named[2]]:reverse?[+reverse[3],MONTHS.indexOf(reverse[2].toLowerCase())+1,+reverse[1]]:null;
 if(!parts)return null;
 const [y,month,d]=parts,iso=[String(y),String(month).padStart(2,'0'),String(d).padStart(2,'0')].join('-');
 const parsed=new Date(iso+'T00:00:00Z');
 return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===iso?iso:null;
}
export function expiredDatedEvent(title:string,now=Date.now()):boolean{
 if(!timeSensitiveTitle(title))return false;
 const day=explicitEventDay(title);return day!==null&&day<kyivNewsDay(now);
}
/** A dated report of a completed astronomical release/discovery is not a
 * daily prediction. Narrow positive evidence; no future viewing advice,
 * live event, forecast, archive import or observed-date index hit qualifies. */
export function isCompletedSkyReport(c:Candidate):boolean{
 const title=cleanDescription(c.title);
 return c.curatedSource===true&&c.hint==='astronomy'&&c.publishedAccuracy==='published'&&
  smartTerms.astronomy.test(title)&&
  /\b(?:images?|data|observations?|findings?|results?)\b/i.test(title)&&
  /\b(?:released|published|revealed|unveiled|captured|discovered)\b/i.test(title)&&
  !/\b(?:forecast|horoscopes?|predictions?|watch|viewing|how to see|will|tomorrow|tonight|livestream|live stream|webinar|workshop)\b/i.test(title);
}
export function scdContentKind(c:Candidate,now=Date.now()):'time-sensitive'|'evergreen'|'unknown'{
 if(isCompletedSkyReport(c))return 'unknown';
 if(timeSensitiveTitle(cleanDescription(c.title)))return 'time-sensitive';
 return smartEvergreen(c,now)?'evergreen':'unknown';
}
export function scdEligibleDate(c:Candidate,now=Date.now()):boolean{
 const age=now-c.publishedAt.getTime();
 if(!Number.isFinite(age)||age<0)return false;
 const kind=scdContentKind(c,now);
 if(kind==='evergreen')return true;
 if(c.archiveOnly)return false;
 if(kind==='time-sensitive'){
  if(c.publishedAccuracy==='observed')return false;
  const rangeEnd=forecastRangeEnd(c.title,c.publishedAt);
  if(rangeEnd)return rangeEnd>=kyivNewsDay(now)&&age<=14*86400000;
  if(expiredDatedEvent(c.title,now))return false;
  const calendar=calendarEvidence(c.title);
  // Daily forecasts sometimes appear on the preceding evening. The explicit
  // target date, not the publication day, decides their expiry. No future
  // publication, inferred year, archive import or multi-day padding.
  if(/\b(?:daily|today|tomorrow|panchang[a]?|tarot card reading)\b|पंचांग|पञ्चाङ्ग|पंचाग|гороскоп на сьогодні|гороскоп на завтра/iu.test(calendar)){
   const target=explicitEventDay(calendar);
   if(target){
    const publishedDay=kyivNewsDay(+c.publishedAt),day=kyivNewsDay(now);
    const nextDay=new Date(Date.parse(publishedDay+'T00:00:00Z')+86400000).toISOString().slice(0,10);
    return age<=48*3600000&&target>=publishedDay&&target<=nextDay&&day<=target;
   }
  }
  if(/\b(?:today|tonight|tomorrow|daily horoscope)\b|сьогодні|завтра/iu.test(calendar)){
   return kyivNewsDay(now)===kyivNewsDay(c.publishedAt.getTime());
  }
  return age<=48*3600000;
 }
 return c.curatedSource&&c.publishedAccuracy==='published'?age<=RECENT_REPORTING_MS:age<=24*3600000;
}
export function smartEvergreen(c:Candidate,now=Date.now(),maxArchiveDays=SCD_MAX_ARCHIVE_DAYS):boolean{
 if(!c.curatedSource||c.publishedAccuracy==='observed'||!smartNewsTopic(c))return false;
 const age=(now-c.publishedAt.getTime())/86400000;
 if(!Number.isFinite(age)||age<0||age>maxArchiveDays)return false;
 const title=foldLatin(cleanDescription(c.title));
 if(timeSensitiveTitle(title)||isCompletedSkyReport(c))return false;
 const desc=cleanPublisherExcerpt(c.description||'').slice(0,600);
 // A trailing RSS footer or a copyright year is not an event deadline.
 // Still refuse descriptions with explicit timed forecasts, offers or events.
 if(/\b(?:today|tonight|tomorrow|yesterday|this (?:week|month|year)|next (?:week|month|year)|weekly forecast|daily horoscope|weekly horoscope|monthly horoscope|webinar|workshop|retreat|registration|sale ends|breaking|just discovered)\b/iu.test(desc))return false;
 if(/\b(?:today|tomorrow|yesterday|this week|next week|daily horoscope|weekly horoscope|monthly horoscope|forecast|rashifal|webinar|workshop|retreat|registration|announce\w*|sale|20\d{2})\b|гороскоп|прогноз|сьогодні|завтра/iu.test(title))return false;
 const scriptureCommentary=/\b(?:vedanta|upanishads?|bhagavad.gita)\b/i.test(title)&&/\b(?:commentary|chapter|verse|translation)\b/i.test(title);
 const evergreenEvidence=scriptureCommentary||EDUCATIONAL_TITLE.test(title)||/\b(?:how to|why|what is|guide|meaning|symbolism|practice|technique|principles?|understand\w*|learn\w*|habits?|boundaries|self[ -](?:compassion|worth|awareness|esteem|discovery|acceptance)|letting go|personal growth|reflection|tarot spread|philosophy|interpretation|natal chart|nakshatra|pranayama|asana|mantra|confidence|resilience|forgiveness|gratitude|life lessons|how to say no|stop comparing|being yourself|personal values|make better decisions|mental models|benefits?|beginners?|tips|lessons|exercises?|poses?|postures?|meditations?|routine|workout|mobility|flexibility|stretching|guided relaxation|body scan|card combinations?|court cards?|major arcana|minor arcana|tarot deck|tarot cards?|chakras?|breathing|consciousness|awareness|wisdom|scriptures?|teachings?|mythology|rituals?|symbolic|explained|exploring|introduction|a closer look)\b/iu.test(title);
 // Topic evidence alone does not make an old announcement timeless.
 return evergreenEvidence&&!/\b(?:died|death of|obituary|launch(?:ed|es)?|opening|conference|festival|summit|interview|podcast episode|episode \d+|celebrat\w*|first look|review of|release(?:d|s)?|won|award|event|tickets|course|webinar|retreat|workshop)\b/iu.test(title);
}
export function classifyWithReason(c:Candidate,now=Date.now()):{article:ReturnType<typeof classify>|null;reason:string}{
 if(c.smartDiscovery){
  const age=now-c.publishedAt.getTime();
  if(!Number.isFinite(age))return {article:null,reason:'date_invalid'};
  if(age<0)return {article:null,reason:'date_future'};
  if(c.publishedAccuracy==='observed'&&(c.archiveOnly||timeSensitiveTitle(c.title)||age>24*3600000))return {article:null,reason:'date_unverified'};
  if(c.archiveOnly&&!smartEvergreen(c,now))return {article:null,reason:timeSensitiveTitle(c.title)?'archive_time_sensitive':age>SCD_MAX_ARCHIVE_DAYS*86400000?'archive_age_limit':'archive_not_evergreen'};
  if(!scdEligibleDate(c,now))return {article:null,reason:timeSensitiveTitle(c.title)?'date_expired_event':age>SCD_MAX_ARCHIVE_DAYS*86400000?'archive_age_limit':'date_old_non_evergreen'};
 }
 const a=classify(c,now);
 if(a)return {article:a,reason:'accepted'};
 if(editorialDecision(c.title,c.description)==='REJECT')return {article:null,reason:'editorial_exclusion'};
 if(editorialDecision(c.title,c.description)==='REVIEW')return {article:null,reason:'editorial_review'};
 if(!canonicalUrl(c.url))return {article:null,reason:'invalid_url'};
 if(!Number.isFinite(c.publishedAt.getTime())||c.publishedAt.getTime()>now+86400000||
  (c.publishedAt.getTime()<now-1000*60*60*24*90&&!eligibleEvergreenArchive(c,now)&&!(c.smartDiscovery&&smartEvergreen(c,now))))return {article:null,reason:'date_out_of_range'};
 if(c.title.length<15||c.title.length>240)return {article:null,reason:'invalid_title'};
 if(/astrology is fake|astrology is a pseudoscience|debunk.{0,20}astrology|casino|coupon code/i.test(c.title))return {article:null,reason:'editorial_exclusion'};
 return {article:null,reason:'off_topic'};
}
/** Factual metadata paragraph in UA/EN; never claims to have read a full article.
 * When a publisher explicitly allows RSS previews, use a short, attributed snippet.
 * Otherwise explain only the observable headline/topic and mark it title-based.
 */
/** Article-level media metadata is not a blanket publishing licence.
 * Only explicit CC0/CC-BY metadata, or a publisher approved via env, can render. */
export function safeImageUrl(raw:string,license='',publisher='',feedPreview=false):string|null{
 const url=canonicalUrl(raw);
 if(!url||/\.(?:svg|gif|html|js)(?:\?|$)/i.test(url))return null;
 try{
  const host=new URL(url).hostname;
  const grant=(process.env.NEWS_IMAGE_ALLOWED_HOSTS||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);
  const allowedHost=grant.some(x=>x===host);
  const explicitLicense=/creativecommons\.org\/licenses\/by(?:-sa)?\/|creativecommons\.org\/publicdomain\/|(?:^|\s)(?:CC0|CC-BY(?:-SA)?)(?:\s|$)/i.test(license);
  // RSS thumbnails are metadata, not rights grants. Require explicit license or approved host.
  // Preserve old call signature but never treat preview=true as permission.
  void publisher;void feedPreview;
  if(!allowedHost&&!explicitLicense)return null;
  return url;
 }catch{return null;}
}
/** Publisher preview (RSS media / og:image) shown ONLY as a small, credited
 * thumbnail that links back to the source — never enlarged, cropped into a
 * hero, or presented as Galaxiora's own photo. Large images still require
 * safeImageUrl (explicit CC licence or an operator-approved host). */
export function publisherThumbUrl(raw:string|null|undefined):string|null{
 if(!raw)return null;
 const url=canonicalUrl(raw);
 if(!url||/\.(?:svg|gif|html|js|php)(?:\?|$)/i.test(url))return null;
 try{
  const u=new URL(url);
  // Tracking pixels, avatars and generic site logos are not story previews.
  if(/(?:^|\/)(?:pixel|spacer|blank|logo|favicon|avatar|gravatar)[\w-]*\.(?:png|jpe?g|webp)/i.test(u.pathname)||
    /(?:^|[-_/.])(?:logo|favicon|default[-_]?og|og[-_]?default|site[-_]?icon|site[-_]?logo|placeholder|cropped-dgh)(?:[-_./]|$)/i.test(u.pathname)||
   /(?:^|\.)(?:gravatar\.com|feedburner\.com|doubleclick\.net)$/i.test(u.hostname))return null;
  return url;
 }catch{return null;}
}
/** No boilerplate, guessed article detail or fake one-paragraph summaries. */
export function articlePreview(c:Candidate,topic:Topic){
 const desc=cleanPublisherExcerpt(c.description||'');
 if(c.allowSnippet&&desc.length>=45){
  const excerpt=desc.slice(0,285).replace(/\s+\S*$/,'').trim();
  return {summary:excerpt,summaryKind:'source_excerpt' as const};
 }
 return {summary:'',summaryKind:'needs_editorial' as const};
}
/** What an astronomy-feed story must be about to enter GalaxiNews. */
const SKY_SCIENCE=/\b(?:planet|moon|lunar|sun|solar|star|stellar|galax|nebula|comet|asteroid|meteor|eclipse|telescope|cosmic|universe|black hole|exoplanet|mars|jupiter|saturn|venus|mercury|uranus|neptune|pluto|apod|night sky|sky|aurora|supernova|orbit)/i;
export function classify(c:Candidate,now=Date.now()){
 const url=canonicalUrl(c.url),title=c.title.replace(/\s+/g,' ').trim();
 if(!url||title.length<15||title.length>240||!Number.isFinite(c.publishedAt.getTime())||
  editorialDecision(title,c.description)!=='ACCEPT'||/casino|coupon code/i.test(title))return null;
 const age=(now-c.publishedAt.getTime())/3600000;
 if(c.smartDiscovery&&!scdEligibleDate(c,now))return null;
 if(age < -24||(age>24*90&&!eligibleEvergreenArchive(c,now)&&!(c.smartDiscovery&&smartEvergreen(c,now)))||(c.smartDiscovery&&c.archiveOnly&&!smartEvergreen(c,now)))return null;
 const smart=c.smartDiscovery?smartNewsTopic(c):null;
 if(c.smartDiscovery&&!smart)return null;
 const matched=smart?.matched||TOPICS.filter(t=>terms[t].test(title+' '+cleanDescription(c.description||'').slice(0,600)));
 if(!matched.length&&!(c.hint&&cleanDescription(c.description||'').length>60))return null;
 const priority:Topic[]=['jyotish','tarot','yoga','vedic','meditation','astrology','self-development','astronomy'];
 // A curated astronomy feed may file its own sky stories under Astronomy (never
 // Astrology), but only real sky/space science — not conferences or budgets.
 const skyStory=c.hint==='astronomy'&&SKY_SCIENCE.test(title+' '+cleanDescription(c.description||'').slice(0,600));
 // A dedicated curated growth feed may mention mindfulness in an article
 // about boundaries or habits. Prefer its actual headline topic, not a stray
 // word in the description. No broad reclassification of existing publishers.
 const growthTitle=c.allowEvergreenArchive&&c.hint==='self-development'&&/\b(?:habits?|boundaries|self.compassion|self.worth|self.discovery|letting go|personal growth|overthinking|procrastination|confidence|resilience|people.pleasing|perfectionism)\b/i.test(title);
 const primary=smart?.primary||(growthTitle?'self-development':priority.find(t=>matched.includes(t)))||(c.hint&&c.hint!=='astronomy'?c.hint:skyStory?'astronomy':null);
 if(!primary)return null;
 // Astronomy is opt-in topic: no escalation to astrology, unless explicitly in text.
 const tagContent=title+' '+cleanDescription(c.description||'').slice(0,600);
 const detailTags=EXTRA_INTEREST_TAGS.filter(tag=>interestTerms[tag].test(tagContent));
 const tags:string[]=[primary,...matched.filter(x=>x!==primary),...detailTags].slice(0,8);
 // Educational subject and archive import are different: a fresh guide is news.
 if(c.smartDiscovery&&age>24&&smartEvergreen(c,now))tags.push(SCD_EVERGREEN_TAG);
 if(c.smartDiscovery&&c.curatedSource&&smart)tags.push(SCD_TOPIC_EVIDENCE_TAG);
 const quality=c.description?.length&&cleanDescription(c.description).length>=70?8:0;
 const topicWeight=primary==='astronomy'?12:primary==='self-development'?24:42;
 const score=Math.round((35*Math.max(0,1-Math.max(age,0)/(24*30))+topicWeight+quality)*100)/100;
 return {...c,url,title,topic:primary,tags,score,
  // Keep the publisher's preview: publicNewsItem shows it large only if licensed,
  // otherwise as a credited thumbnail.
  imageUrl:c.imageUrl?safeImageUrl(c.imageUrl,c.imageLicense,c.source,Boolean(c.imageFeedPreview))||publisherThumbUrl(c.imageUrl):null,
  imageCredit:cleanDescription(c.imageCredit||c.source).slice(0,160),
  ...articlePreview(c,primary)};
}
export function rank(score:number,date:Date,now=Date.now()){
 return score+Math.max(0,40-5*Math.log2(1+Math.max(0,(now-date.getTime())/3600000)));
}
/** Stable publisher diversity: first pass max 3 per domain, then remaining stories. */
export function diversify<T extends {source:string}>(rows:T[],maxPerSource=3):T[]{
 const counts=new Map<string,number>(),selected:T[]=[],overflow:T[]=[];
 for(const row of rows){
  const n=counts.get(row.source)||0;
  if(n>=maxPerSource)overflow.push(row);
  else{counts.set(row.source,n+1);selected.push(row);}
 }
 return [...selected,...overflow];
}
/** Strictly bounded RSS/Atom metadata reader; no DTD, entity expansion or full body storage. */
export function parseXml(xml:string,source:string,diagnostics?:Record<string,number>):Candidate[]{
 const reject=(reason:string)=>{if(diagnostics)diagnostics[reason]=(diagnostics[reason]||0)+1;return [];};
 if(xml.length>1500000)return reject('feed_body_too_large');
 if(/<!DOCTYPE|<!ENTITY/i.test(xml))return reject('feed_unsafe_xml');
 if(!/<(?:rss|feed|rdf:RDF)(?:\s|>)/i.test(xml)||!/<\/(?:rss|feed|rdf:RDF)\s*>/i.test(xml))return reject('feed_invalid_envelope');
 const field=(node:string,tag:string)=>node.match(new RegExp('<(?:[\\w-]+:)?'+tag+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[\\w-]+:)?'+tag+'>','i'))?.[1]||'';
 const itemRx=/<(item|entry)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
 const header=xml.slice(0,xml.search(itemRx)<0?xml.length:xml.search(itemRx));
 const language=feedLanguage(header,field(header,'language'));
 return [...xml.matchAll(itemRx)].slice(0,100).flatMap(([,kind,attrs,node])=>{
  const url=kind.toLowerCase()==='entry'?atomArticleLink(node):field(node,'link');
  const title=cleanDescription(field(node,'title'));
  const originalDate=field(node,'pubDate')||field(node,'published');
  const when=cleanDescription(originalDate||field(node,'updated')||field(node,'date'));
  const publishedAt=explicitPublicationInstant(when);
  if(!title)return reject('feed_missing_title');
  if(!url)return reject('feed_missing_url');
  if(!when)return reject('feed_missing_date');
  if(!publishedAt)return reject('feed_invalid_date');
  // Parse only metadata, not content:encoded or full HTML bodies.
  const description=cleanPublisherExcerpt(field(node,'description')||field(node,'summary')).slice(0,1100);
  const mediaTags=[...node.matchAll(/<(?:media:thumbnail|media:content|enclosure)\b[^>]*>/gi)];
  const attr=(tag:string,name:string)=>tag.match(new RegExp('\\b'+name+'=["\\x27]([^"\\x27]+)["\\x27]','i'))?.[1]||'';
  const found=mediaTags.find(t=>{
   const u=attr(t[0],'url'),kind=attr(t[0],'type');
   return u&&(/\.(?:jpe?g|png|webp)(?:\?|$)/i.test(u)||/^image\/(?:jpe?g|png|webp)$/i.test(kind));
  });
  const imageLicense=cleanDescription(field(node,'license')||field(node,'media:license'));
  // Some publishers place their lead photo only inside the RSS description or
  // content:encoded; inspect image metadata without copying the full article.
  const embeddedBody=node.match(/<content:encoded(?:\s[^>]*)?>([\s\S]*?)<\/content:encoded>/i)?.[1]||'';
  const imageInFeed=(field(node,'description')||embeddedBody).match(
   /<img\b[^>]*?\b(?:src|data-src)=["'](https:\/\/[^"']+\.(?:jpe?g|png|webp)(?:\?[^"']*)?)["']/i)?.[1]||'';
  const imageUrl=found?attr(found[0],'url'):imageInFeed;
  const imageCredit=cleanDescription(field(node,'media:credit')||source).slice(0,150);
  // RSS categories and Atom category terms are optional evidence, never automatic admission.
  const categories=[...new Set([
   ...[...node.matchAll(/<(?:[\w-]+:)?category\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?category\s*>/gi)].map(m=>cleanDescription(m[1]).slice(0,100)),
   ...[...node.matchAll(/<(?:[\w-]+:)?category\b[^>]*\/>/gi)].map(m=>cleanDescription(attr(m[0],'term')).slice(0,100))
  ].filter(Boolean))].slice(0,12);
  return [{url:cleanDescription(url),title,publishedAt,source,description,...(categories.length?{categories}:{}),
   imageUrl,imageLicense,imageCredit,imageFeedPreview:Boolean(imageUrl),language:feedLanguage(attrs,'')||language||'unknown',publishedAccuracy:originalDate?'published' as const:'observed' as const}];
 });
}
