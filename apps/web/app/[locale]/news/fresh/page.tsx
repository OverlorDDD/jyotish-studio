import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import PortalShell from '../../../components/PortalShell';
import NewsTabs from '../../../components/news/NewsTabs';
import NewsRow from '../../../components/news/NewsRow';
import styles from '../../../components/news/News.module.css';
import {isPortalLocale} from '../../../../lib/brand';
import {fetchNewsFeed,isNewsTopic,TOPIC_COPY} from '../../../../lib/news-public';

export const dynamic='force-dynamic';
export const metadata:Metadata={robots:{index:false,follow:true}};
type Props={params:Promise<{locale:string}>;searchParams:Promise<{page?:string;topic?:string}>};
export default async function FreshNewsPage({params,searchParams}:Props){
 const {locale}=await params;if(!isPortalLocale(locale))notFound();
 const q=await searchParams,topic=typeof q.topic==='string'&&isNewsTopic(q.topic)?q.topic:undefined;
 const page=typeof q.page==='string'&&/^\d{1,2}$/.test(q.page)?Number(q.page):1;
 if(page<1||page>20)notFound();
 const now=Date.now(),data=await fetchNewsFeed({locale,topic,scope:'fresh',sort:'latest',page,limit:48});
 const href=(n:number)=>'/'+locale+'/news/fresh?'+new URLSearchParams({page:String(n),...(topic?{topic}:{})});
 const label=topic?TOPIC_COPY[topic][locale]:null;
 return <PortalShell locale={locale} active="news" languagePath="news/fresh">
  <div className={styles.wrap}><header className={styles.masthead}><div>
   <nav className={styles.crumbs}><Link href={'/'+locale+'/news'+(topic?'/'+topic:'')}>GalaxiNews{label?' · '+label:''}</Link></nav>
   <h1>{locale==='uk'?'Свіжі новини за 24 години':'Fresh news in the last 24 hours'}</h1>
   {data.freshness?<p>{data.total} {locale==='uk'?'матеріалів · сьогодні за Києвом: ':'stories · today in Kyiv: '}{data.freshness.publisherDatedToday}</p>:<p>{locale==='uk'?'Не вдалося отримати актуальний зріз.':'The current feed could not be retrieved.'}</p>}
  </div></header>
  <NewsTabs locale={locale} active={topic||'all'}/>
  {data.items.length?<ul className={styles.list}>{data.items.map(i=><NewsRow key={i.id} item={i} locale={locale} now={now}/>)}</ul>:data.freshness&&<p className={styles.empty}>{locale==='uk'?'Немає матеріалів на цій сторінці.':'No stories on this page.'}</p>}
  <nav className={styles.sectionHead} aria-label={locale==='uk'?'Сторінки новин':'News pages'}>
   {page>1&&<Link href={href(page-1)}>{locale==='uk'?'Попередня':'Previous'}</Link>}
   {page<20&&page*48<data.total&&<Link href={href(page+1)}>{locale==='uk'?'Наступна':'Next'}</Link>}
  </nav></div>
 </PortalShell>;
}
