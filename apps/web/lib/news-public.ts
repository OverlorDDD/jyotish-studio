/** GalaxiNews public boundary for server components: types, topic map,
 * locale-safe titles/teasers, story URLs and read-only API fetches.
 * No cookies are forwarded: every page here is the same for every visitor. */
export type NewsLocale='uk'|'en';
export type NewsTopic='jyotish'|'astrology'|'tarot'|'yoga'|'meditation'|'vedic'|'self-development'|'astronomy';
export type SkyEvent={kind:string;body?:string;atUtc:string;sign?:number;longitude?:number;fromSign?:number;toSign?:number;eclipseKind?:string;visibleHere?:boolean};
export type NewsItem={id:string;url:string;title:string;source:string;language:string;topic:NewsTopic;tags:string[];
 publishedAt:string;portalPublishedAt?:string|null;contentKind?:'time-sensitive'|'evergreen'|'unknown';publishedAccuracy?:'published'|'observed';summary?:string|null;summaryKind?:string;
 summaryUk?:string|null;summaryEn?:string|null;titleUk?:string|null;titleEn?:string|null;
 imageUrl?:string|null;thumbUrl?:string|null;imageKind?:'licensed'|'publisher'|null;imageCredit?:string|null;
 imageLicense?:string|null;imageLicenseUrl?:string|null;imagePageUrl?:string|null;
 editorialTier?:'primary'|'reserve';sourceKind?:'own'|'news'|'magazine'|'brand';event?:SkyEvent|null;rubric?:{kind:'week'|'month';key:string}|null};
export type NewsFeed={items:NewsItem[];total:number;articleCount?:number;lastScan?:{createdAt:string}|null;freshness?:{publisherDatedToday:number;publisherDated24h:number;activePublishers24h?:number;asOf?:string;archiveAddedToday?:number;latestExternalPublishedAt:string|null;scope:string}};

export const NEWS_TOPICS:readonly NewsTopic[]=['astrology','jyotish','astronomy','tarot','yoga','meditation','vedic','self-development'];
export const TOPIC_COPY:Record<NewsTopic,{uk:string;en:string;color:string;leadUk:string;leadEn:string}>={
 astrology:{uk:'Астрологія',en:'Astrology',color:'#8FB1F0',leadUk:'Події неба, гороскопи й астрологічні новини світу.',leadEn:'Sky events, horoscopes and astrology news from around the world.'},
 jyotish:{uk:'Джйотиш',en:'Jyotish',color:'#E7BD72',leadUk:'Ведична астрологія: накшатри, транзити, традиція й дослідження.',leadEn:'Vedic astrology: nakshatras, transits, tradition and research.'},
 astronomy:{uk:'Астрономія',en:'Astronomy',color:'#A7C4E8',leadUk:'Фази Місяця, затемнення, метеорні потоки й точні розрахунки Galaxiora.',leadEn:'Moon phases, eclipses, meteor showers and Galaxiora’s precise calculations.'},
 tarot:{uk:'Таро',en:'Tarot',color:'#C9A8F0',leadUk:'Колоди, історія карт і практика Таро.',leadEn:'Decks, card history and Tarot practice.'},
 yoga:{uk:'Йога',en:'Yoga',color:'#8FD3B8',leadUk:'Практика, традиції та дослідження йоги.',leadEn:'Yoga practice, traditions and research.'},
 meditation:{uk:'Медитація',en:'Meditation',color:'#8FD3B8',leadUk:'Медитація, уважність і буддійські традиції.',leadEn:'Meditation, mindfulness and Buddhist traditions.'},
 vedic:{uk:'Ведична традиція',en:'Vedic tradition',color:'#F0B48F',leadUk:'Храми, свята, тексти й життя індуїстських громад світу.',leadEn:'Temples, festivals, texts and Hindu communities worldwide.'},
 'self-development':{uk:'Саморозвиток',en:'Self-development',color:'#CED6E6',leadUk:'Духовні практики й особистісний розвиток.',leadEn:'Spiritual practice and personal growth.'}
};
export const isNewsTopic=(v:string):v is NewsTopic=>(NEWS_TOPICS as readonly string[]).includes(v);

