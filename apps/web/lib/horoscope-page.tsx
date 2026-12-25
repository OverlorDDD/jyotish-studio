/** Shared loaders + metadata for the horoscope routes (server only). */
import {cache} from 'react';
import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import SignPage,{pageTitle} from '../app/components/horoscope/SignPage';
import {WesternHub,WesternSign} from '../app/components/horoscope/WesternPages';
import {VedicHub,VedicSign} from '../app/components/horoscope/VedicPages';
import {isPortalLocale} from './brand';
import {indexRobots} from './site-indexing';
import {isIndexable} from './index-policy';
import {HORO_YEAR,addDays,hubPath,periodFromSegment,kyivToday,monthSpan,signBySlug,signPath,type HoroLocale,type HoroPeriod,type HoroSystem} from './horoscope-signs';
import {fetchDay,fetchPeriod,fetchYear,type DayReading,type PeriodReading,type YearReading} from './horoscope-v3';

// One date for metadata and content, including requests that span midnight.
const editionDay=cache(()=>kyivToday());

function alternates(path:(l:HoroLocale)=>string,locale:HoroLocale){
 return {canonical:path(locale),languages:{uk:path('uk'),en:path('en'),'x-default':path('en')}};
}
export async function hubMetadata(rawLocale:string,system:HoroSystem):Promise<Metadata>{
 if(!isPortalLocale(rawLocale))return {};
 const locale=rawLocale as HoroLocale,uk=locale==='uk';
 const title=system==='western'?(uk?'Гороскоп на сьогодні для всіх знаків зодіаку':'Today’s horoscope for every zodiac sign'):(uk?'Ведичний гороскоп на сьогодні за знаком Місяця':'Today’s Vedic horoscope by Moon sign');
 const description=system==='western'?(uk?'Гороскоп для 12 знаків із точним часом: коли Місяць змінює знак, які години легші, а коли варто пригальмувати. Визначте свій знак за датою народження.':'A horoscope for 12 signs with exact times: when the Moon changes sign, which hours flow and when to slow down. Find your sign from your birth date.'):
  (uk?'Ведичний гороскоп за знаком Місяця: накшатра дня, Тара Бала для вашої зорі, Чандраштама з точним часом і транзити Сатурна, Юпітера й Раху.':'Vedic horoscope by Moon sign: the nakshatra of the day, Tara Bala for your birth star, exact Chandrashtama times and transits of Saturn, Jupiter and Rahu.');
 return {title:title+' | Galaxiora',description,robots:{...indexRobots(),'max-image-preview':'large'},
  alternates:alternates(l=>hubPath(l,system),locale),
  openGraph:{type:'website',siteName:'Galaxiora',title,description,url:hubPath(locale,system),locale:uk?'uk_UA':'en_US'}};
}
export async function renderHub(rawLocale:string,system:HoroSystem){
 if(!isPortalLocale(rawLocale))notFound();
 const locale=rawLocale as HoroLocale,today=editionDay();
 if(system==='western')return <WesternHub locale={locale} date={today}/>;
 return <VedicHub locale={locale} date={today}/>;
}
function parse(rawLocale:string,slug:string,rawPeriod?:string){
 if(!isPortalLocale(rawLocale))return null;
 const sign=signBySlug(slug),period=periodFromSegment(rawPeriod);
 if(!sign||!period)return null;
 return {locale:rawLocale as HoroLocale,sign,period};
}
export async function signMetadata(rawLocale:string,system:HoroSystem,slug:string,rawPeriod?:string):Promise<Metadata>{
 const p=parse(rawLocale,slug,rawPeriod);if(!p)return {robots:{index:false,follow:false}};
 const {locale,sign,period}=p,uk=locale==='uk',today=editionDay(),name=uk?sign.uk:sign.en;
 const title=pageTitle(locale,system,sign,period,today);
 const what:Record<HoroPeriod,string>=uk?{today:'Гороскоп на сьогодні',tomorrow:'Гороскоп на завтра',week:'Гороскоп на тиждень',month:'Гороскоп на місяць з календарем вдалих днів',year:'Гороскоп на '+HORO_YEAR+' рік з прогнозом по місяцях'}:
  {today:'Today’s horoscope',tomorrow:'Tomorrow’s horoscope',week:'Weekly horoscope',month:'Monthly horoscope with a calendar of good days',year:'Horoscope for '+HORO_YEAR+' with a month-by-month forecast'};
 const description=system==='western'&&(period==='today'||period==='tomorrow'||period==='week')?(uk?
  what[period]+' для знака '+sign.gen+' за годинами: головна думка дня, точний час подій Місяця й те, що триває довше. Час київський.':
  what[period]+' for '+name+' by the hour: the main thought of the day, exact lunar events and what lasts longer. Kyiv time.'):uk?what[period]+' для знака '+sign.gen+(system==='vedic'?' (ведична астрологія, знак Місяця)':'')+(period==='year'?': головна тема року, уроки Сатурна, найкращі місяці для кохання, кар’єри й грошей, затемнення й ретроградні періоди.':period==='week'||period==='month'?'. Порівняйте дати для кохання, роботи й фінансів. Дізнайтеся, коли варто діяти обережніше.':': кохання, робота, гроші, здоров’я й оцінки дня за реальним положенням планет.'):
  what[period]+' for '+name+(system==='vedic'?' (Vedic, Moon sign)':'')+(period==='year'?': the theme of the year, Saturn’s lesson, the best months for love, career and money, eclipses and retrogrades.':period==='week'||period==='month'?'. Compare dates for love, work and money, and see which days call for extra care.':': love, work, money, health and daily ratings from the real planetary positions.');
 const vedicDescription=uk?what[period]+' для знака Місяця '+sign.gen+': день за накшатрою, Тара Бала для трьох зір знака, Чандраштама з точним часом і Гочара. Час київський.':
  what[period]+' for the '+name+' Moon sign: the nakshatra of the day, Tara Bala for the sign’s three stars, exact Chandrashtama times and Gochara. Kyiv time.';
 const indexable=isIndexable(signPath(locale,system,sign.slug,period).slice(locale.length+2));
 const shown=system==='vedic'&&period!=='year'?vedicDescription:description;
 return {title:title+' | Galaxiora',description:shown,robots:{...indexRobots(indexable),'max-image-preview':'large'},
  alternates:alternates(l=>signPath(l,system,sign.slug,period),locale),
  openGraph:{type:'article',siteName:'Galaxiora',title,description:shown,url:signPath(locale,system,sign.slug,period),locale:uk?'uk_UA':'en_US'}};
}
export async function renderSign(rawLocale:string,system:HoroSystem,slug:string,rawPeriod?:string){
 const p=parse(rawLocale,slug,rawPeriod);if(!p)notFound();
 const {locale,sign,period}=p,today=editionDay();
 if(system==='western'&&(period==='today'||period==='tomorrow'||period==='week'))return <WesternSign locale={locale} sign={sign} period={period} today={today}/>;
 if(system==='vedic'&&period!=='year')return <VedicSign locale={locale} sign={sign} period={period} today={today}/>;
 let day:DayReading|null=null,range:PeriodReading|null=null,year:YearReading|null=null;
 if(period==='year')year=await fetchYear(system,sign.n,HORO_YEAR);
 else if(period==='today')[day,range]=await Promise.all([fetchDay(system,sign.n,today),fetchPeriod(system,sign.n,today,7,4000)]);
 else if(period==='tomorrow')day=await fetchDay(system,sign.n,addDays(today,1));
 else if(period==='week')range=await fetchPeriod(system,sign.n,today,7);
 else{const m=monthSpan(today);range=await fetchPeriod(system,sign.n,m.start,m.days);}
 return <SignPage locale={locale} system={system} sign={sign} period={period} today={today} day={day} range={range} year={year}/>;
}
