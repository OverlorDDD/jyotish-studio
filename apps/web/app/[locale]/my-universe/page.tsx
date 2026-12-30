import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import PortalShell from '../../components/PortalShell';
import MyUniverse from '../../components/universe/MyUniverse';
import styles from '../../components/universe/MyUniverse.module.css';
import {isPortalLocale,type PortalLocale} from '../../../lib/brand';
import {indexRobots,publicIndexingEnabled,publicSiteOrigin} from '../../../lib/site-indexing';
export const dynamicParams=false;
export function generateStaticParams(){return [{locale:'en'},{locale:'uk'}];}
type Props={params:Promise<{locale:string}>};
/** Public page, personal content: everything about the visitor is drawn in their browser. */
const T={
 uk:{title:'Особистий гороскоп на сьогодні за датою народження | Galaxiora',desc:'Ваш день, 7 днів наперед, карта дня Таро, важливі дати й настрій близьких. Досить дати народження. Безкоштовно, без реєстрації.',
  h1:'Мій всесвіт',lead:'Особистий гороскоп за датою народження: ваш день, найближчий тиждень, важливі дати й настрій людей поруч. Заходьте вранці, вистачить хвилини.',crumb:'Натальна карта',
  about:[['Звідки береться порада дня','Місяць змінює знак приблизно кожні два з половиною дні. Ми беремо знак, де він стояв, коли ви народилися, і дивимося, у якому домі від нього Місяць сьогодні. Так день рахують у Джйотіш, індійській астрології. Тому порада відрізняється від звичайного гороскопу за Сонцем.','horoscope/vedic','Ведичні гороскопи для 12 знаків'],
   ['Чому варто додати час народження','За самою датою відомий знак Місяця, а за часом ще й зоря народження, одна з 27 накшатр. Вона уточнює, який день легкий, а який обережний. Повна карта з місцем народження покаже ще й ваш період життя.','astrology/jyotish','Побудувати натальну карту'],
   ['Що ми про вас зберігаємо','Без акаунта нічого. Дата йде на розрахунок і не записується, а знаки та імена близьких пам’ятає тільки ваш браузер. Якщо очистите його, доведеться ввести їх знову. В акаунті зберігається карта, яку ви самі туди додали.','privacy','Конфіденційність'],
   ['Як користуватися датами','Кнопка «Додати в мій календар» збереже файл із вашими датами на найближчий місяць. Телефон нагадає про зорю народження, добрі дні й повню. Раз на місяць поверніться по новий файл.','panchanga','Панчанга на сьогодні']]},
 en:{title:'Your Personal Horoscope Today by Birth Date | Galaxiora',desc:'Your day, the next 7 days, a Tarot card, important dates and the mood of your people. A birth date is enough. Free, no sign-up.',
  h1:'My Universe',lead:'A personal horoscope by birth date: your day, the week ahead, important dates and the mood of people around you. Come in the morning, a minute is enough.',crumb:'Birth chart',
  about:[['Where the advice of the day comes from','The Moon changes sign about every two and a half days. We take the sign it stood in when you were born and see which house from it the Moon is in today. This is how Jyotish, Indian astrology, counts a day. So the advice differs from the usual Sun-sign horoscope.','horoscope/vedic','Vedic horoscopes for 12 signs'],
   ['Why add the birth time','The date alone gives the Moon sign. The time adds your birth star, one of 27 nakshatras, which shows more precisely which day is easy and which needs care. A full chart with the birthplace also shows your period of life.','astrology/jyotish','Build a birth chart'],
   ['What we keep about you','Without an account, nothing. The date is used for the calculation and is not recorded, and only your browser remembers the signs and the names of your people. If you clear it, you will enter them again. An account keeps the chart you add to it yourself.','privacy','Privacy'],
   ['How to use the dates','The “Add to my calendar” button saves a file with your dates for the coming month. Your phone will remind you of your birth star, good days and the Full Moon. Come back once a month for a new file.','panchanga','Panchanga for today']]}
} as const;
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {locale}=await params;if(!isPortalLocale(locale))return {};const t=T[locale],url='/'+locale+'/my-universe';
 return {title:t.title,description:t.desc,robots:indexRobots(),alternates:{canonical:url,languages:{uk:'/uk/my-universe',en:'/en/my-universe','x-default':'/en/my-universe'}},
  openGraph:{images:['/'+locale+'/opengraph-image'],type:'website',siteName:'Galaxiora',title:t.title,description:t.desc,url,locale:locale==='uk'?'uk_UA':'en_US'}};
}
export default async function MyUniversePage({params}:Props){
 const {locale}=await params;if(!isPortalLocale(locale))notFound();const lang=locale as PortalLocale,t=T[lang],base=publicSiteOrigin();
 const data=publicIndexingEnabled()&&base?JSON.stringify({'@context':'https://schema.org','@type':'WebApplication',name:'Galaxiora · '+t.h1,url:base+'/'+lang+'/my-universe',description:t.desc,applicationCategory:'LifestyleApplication',operatingSystem:'Any',inLanguage:lang,offers:{'@type':'Offer',price:'0',priceCurrency:'USD'}}).replace(/</g,'\\u003c'):null;
 return <PortalShell locale={lang} active="my-universe" languagePath="my-universe">{data&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:data}}/>}
  <div className={styles.page}><header className={styles.head}><h1>{t.h1}</h1><p>{t.lead}</p></header><MyUniverse lang={lang}/>
   <div className={styles.about}>{t.about.map(([h,p,href,link])=><section key={href}><h2>{h}</h2><p>{p}</p><Link href={'/'+lang+'/'+href}>{link}</Link></section>)}</div></div></PortalShell>;
}