const origin=()=>process.env.INTERNAL_API_ORIGIN||'http://127.0.0.1:4000';
async function getJson<T>(path:string,timeout=3500):Promise<T|null>{
 try{
  const res=await fetch(origin()+path,{cache:'no-store',signal:AbortSignal.timeout(timeout)});
  return res.ok?await res.json() as T:null;
 }catch{return null;}
}
export async function fetchNewsFeed(o:{locale:NewsLocale;topic?:NewsTopic;scope?:'all'|'portal'|'own'|'fresh';limit?:number;page?:number;sort?:'relevance'|'latest'|'balanced'|'editorial'}):Promise<NewsFeed>{
 const q=new URLSearchParams({lang:o.locale,limit:String(o.limit??24),sort:o.sort??'relevance',scope:o.scope??'portal'});
 if(o.topic)q.set('topic',o.topic);
 if(o.page)q.set('page',String(o.page));
 const data=await getJson<NewsFeed>('/api/v1/news/feed?'+q.toString());
 return data&&Array.isArray(data.items)?data:{items:[],total:0};
}
export async function fetchOwnNewsIndex():Promise<NewsItem[]>{
 const first=await getJson<{items:NewsItem[];nextCursor:string|null}>('/api/v1/news/own-index');
 if(!first||!Array.isArray(first.items)){
  // Mixed API/Web rollout: old binaries lack own-index. Normal release must
  // deploy both together. This fallback retains existing discoverability.
  const both=await Promise.all([fetchNewsFeed({locale:'uk',scope:'own',limit:48,sort:'latest'}),fetchNewsFeed({locale:'en',scope:'own',limit:48,sort:'latest'})]);
  return [...new Map(both.flatMap(x=>x.items).map(i=>[i.id,i])).values()];
 }
 const rows=new Map(first.items.map(i=>[i.id,i]));
 let cursor=first.nextCursor;
 while(cursor){
  const current=cursor;
  const page=await getJson<{items:NewsItem[];nextCursor:string|null}>('/api/v1/news/own-index?cursor='+encodeURIComponent(current));
  // Don't quietly publish an incomplete sitemap if a later request fails.
  if(!page||!Array.isArray(page.items)||page.nextCursor&&page.nextCursor<=current)throw Error('Own news sitemap pagination failed');
  for(const i of page.items)rows.set(i.id,i);
  cursor=page.nextCursor;
 }
 return [...rows.values()];
}
/** Prefer distinct topics and no more than two cards per publisher when
 * alternatives exist; never discard articles from the full fresh feed. */
export function freshHighlights<T extends {topic:string;source:string}>(items:readonly T[],limit:number):T[]{
 const picked:T[]=[],used=new Set<T>(),counts=new Map<string,number>(),topics=new Set<string>();
 const add=(item:T)=>{picked.push(item);used.add(item);topics.add(item.topic);const k=item.source.toLowerCase();counts.set(k,(counts.get(k)??0)+1);};
 for(const pass of [0,1,2])for(const item of items){
  if(picked.length>=limit)return picked;
  if(used.has(item)||pass===0&&topics.has(item.topic)||pass<2&&(counts.get(item.source.toLowerCase())??0)>=2)continue;
  add(item);
 }
 return picked;
}
export type NewsReference={id:string;format:'video'|'research'|'social'|'forum';url:string;title:string;publisher:string;topic:NewsTopic;dateLabel:string;datePrecision:'instant'|'day';thumbnailUrl?:string|null};
export function validReference(row:NewsReference){
 if(!row||typeof row.id!=='string'||typeof row.title!=='string'||typeof row.publisher!=='string'||!isNewsTopic(row.topic)||!Number.isFinite(Date.parse(row.dateLabel)))return false;
 try{
  const u=new URL(row.url);
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)return false;
  if(row.format==='video')return row.datePrecision==='instant'&&u.hostname==='www.youtube.com'&&u.pathname==='/watch'&&/^[A-Za-z0-9_-]{11}$/.test(u.searchParams.get('v')||'')&&[...u.searchParams.keys()].length===1;
  if(row.format==='forum')return row.datePrecision==='instant'&&['buddhism.stackexchange.com','hinduism.stackexchange.com','fitness.stackexchange.com','astronomy.stackexchange.com'].includes(u.hostname)&&/^\/questions\/[1-9]\d{0,11}$/.test(u.pathname)&&!u.search&&row.id==='forum:'+u.hostname.split('.')[0]+':'+u.pathname.split('/')[2];
  if(row.format==='research')return row.datePrecision==='day'&&u.hostname==='doi.org'&&/^\/10\.\d{4,9}\/.+/.test(u.pathname)&&!u.search;
  return row.format==='social'&&row.datePrecision==='instant'&&u.hostname==='bsky.app'&&/^\/profile\/did:plc:[a-z2-7]{24}\/post\/[A-Za-z0-9._~-]+$/.test(u.pathname)&&!u.search;
 }catch{return false;}
}
export async function fetchNewsReferences(topic?:NewsTopic):Promise<NewsReference[]>{
 const data=await getJson<{items:NewsReference[]}>('/api/v1/news/references'+(topic?'?topic='+encodeURIComponent(topic):''));
 return Array.isArray(data?.items)?data.items.filter(validReference):[];
}
export async function fetchNewsStory(key:string){
 if(!/^[0-9a-f]{8}$/.test(key))return null;
 return getJson<{item:NewsItem;related:NewsItem[]}>('/api/v1/news/story/'+key);
}
export async function fetchRubricData(kind:'week'|'month',key:string){
 if(!/^\d{4}-\d{2}(?:-\d{2})?$/.test(key))return null;
 return getJson<import('./news-rubric.ts').RubricData>('/api/v1/news/rubric/'+kind+'/'+key,9000);
}
/** Anonymous «most read» list (last 7 days); empty until there is enough data. */
export async function fetchPopular(locale:NewsLocale){
 const data=await getJson<{items:NewsItem[]}>('/api/v1/news/popular?lang='+locale);
 return Array.isArray(data?.items)?data!.items:[];
}
export async function fetchSkyEvents(startDate:string,days=14):Promise<SkyEvent[]>{
 const data=await getJson<{events?:SkyEvent[]}>('/api/v1/astronomy/events?start='+startDate+'&days='+days+'&zone=Europe/Kyiv');
 return Array.isArray(data?.events)?data!.events!:[];
}
export type PanchangaToday={date:string;sunrise:{tithi:{number:number;paksha:string;numberWithinPaksha:number};
 moonSign:number;nakshatra:{number:number;name:string;pada:number};vara:{number:number;name:string};yoga:{number:number;name:string}};
 changes?:{kind:string;atUtc:string;nextIndex:number}[]};
