/** Candidate sources. Always inspect source-scan health before claiming coverage.
 * Review 2026-11-14 (production source scans + live feed check):
 * removed — stale for 90+ days: Mountain Astrologer, Llewellyn, Yoga Lily,
 *   Yoga Synergy, Biddy Tarot (last post Aug 2026, mostly course promos);
 *   empty: Lunar Astro; all items off-topic: Clickastro; duplicate of the main
 *   podcast feed: Astrology Podcast audio feed.
 * fixed — Hinduism Today moved to /rss.xml; AstroSage needs the trailing slash.
 * added — EarthSky (astronomy).
 * Follow-up the same day: Sky & Telescope answers our server with HTTP 403 and
 * Yoga Journal redirects bots off-site — both removed; NASA Science and
 * Universe Today added. */
import type {Topic} from './news-domain.ts';
import {SCD21_QUALIFIED} from './news-scd21-qualified.ts';
import {SCD34_TEXT_LEADS,scd34ExpansionEnabled} from './news-scd34-leads.ts';
import {NEWS4_EXPANSION_LEADS} from './news/supply-expansion.ts';
export type SourceKind='news'|'magazine'|'brand';
export type RssSource={key:string;name:string;url:string;hint:Topic;allowSnippet:boolean;kind:SourceKind;format?:'rss'|'news-sitemap';reserve?:boolean};
const data:[string,string,string,Topic,boolean][]=[
 ['astrology-podcast','The Astrology Podcast','https://theastrologypodcast.com/feed/','astrology',true],
 ['astrosage','AstroSage Magazine','https://horoscope.astrosage.com/feed/','jyotish',false],
 ['astroved','AstroVed','https://astroved.com/blogs/feed','jyotish',false],
 ['astrotalk','AstroTalk Blog','https://astrotalk.com/astrology-blog/feed/','jyotish',false],
 ['hinduism-today','Hinduism Today','https://www.hinduismtoday.com/rss.xml','vedic',false],
 ['hindu-press','Hindu Press International','https://www.hinduismtoday.com/hpi/feed/','vedic',false],
 ['tricycle','Tricycle','https://tricycle.org/feed/','meditation',false],
 ['lions-roar',"Lion's Roar",'https://www.lionsroar.com/feed/','meditation',false],
 ['mindful','Mindful','https://www.mindful.org/feed/','meditation',false],
 ['astrology-hub','Astrology Hub','https://astrologyhub.com/feed/','astrology',false],
 ['astrotwins','The AstroTwins','https://astrostyle.com/feed/','astrology',false],
 ['elephant-journal','Elephant Journal','https://www.elephantjournal.com/feed/','self-development',false],
 ['yoga-basics','Yoga Basics','https://www.yogabasics.com/feed/','yoga',false],
 // Sky news for the Astronomy hub (verified 2026-11-14: several stories a week).
 ['earthsky','EarthSky','https://earthsky.org/feed/','astronomy',false],
 // NASA Science (APOD, missions, planets; NASA media is generally public domain)
 // and Universe Today — both verified 2026-11-14: 10–20 stories a week with images.
 ['nasa-science','NASA Science','https://science.nasa.gov/feed/','astronomy',false],
 ['universe-today','Universe Today','https://www.universetoday.com/rss.xml','astronomy',false],
];
/** Editorial weight of a publisher on the GalaxiNews front page.
 * news: reporting on events; magazine: edited long-form; brand: blogs of
 * services that sell readings/consultations — kept in topic pages, but never
 * leading the front page, where they read as advertising. */
