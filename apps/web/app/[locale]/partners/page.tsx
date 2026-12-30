import type {Metadata} from 'next';
import {cookies} from 'next/headers';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import PartnerContactOptions from './PartnerContactOptions';
import PartnerProgram from './PartnerProgram';
import PortalShell from '../../components/PortalShell';
import {academyPreviewEnabled} from '../../../lib/academy-preview';
import {isPortalLocale} from '../../../lib/brand';
import {readExperts} from '../../../lib/experts-server';
import type {Program} from '../../../lib/referrals';
import {indexRobots,publicIndexingEnabled,publicSiteOrigin} from '../../../lib/site-indexing';
import styles from './Partners.module.css';
export const dynamic='force-dynamic';
type Props={params:Promise<{locale:string}>};
const COPY={
 en:{
  title:'Galaxiora Partners and How to Become One',
  description:'Who works with Galaxiora and how to join: for bloggers, astrologers, teachers and editors.',
  crumb:'Partners',about:'About Galaxiora',heading:'Galaxiora partners',
  intro:'People and projects that build Galaxiora with us. If you teach, practise astrology or have an audience of your own, there is a place for you here too.',
  who:'Our partners',
  academy:'Our school of Vedic astrology. Level I is free: five lessons, an exam and a diploma.',academyLink:'Go to the courses',
  aura:'A colour portrait of your aura through the camera and four biorhythms from your birth date. By Javier Scavino, El Holístico, Argentina.',auraLink:'Open GalaxiAura',
  experts:'Our experts',expertsText:'Astrologers with verified diplomas. Choose by topic, language and price.',expertsLink:'See the experts',
  join:'Become a partner',
  ways:[
   {title:'You have an audience',text:'Blog, channel, yoga studio or newsletter. Tell people about the free chart and the courses.'},
   {title:'You are an astrologer',text:'Show us your diploma, name your topics and prices. After a review you get your own page on the site.'},
   {title:'You write or edit',text:'Use our calculators and guides in your articles. Send us your own text or an interview idea.'}
  ],
  write:'Write to us',writeText:'Tell us who you are, where people can find you, and what you would like to do together. A link to your page or channel helps.',
  media:'For editors',mediaText:'Galaxiora is a website in English and Ukrainian. It calculates Vedic birth charts and the daily Panchanga for a chosen city, and explains Tarot cards. You may use this description in your article.',
  resources:[
   {path:'astrology/jyotish',title:'Vedic birth chart'},{path:'panchanga',title:'Panchanga for a city'},{path:'tarot/cards',title:'78 Tarot card meanings'},
   {path:'pedia',title:'GalaxiPedia guides'},{path:'yoga#breathing-widget',title:'Breathing timer for your website'},{path:'methodology',title:'How we calculate'}
  ]
 },
 uk:{
  title:'Партнери Galaxiora: хто з нами і як долучитися',
  description:'Хто працює з Galaxiora і як стати партнером: для блогерів, астрологів, викладачів і редакцій.',
  crumb:'Партнери',about:'Про Galaxiora',heading:'Партнери Galaxiora',
  intro:'Люди й проєкти, які роблять Galaxiora разом із нами. Якщо ви викладаєте, консультуєте або маєте свою аудиторію, тут є місце і для вас.',
  who:'Наші партнери',
  academy:'Наша школа ведичної астрології. Рівень I безкоштовний: п’ять уроків, іспит і диплом.',academyLink:'Перейти до курсів',
  aura:'Кольоровий портрет аури через камеру й чотири біоритми за датою народження. Автор Javier Scavino, El Holístico, Аргентина.',auraLink:'Відкрити GalaxiAura',
  experts:'Наші експерти',expertsText:'Астрологи з перевіреними дипломами. Обирайте за темою, мовою та ціною.',expertsLink:'Переглянути експертів',
  join:'Стати партнером',
  ways:[
   {title:'У вас є аудиторія',text:'Блог, канал, студія йоги чи розсилка. Розкажіть людям про безкоштовну карту й курси.'},
   {title:'Ви астролог',text:'Покажіть диплом, назвіть теми й ціни. Після перевірки отримаєте власну сторінку на сайті.'},
   {title:'Ви пишете або редагуєте',text:'Беріть наші калькулятори й довідники у свої статті. Надсилайте власний текст чи ідею інтерв’ю.'}
  ],
  write:'Напишіть нам',writeText:'Розкажіть, хто ви, де вас можна знайти і що хочете зробити разом. Додайте посилання на свою сторінку чи канал.',
  media:'Для редакцій',mediaText:'Galaxiora — сайт українською та англійською. Він рахує ведичну натальну карту й Панчангу на день для обраного міста, пояснює карти Таро. Цей опис можна взяти у свою статтю.',
  resources:[
   {path:'astrology/jyotish',title:'Ведична натальна карта'},{path:'panchanga',title:'Панчанга для міста'},{path:'tarot/cards',title:'Значення 78 карт Таро'},
   {path:'pedia',title:'Довідники GalaxiPedia'},{path:'yoga#breathing-widget',title:'Дихальний таймер для вашого сайту'},{path:'methodology',title:'Як ми рахуємо'}
  ]
 }
} as const;
async function readProgram():Promise<Program|null>{
 try{const s=(await cookies()).get('jyotish_session')?.value,r=await fetch((process.env.INTERNAL_API_ORIGIN||'http://127.0.0.1:4000')+'/api/v1/referrals/program',{cache:'no-store',signal:AbortSignal.timeout(3000),headers:s?{Cookie:'jyotish_session='+s}:{}});return r.ok?await r.json() as Program:null;}catch{return null;}
}
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {locale}=await params;
 if(!isPortalLocale(locale))return {};
 const c=COPY[locale],path='/'+locale+'/partners';
 return {
  title:c.title,description:c.description,robots:indexRobots(),
  alternates:{canonical:path,languages:{en:'/en/partners',uk:'/uk/partners','x-default':'/en/partners'}},
  openGraph:{type:'website',siteName:'Galaxiora',title:c.title,description:c.description,
   url:path,locale:locale==='uk'?'uk_UA':'en_US',images:['/'+locale+'/opengraph-image']}
 };
}
export default async function PartnersPage({params}:Props){
 const {locale:loc}=await params;
 if(!isPortalLocale(loc))notFound();
 const c=COPY[loc],origin=publicSiteOrigin(),root='/'+loc;
 const [program,experts]=await Promise.all([readProgram(),readExperts()]);
 const publicContact=process.env.NEXT_PUBLIC_SITE_CONTACT_EMAIL?.trim()||'support@galaxiora.com';
 const partners=[
  academyPreviewEnabled()&&{title:'Galaxiora Academy',text:c.academy,href:root+'/academy',link:c.academyLink},
  process.env.GAURA_PREVIEW_ENABLED==='1'&&{title:'GalaxiAura',text:c.aura,href:root+'/aura',link:c.auraLink},
  !!experts?.experts.length&&{title:c.experts,text:c.expertsText,href:root+'/experts',link:c.expertsLink}
 ].filter(p=>p!==false);
 const jsonLd=publicIndexingEnabled()&&origin?JSON.stringify([
  {'@context':'https://schema.org','@type':'WebPage','@id':origin+root+'/partners#webpage',
   name:c.heading,url:origin+root+'/partners',description:c.description,inLanguage:loc,
   isPartOf:{'@type':'WebSite',url:origin,name:'Galaxiora'}},
  {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[
   {'@type':'ListItem',position:1,name:c.about,item:origin+root+'/about'},
   {'@type':'ListItem',position:2,name:c.crumb,item:origin+root+'/partners'}
  ]}
 ]).replace(/</g,'\\u003c'):null;
 return <PortalShell locale={loc} languagePath="partners">
  {jsonLd&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd}}/>}
  <article className={styles.page}>
   <header className={styles.hero}><h1>{c.heading}</h1><p>{c.intro}</p><a href="#contact" className={styles.primaryAction}>{c.join}</a></header>
   {partners.length>0&&<section aria-labelledby="partners-who"><h2 id="partners-who">{c.who}</h2>
    <ul className={styles.cards}>{partners.map(p=><li key={p.href}><h3>{p.title}</h3><p>{p.text}</p><Link href={p.href}>{p.link}</Link></li>)}</ul></section>}
   <section id="contact" className={styles.contact} aria-labelledby="partners-contact"><h2 id="partners-contact">{c.join}</h2>
    <ul className={styles.ways}>{c.ways.map(w=><li key={w.title}><h3>{w.title}</h3><p>{w.text}</p></li>)}</ul>
    {program&&<PartnerProgram locale={loc} initial={program} origin={origin||'https://galaxiora.com'}/>}
    <h3>{c.write}</h3><p className={styles.lead}>{c.writeText}</p>
    <PartnerContactOptions locale={loc} email={publicContact}/>
   </section>
   <section className={styles.media} aria-labelledby="partners-media"><h2 id="partners-media">{c.media}</h2><p className={styles.lead}>{c.mediaText}</p>
    <ul>{c.resources.map(r=><li key={r.path}><Link href={root+'/'+r.path}>{r.title}</Link></li>)}</ul></section>
  </article>
 </PortalShell>;
}