export async function fetchPanchangaToday(date:string){
 return getJson<PanchangaToday>('/api/v1/panchanga/day?date='+date+'&zone=Europe/Kyiv&latitude=50.4501&longitude=30.5234');
}

/** Kyiv civil date YYYY-MM-DD for an instant. */
export function kyivDate(at=new Date()){
 return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Kyiv',year:'numeric',month:'2-digit',day:'2-digit'}).format(at);
}
export function formatKyiv(iso:string,locale:NewsLocale,opts:Intl.DateTimeFormatOptions){
 const d=new Date(iso);if(!Number.isFinite(d.getTime()))return '';
 return new Intl.DateTimeFormat(locale==='uk'?'uk-UA':'en-GB',{timeZone:'Europe/Kyiv',...opts}).format(d).replace(/\s*р\.$/,'');
}
export const kyivTime=(iso:string)=>formatKyiv(iso,'uk',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export function relativeAge(iso:string,locale:NewsLocale,now=Date.now()){
 const t=Date.parse(iso);if(!Number.isFinite(t))return '';
 const min=Math.max(1,Math.round((now-t)/60000));
 if(min<60)return locale==='uk'?min+' хв тому':min+' min ago';
 const h=Math.round(min/60);
 if(h<24)return locale==='uk'?h+' год тому':h+' h ago';
 return formatKyiv(iso,locale,{day:'numeric',month:'long'});
}

export const newsFeedDate=(item:Pick<NewsItem,'publishedAt'|'portalPublishedAt'>)=>item.portalPublishedAt||item.publishedAt;
export function newsDateLabel(item:NewsItem,locale:NewsLocale,now=Date.now()){
 const age=relativeAge(newsFeedDate(item),locale,now);
 if(item.portalPublishedAt){
  const original=formatKyiv(item.publishedAt,locale,{day:'numeric',month:'short',year:'numeric'});
  return (locale==='uk'?'З архіву · ':'From the archive · ')+original+(locale==='uk'?' · додано ':' · added ')+age;
 }
 if(item.publishedAccuracy==='observed'&&!isOwn(item))return (locale==='uk'?'Виявлено: ':'Observed: ')+age;
 return age;
}
const HINDI=/[ऀ-ॿ]/u,CYR=/[Ѐ-ԯ]/u,LAT=/[A-Za-z]/;
/** TTD's bilingual/duplicated RSS title convention may survive translation:
 * an all-caps headline, underscore, and the same headline in normal case.
 * Remove only the verified duplicate convention, not arbitrary subtitles.
 * This is presentation-only: preserve source text, story IDs and URLs. */
function publisherHeadline(title:string,source?:string){
 const t=title.trim();
 if(source?.trim().toLowerCase()!=='ttd news')return t;
 const parts=t.split(/\s+_\s+/u);
 if(parts.length!==2)return t;
 const [first,second]=parts.map(s=>s.trim());
 const words=(s:string):string[]=>s.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
 const a=words(first),b=words(second);
 if(a.length<3||b.length<3||!/[\p{Lu}]/u.test(first)||/\p{Ll}/u.test(first)||!/\p{Ll}/u.test(second))return t;
 if(a[0]!==b[0]||a[1]!==b[1])return t;
 const shared=new Set(a.filter(w=>b.includes(w)));
 if(shared.size<3||shared.size<Math.ceil(new Set(a).size/2))return t;
 return second;
}
export function newsTitle(item:NewsItem,locale:NewsLocale){
 const t=locale==='uk'?item.titleUk:item.titleEn||(LAT.test(item.title)&&!CYR.test(item.title)?item.title:null);
 return t&&!HINDI.test(t)?publisherHeadline(t,item.source):null;
}
/** Only real, language-matched teasers; never title-restating boilerplate. */
export function newsTeaser(item:NewsItem,locale:NewsLocale){
 const c=locale==='uk'?item.summaryUk:(item.summaryEn||(/^en/.test(item.language)?item.summary:null));
 if(!c||HINDI.test(c))return null;
 if(locale==='uk'&&!CYR.test(c))return null;
 if(locale==='en'&&(!LAT.test(c)||CYR.test(c)))return null;
 if(/Це орієнтир за назвою|Публікація джерела|Матеріал джерела|Орієнтир за заголовком|Read the original article|This publication by|This article from|^Час події за Swiss|^Swiss Ephemeris (event time|calculates)/i.test(c))return null;
 const footer=c.search(/(?:^|\s)(?:The post\s+.{1,300}?\s+(?:first appeared|appeared first)\s+on|Публікація\s+.{1,300}?\s+вперше\s+з[’'ʼ]явил[ао]ся\s+на)\b/iu);
 const clean=(footer<0?c:c.slice(0,footer)).trim();
 return clean.length>=12?clean:null;
}
export const isOwn=(item:NewsItem)=>item.sourceKind==='own'||/^Galaxiora\b/.test(item.source);
export function sourceLabel(item:NewsItem,locale:NewsLocale){
 if(isOwn(item))return 'Galaxiora';
 return item.source.replace(/^www\./,'');
}
/** /uk/news/venera-rozvertaietsia-…-98ad1bea — readable words + 8-hex key. */
const TRANSLIT:Record<string,string>={а:'a',б:'b',в:'v',г:'h',ґ:'g',д:'d',е:'e',є:'ie',ж:'zh',з:'z',и:'y',і:'i',ї:'i',й:'i',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'kh',ц:'ts',ч:'ch',ш:'sh',щ:'shch',ь:'',ю:'iu',я:'ia','’':'',"'":''};
export function storySlug(item:Pick<NewsItem,'id'|'title'|'titleUk'|'titleEn'>,locale:NewsLocale){
 const base=(locale==='uk'?item.titleUk:item.titleEn)||item.title;
 const words=base.toLowerCase().split('').map(ch=>TRANSLIT[ch]??ch).join('')
  .normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').split('-').filter(Boolean);
 let out='';for(const w of words){if((out+'-'+w).length>64)break;out=out?out+'-'+w:w;}
 return (out?out+'-':'')+item.id.slice(0,8).toLowerCase();
}
export const storyKey=(slug:string)=>/(?:^|-)([0-9a-f]{8})$/.exec(slug)?.[1]||null;
export const storyPath=(item:NewsItem,locale:NewsLocale)=>'/'+locale+'/news/'+storySlug(item,locale);
export const topicPath=(topic:NewsTopic,locale:NewsLocale)=>'/'+locale+'/news/'+topic;
/** Only first-party stories are indexable: aggregated translations are not
 * original reporting, so they stay `noindex, follow` (Google's scaled-content policy). */
export const storyIndexable=(item:NewsItem)=>isOwn(item);