const KIND:Record<string,SourceKind>={
 'hindu-press':'news','hinduism-today':'magazine','tricycle':'magazine','lions-roar':'magazine',
 'mindful':'magazine','astrology-podcast':'magazine',
 'earthsky':'news','nasa-science':'news','universe-today':'news','tiny-buddha':'magazine','integral-yoga':'magazine','good-stars-jyotish':'magazine','positivity-blog':'magazine','mark-manson':'magazine','develop-good-habits':'magazine','farnam-street':'magazine','steve-pavlina':'magazine','mary-greer':'magazine','tarotically-speaking':'magazine','yes-vedanta':'magazine','param-vedanta':'magazine'
};
// Public publisher feed candidates for deficient categories. Metadata only
// pending explicit excerpt reuse permission; no full-text archive scraping.
const BALANCED_FEEDS:[string,string,string,Topic,boolean][]=[
 ['tiny-buddha','Tiny Buddha','https://tinybuddha.com/feed/','self-development',false],
 ['daily-tarot-girl','Daily Tarot Girl','https://daily-tarot-girl.com/feed/','tarot',false],
 ['integral-yoga','Integral Yoga Magazine','https://integralyogamagazine.org/feed/','yoga',false],
 ['good-stars-jyotish','Good Stars Jyotish','https://goodstarsjyotish.substack.com/feed','jyotish',false],
 ['vedic-wisdom','Vedic Wisdom','https://astrologyayurveda.com/blog/feed/','jyotish',false],
];
// SCD-A candidates: public RSS endpoints from publisher directories, not a
// claim of live Oracle availability or republication rights.
const SMART_FEEDS:[string,string,string,Topic,boolean][]=[
 ['positivity-blog','The Positivity Blog','https://www.positivityblog.com/feed/','self-development',false],
 ['mark-manson','Mark Manson','https://markmanson.net/feed','self-development',false],
 ['steve-pavlina','Steve Pavlina','https://stevepavlina.com/feed/','self-development',false],
 ['develop-good-habits','Develop Good Habits','https://www.developgoodhabits.com/feed/','self-development',false],
 ['farnam-street','Farnam Street','https://fs.blog/feed/','self-development',false],
 ['tarot-lady','The Tarot Lady','https://www.thetarotlady.com/blog/feed/','tarot',false],
 ['tarotically-speaking','Tarot-ically Speaking','https://taroticallyspeaking.com/feed/','tarot',false],
 ['mary-greer','Mary K. Greer','https://marykgreer.com/feed/','tarot',false],
 ['renaissance-yoga','Renaissance Yoga','https://renyoga.com/feed/','yoga',false],
 ['yoga-calm','Yoga Calm','https://www.yogacalm.org/feed/','yoga',false],
 ['anahita-rao','Anahita Rao','https://www.anahitarao.com/feed/','jyotish',false],
 ['shubham-alock','Shubham Alock','https://shubhamalock.com/feed/','jyotish',false],
 ['yes-vedanta','Yes Vedanta','https://www.yesvedanta.com/feed/','vedic',false],
 ['param-vedanta','Param Vedanta','https://www.paramvedanta.org/blog-feed.xml','vedic',false],
];
// SCD2: publicly verified XML feeds (2026-12-02). Separate operator gate:
 // Oracle must prove HTTP/XML compatibility before these sources are enabled.
export const SCD2_CANDIDATE_FEEDS:readonly RssSource[]=[
 {key:'saptarishis',name:'Saptarishis Astrology',url:'https://saptarishisshop.com/feed/',hint:'jyotish',allowSnippet:false,kind:'brand'},
 {key:'anthony-louis',name:'Anthony Louis',url:'https://tonylouis.wordpress.com/feed/',hint:'astrology',allowSnippet:false,kind:'magazine'},
 {key:'astrology-king',name:'Astrology King',url:'https://astrologyking.com/feed/',hint:'astrology',allowSnippet:false,kind:'brand'},
 {key:'biddy-tarot',name:'Biddy Tarot',url:'https://biddytarot.com/feed/',hint:'tarot',allowSnippet:false,kind:'brand'},
 {key:'benebell-wen',name:'Benebell Wen',url:'https://benebellwen.com/blog/feed/',hint:'tarot',allowSnippet:false,kind:'brand'},
 {key:'mindworks',name:'Mindworks',url:'https://mindworks.org/feed/',hint:'meditation',allowSnippet:false,kind:'magazine'},
 {key:'yoga-journal-recheck',name:'Yoga Journal',url:'https://www.yogajournal.com/feed/',hint:'yoga',allowSnippet:false,kind:'magazine'},
 {key:'tea-house',name:'Tea House Buddhistdoor',url:'https://teahouse.buddhistdoor.net/feed/',hint:'meditation',allowSnippet:false,kind:'magazine'},
 {key:'psyche',name:'Psyche',url:'https://psyche.co/feed.atom',hint:'self-development',allowSnippet:false,kind:'magazine'},
 {key:'positive-provocations',name:'Positive Provocations',url:'https://positiveprovocations.com/feed/',hint:'self-development',allowSnippet:false,kind:'magazine'},
 {key:'vedicfeed',name:'VedicFeed',url:'https://vedicfeed.com/feed/',hint:'vedic',allowSnippet:false,kind:'magazine'}
];
// Publisher-specific terms reviewed 2026-12-04. Explicit operator approval
// alone does not lift these holds; written permission and code review required.
const SCD21_RIGHTS_HOLD=new Set(['scd21-askastrology-com','scd21-dailygalaxy-com','scd21-fitsri-com']);
export const isScd21RightsHeld=(key:string)=>SCD21_RIGHTS_HOLD.has(key);
// Publisher-documented endpoint; raw feed and Oracle qualification still required.
export const SCD23_CANDIDATE_FEEDS:readonly RssSource[]=[
 {key:'scd23-nasa-photojournal',name:'NASA Photojournal',url:'https://science.nasa.gov/feed/photojournal/latest-content/',hint:'astronomy',allowSnippet:false,kind:'news'},
 // NASA official basic feed; 2026-12-08 dated Carina Nebula item verified externally. Metadata/link only; APOD images may have third-party copyright.
 {key:'scd24-nasa-apod',name:'NASA APOD',url:'https://science.nasa.gov/feed/apod-basic/',hint:'astronomy',allowSnippet:false,kind:'news'}
];
// Publisher-declared independent endpoint, verified 2026-12-11.
 // Existing Universe Today publisher; no new body/image copying. Its CC BY
 // policy is documented in docs/operations/scd30-continuous-content.md.
