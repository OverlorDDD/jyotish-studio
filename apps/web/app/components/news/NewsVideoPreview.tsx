'use client';
import {useState} from 'react';
import {validReference,type NewsReference,type NewsLocale} from '../../../lib/news-public';
import styles from './News.module.css';

function thumbnail(video:NewsReference){
 if(video.format!=='video'||!validReference(video)||!video.thumbnailUrl)return null;
 try{
  const id=new URL(video.url).searchParams.get('v')||'',u=new URL(video.thumbnailUrl);
  if(u.protocol==='https:'&&u.hostname==='i.ytimg.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&new RegExp('^/vi(?:_webp)?/'+id+'/(?:default|mqdefault|hqdefault|sddefault|maxresdefault)\\.(?:jpg|webp)$').test(u.pathname))return video.thumbnailUrl;
 }catch{}
 return null;
}
export default function NewsVideoPreview({video,locale}:{video:NewsReference;locale:NewsLocale}){
 const src=thumbnail(video),[failed,setFailed]=useState<string|null>(null);
 return <a href={video.url} target="_blank" rel="noopener noreferrer" className={styles.videoPreview} aria-label={(locale==='uk'?'Дивитися на YouTube: ':'Watch on YouTube: ')+video.title}>
  <span className={styles.videoPreviewFallback} aria-hidden="true">▶</span>
  {src&&failed!==src&&<img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(src)}/>}
 </a>;
}
