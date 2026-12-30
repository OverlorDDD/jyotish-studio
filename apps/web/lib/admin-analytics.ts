/** Shapes of the admin-only analytics responses. Null always means "no data", never zero. */
type SearchTotals={clicks:number;impressions:number;ctr:number|null;position:number|null};
export type NewsSearch={start:string;end:string;previousStart:string;previousEnd:string;totals:SearchTotals|null;previous:SearchTotals|null;live:({date:string}&SearchTotals)|null;daily:({date:string}&SearchTotals)[]|null;sample:{sampled:number;pages:{path:string;clicks:number;impressions:number;position:number|null}[];byLanguage:{key:string;clicks:number;impressions:number}[];byCategory:{key:string;clicks:number;impressions:number}[]}|null;newQueries:{query:string;clicks?:number;impressions?:number}[]|null;querySample:{current:number|null;previous:number|null;newlyObserved?:number|null;mayBeTruncated?:boolean;limit:number}};
export type CountryRow={country:string|null;value:number;clicks?:number};
export type SearchPage={path:string;clicks:number;impressions:number;ctr:number;position:number};
export type GoogleReport={status:string;reason?:string;generatedAt:string;start?:string;end?:string;timeZone?:string;limited?:boolean;totals?:Record<string,number|null>;daily?:({date:string}&Record<string,number|string|null>)[];
 live?:{date:string;users?:number;sessions?:number;views?:number;clicks?:number;impressions?:number}|null;countries?:CountryRow[]|null;todayCountries?:CountryRow[]|null;
 comparison?:{start:string;end:string;clicks:number;impressions:number}|null;topPages?:{rows:SearchPage[]}|null;news?:NewsSearch|null};
export type GoogleData={days:7|30;gsc:GoogleReport;ga4:GoogleReport};
type Counts={views:number;interactions:number;browserDays:number;returning:number;entries?:number;navigations?:number;flowViews?:number;newsNavigations?:number;newsToolNavigations?:number};
type Tools=Record<string,{starts:number;successes:number;failures:number;authRequired:number;exports:number}>;
export type OwnGrowth={start:string;end:string;firstObserved:string|null;liveDate?:string;liveObserved?:boolean;observedDays?:number;totals:Counts;live:Counts;daily:{date:string;values:Counts|null}[];bySection:Record<string,number>;liveBySection?:Record<string,number>;tools:Tools;liveTools?:Tools;
 audience?:{unique:number|null;today:number|null;daily:{date:string;unique:number|null}[]};hourly?:{date:string;hours:{hour:number;views:number|null;entries:number|null;navigations:number|null}[]}};
export type VisitorTraffic={days?:number;generatedAt:string;totals:Record<string,number>;bySection:Record<string,number>;daily?:{date:string;count:number}[];bySource?:Record<string,number>;unattributedHistoricCount?:number;
 today?:{totals:Record<string,number>;bySection:Record<string,number>;bySource:Record<string,number>};observatory?:OwnGrowth;
 stories?:{key:string;count:number;today:number;uk:string;en:string}[]};
export type Traffic={status:'ok'|'not_configured'|'unavailable';activeUsers30m:number|null};
export const SECTION_NAMES:Record<string,[string,string]>={
 home:['Головна','Home'],astrology:['Астрологія','Astrology'],jyotish:['Натальна карта','Birth chart'],tarot:['Таро','Tarot'],tarot_cards:['Карти Таро','Tarot cards'],panchanga:['Панчанга','Panchanga'],
 horoscope:['Гороскопи','Horoscopes'],yoga:['Йога','Yoga'],learn:['GalaxiPedia','GalaxiPedia'],news:['Новини','News'],community:['Форум','Community'],aura:['GalaxiAura','GalaxiAura'],partners:['Партнери','Partners'],
 nakshatra:['Накшатри','Nakshatras'],methodology:['Методологія','Methodology'],eclipses:['Затемнення','Eclipses'],about:['Про сайт','About'],academy:['Academy','Academy']
};
export const SOURCE_NAMES:Record<string,[string,string]>={
 google:['Google','Google'],other_search:['Інші пошуковики','Other search engines'],social:['Соцмережі','Social networks'],partner_tag:['Партнерські посилання','Partner links'],
 other_referral:['Інші сайти','Other websites'],internal:['З іншої сторінки нашого сайту','Another page of our site'],unknown:['Напряму або невідомо','Direct or unknown']
};