export const SCD30_SITE_FEEDS:readonly RssSource[]=[
 {key:'scd30-universe-today-sitemap',name:'Universe Today',url:'https://www.universetoday.com/news-sitemap.xml',hint:'astronomy',allowSnippet:false,kind:'news',format:'news-sitemap'},
 {key:'scd30-pib',name:'Press Information Bureau India',url:'https://pib.gov.in/RssMain.aspx',hint:'yoga',allowSnippet:false,kind:'news'}
];
/** Productive link-only candidates observed in NEWS4 qualification, not a blanket approval. */
export const NEWS4_TEXT_CANDIDATES=NEWS4_EXPANSION_LEADS.filter(s=>['news4-exp-brett-larkin','news4-exp-carrie-mallon','news4-exp-embrace-mindfulness','news4-exp-forever-conscious','news4-exp-jason-yoga','news4-exp-kino-yoga','news4-exp-oxford-mindfulness','news4-exp-ttd-press','news4-exp-yoga-de'].includes(s.key));
const scd21Keys=new Set([...NEWS4_TEXT_CANDIDATES,...SCD21_QUALIFIED,...SCD23_CANDIDATE_FEEDS,...SCD30_SITE_FEEDS,...SCD34_TEXT_LEADS].map(x=>x.key));
export const isScd21Feed=(key:string)=>scd21Keys.has(key);
const scd2Keys=new Set(SCD2_CANDIDATE_FEEDS.map(x=>x.key));
const smartKeys=new Set(SMART_FEEDS.map(x=>x[0]));
export const smartDiscoveryEnabled=(env=process.env)=>env.NEWS_SMART_DISCOVERY_ENABLED==='1';
const expansionKeys=new Set([...BALANCED_FEEDS,...SMART_FEEDS].map(x=>x[0]));
// Probe only explicitly listed WordPress-style public RSS endpoints; pagination
// may be unsupported. No arbitrary URLs or content scraping.
const ARCHIVE_KEYS=new Set(['tiny-buddha','daily-tarot-girl','integral-yoga','positivity-blog',
 'steve-pavlina','develop-good-habits','farnam-street','tarot-lady','tarotically-speaking','mary-greer',
 'renaissance-yoga','yoga-calm','anahita-rao','shubham-alock','yes-vedanta','yoga-basics',
 'biddy-tarot','saptarishis','astrosage','astrotalk','hindu-press','tricycle','lions-roar','mindful']);
