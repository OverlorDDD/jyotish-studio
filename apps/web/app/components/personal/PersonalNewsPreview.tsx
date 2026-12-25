'use client';
/** The latest Galaxiora sky stories in the personal cabinet. */
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {portalPath,type PortalLocale} from '../../../lib/brand';
import {isOwn,newsTitle,storyPath,type NewsFeed,type NewsItem} from '../../../lib/news-public';
import styles from './PersonalNewsPreview.module.css';
export default function PersonalNewsPreview({locale}:{locale:PortalLocale}){
 const uk=locale==='uk',[items,setItems]=useState<NewsItem[]>([]),[state,setState]=useState<'loading'|'ready'|'error'>('loading');
 useEffect(()=>{
  const ctl=new AbortController();
  fetch('/api/v1/news/feed?scope=own&sort=latest&limit=4&lang='+locale,{cache:'no-store',credentials:'same-origin',signal:ctl.signal})
   .then(async r=>{if(!r.ok)throw Error('news');return await r.json() as NewsFeed;})
   .then(feed=>{setItems(feed.items.filter(i=>isOwn(i)&&newsTitle(i,locale)));setState('ready');})
   .catch(()=>{if(!ctl.signal.aborted)setState('error');});
  return ()=>ctl.abort();
 },[locale]);
 return <div className={styles.preview} data-testid="personal-news-preview">
  {state==='loading'&&<p role="status">{uk?'Дивимося, що на небі…':'Looking at the sky…'}</p>}
  {state==='error'&&<p role="status">{uk?'Новини тимчасово недоступні.':'News is temporarily unavailable.'}</p>}
  {items.length>0&&<div className={styles.list}>{items.map(i=><article className={styles.story} key={i.id}><Link href={storyPath(i,locale)}>{newsTitle(i,locale)}</Link></article>)}</div>}
  <Link href={portalPath(locale,'news')} className={styles.more}>{uk?'Що зараз на небі':'What is in the sky now'}</Link>
 </div>;
}