export function archiveFeedUrl(source:RssSource,page:number):string|null{
 if(!ARCHIVE_KEYS.has(source.key)||!Number.isInteger(page)||page<2||page>13||
  !RSS_SOURCES.some(s=>s.key===source.key&&s.url===source.url))return null;
 const url=new URL(source.url);url.searchParams.set('paged',String(page));return url.toString();
}
export function isBalancedFeed(key:string){return expansionKeys.has(key);}
export function headlineOnlyNewsSource(url:string,source=''){
 const host=hostOf(url);
 return [...BALANCED_FEEDS,...SMART_FEEDS].some(s=>s[1]===source||host===hostOf(s[2]))||SCD2_CANDIDATE_FEEDS.some(s=>s.name===source||host===hostOf(s.url))||[...SCD21_QUALIFIED,...SCD23_CANDIDATE_FEEDS,...SCD30_SITE_FEEDS,...SCD34_TEXT_LEADS,...NEWS4_TEXT_CANDIDATES].some(s=>s.name===source||host===hostOf(s.url));
}
export const RSS_SOURCES:readonly RssSource[]=[...[...data,...BALANCED_FEEDS,...SMART_FEEDS].map(([key,name,url,hint,allowSnippet])=>({key,name,url,hint,allowSnippet,kind:KIND[key]||'brand' as SourceKind})),...SCD2_CANDIDATE_FEEDS];
const hostOf=(raw:string)=>{try{return new URL(raw).hostname.replace(/^www\./,'').toLowerCase();}catch{return '';}};
/** Explicit editorial preference, not a traffic/popularity or licensing claim. Unknown and independent hosts stay reserve. */
const NEWS4_PRIMARY_KEYS=new Set(['astrology-podcast','astrosage','astrotwins','hinduism-today','hindu-press','tricycle','lions-roar','mindful','yoga-basics','earthsky','nasa-science','universe-today','integral-yoga','farnam-street','biddy-tarot','saptarishis','news4-exp-oxford-mindfulness','news4-exp-ttd-press','scd23-nasa-photojournal','scd24-nasa-apod','scd30-universe-today-sitemap','scd30-pib']);
export function editorialSourceTier(article:{url:string;source:string}):'primary'|'reserve'{
 if(/^Galaxiora\b/.test(article.source))return 'primary';
 const host=hostOf(article.url);
 const known=[...RSS_SOURCES,...SCD23_CANDIDATE_FEEDS,...SCD30_SITE_FEEDS,...NEWS4_TEXT_CANDIDATES];
 return known.some(s=>NEWS4_PRIMARY_KEYS.has(s.key)&&host&&host===hostOf(s.url))?'primary':'reserve';
}
/** Kind for a stored article. Own Galaxiora items are 'own'; GDELT-indexed
 * outlets (mainstream press) count as 'news'; curated RSS uses KIND. */
export function sourceKindFor(article:{url:string;source:string}):SourceKind|'own'{
 if(/^Galaxiora\b/.test(article.source))return 'own';
 const host=hostOf(article.url);
 // Several feeds share a host (hinduismtoday.com hosts HPI and the magazine).
 const known=[...RSS_SOURCES,...SCD21_QUALIFIED,...SCD23_CANDIDATE_FEEDS,...SCD30_SITE_FEEDS,...SCD34_TEXT_LEADS,...NEWS4_TEXT_CANDIDATES];
 const byName=known.find(s=>s.name===article.source);
 if(byName)return byName.kind;
 const byHost=known.find(s=>hostOf(s.url)===host);
 return byHost?byHost.kind:'news';
}
/** GDELT allows about one request per 5 s and answers cloud IPs with 429 when
 * pressed; 13 separate queries tripped the breaker every cycle. Four broader
 * queries cover the same topics (classification still decides the topic). */
export const GDELT_QUERIES=[
 ['vedic-jyotish','"Vedic astrology" OR Jyotish OR nakshatra OR "Bhagavad Gita" OR "vedic tradition"','jyotish'],
 ['astrology','astrology OR horoscope OR zodiac OR "natal chart"','astrology'],
 ['tarot','"tarot cards" OR "tarot reading" OR "tarot deck" OR "major arcana"','tarot'],
 ['yoga-meditation','"yoga practice" OR "yoga philosophy" OR "meditation practice" OR "mindfulness meditation"','yoga']
] as const;

/** Optional operator quarantine, not a silent removal of unreliable publishers.
 * Example: NEWS_SOURCE_DISABLED_KEYS=elephant-journal,astroved
 * GDELT group keys use the full 'gdelt-' prefix. */
export function disabledNewsSourceKeys(env=process.env):Set<string>{
 return new Set((env.NEWS_SOURCE_DISABLED_KEYS||'').split(',').map(x=>x.trim()).filter(Boolean));
}
const SMART_GDELT_QUERIES=[['self-development','"personal growth" OR "self compassion" OR "healthy boundaries" OR "self awareness"','self-development'],['astronomy','"night sky" OR "meteor shower" OR "lunar eclipse" OR "solar eclipse"','astronomy']] as const;
export function selectedNewsSources(env=process.env){
 const disabled=disabledNewsSourceKeys(env);
 const scd2Approved=new Set((env.NEWS_SCD2_APPROVED_SOURCE_KEYS||'').split(',').map(x=>x.trim()).filter(Boolean));
 const scd21Approved=new Set((env.NEWS_SCD21_APPROVED_SOURCE_KEYS||'').split(',').map(x=>x.trim()).filter(Boolean));

 const scd23Approved=new Set((env.NEWS_SCD23_APPROVED_SOURCE_KEYS||'').split(',').map(x=>x.trim()).filter(Boolean));
 const newCandidates=smartDiscoveryEnabled(env)&&env.NEWS_SCD21_ADAPTIVE_ENABLED==='1'?SCD23_CANDIDATE_FEEDS.filter(s=>scd23Approved.has(s.key)):[];
 const qualified=smartDiscoveryEnabled(env)&&env.NEWS_SCD21_ADAPTIVE_ENABLED==='1'?SCD21_QUALIFIED.filter(s=>scd21Approved.has(s.key)&&!isScd21RightsHeld(s.key)):[];
 const scd30Approved=new Set((env.NEWS_SCD30_SITE_KEYS||'').split(',').map(x=>x.trim()));
 const siteFeeds=env.NEWS_SCD30_ENABLED==='1'&&smartDiscoveryEnabled(env)&&env.NEWS_SCD21_ADAPTIVE_ENABLED==='1'?SCD30_SITE_FEEDS.filter(s=>scd30Approved.has(s.key)):[];
 const news4Keys=new Set((env.NEWS4_APPROVED_TEXT_KEYS||'').split(',').map(s=>s.trim()).filter(Boolean));
 const news4=env.NEWS_SCD30_ENABLED==='1'&&smartDiscoveryEnabled(env)&&env.NEWS_SCD21_ADAPTIVE_ENABLED==='1'?NEWS4_TEXT_CANDIDATES.filter(s=>news4Keys.has(s.key)&&!disabled.has(s.key)):[];
 const primary=[...RSS_SOURCES,...qualified,...newCandidates,...siteFeeds,...news4].filter(s=>!disabled.has(s.key)&&(scd2Keys.has(s.key)?smartDiscoveryEnabled(env)&&scd2Approved.has(s.key):smartKeys.has(s.key)?smartDiscoveryEnabled(env):!isBalancedFeed(s.key)||env.NEWS_BALANCED_SOURCES_ENABLED==='1'));
 // Warm reserve is never a registry-wide fallback. Every key must be explicitly
 // rights/identity/yield-approved; denied and unknown keys stay disabled.
 const reserveKeys=new Set((env.NEWS_SCD34_RESERVE_TEXT_KEYS||'').split(',').map(s=>s.trim()).filter(Boolean));
 const reserve:RssSource[]=[];
 if(env.NEWS_SCD30_ENABLED==='1'&&scd34ExpansionEnabled(env)&&smartDiscoveryEnabled(env)&&env.NEWS_SCD21_ADAPTIVE_ENABLED==='1'&&reserveKeys.size<=24){
  const hosts=new Set(primary.map(s=>hostOf(s.url)));
  for(const s of [...SCD21_QUALIFIED,...SCD34_TEXT_LEADS]){
   if(!reserveKeys.has(s.key)||disabled.has(s.key)||isScd21RightsHeld(s.key)||hosts.has(hostOf(s.url)))continue;
   hosts.add(hostOf(s.url));reserve.push({...s,allowSnippet:false,reserve:true});
  }
 }
 return {rss:[...primary,...reserve],
  gdelt:(smartDiscoveryEnabled(env)?[...GDELT_QUERIES,...SMART_GDELT_QUERIES]:GDELT_QUERIES).filter(([key])=>!disabled.has('gdelt-'+key)),
  disabled:[...disabled].sort()};
}
