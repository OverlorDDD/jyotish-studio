/** Deterministic provider fixtures -> actual worker -> disposable PostgreSQL.
 * No provider call, no production credentials, no scheduler. */
import assert from 'node:assert/strict';
import {PrismaClient} from '@prisma/client';
import {refreshReferences,runtimeReferenceSources,fetchYouTubeEvidence,verifiedVideoThumbnail,publicReferences} from '../apps/api/src/news-reference.ts';
import {FORUM_RULES,parseForumLinks} from '../apps/api/src/news/forum-links.ts';
if(process.env.CI!=='true'||process.env.NEWS_INGESTION_ENABLED!=='0'||new URL(process.env.DATABASE_URL||'').pathname!=='/news4_acceptance'||process.env.NEWS_YOUTUBE_API_KEY!=='fixture_key_not_a_real_credential')throw Error('Disposable CI DB only');
const db=new PrismaClient(),now=new Date(),at=new Date(+now-2*3600000),older=new Date(+now-2*86400000);
const titles={jyotish:'Vedic astrology basics for beginners',astrology:'Astrology birth chart interpretation for beginners',tarot:'Tarot card symbolism and spread practice',yoga:'Gentle yoga practice for beginners',meditation:'Guided meditation and concentration practice',vedic:'Bhagavad Gita and Vedanta philosophy explained','self-development':'Building healthy habits and personal growth',astronomy:'Astronomy and telescope observations for beginners'};
const questionTitles={concentration:'How can concentration during meditation improve?',gita:'How can I study the Gita verses?',jyotish:'What is the principle of Vedic astrology chart interpretation?',yoga:'How to learn yoga posture?',flexibility:'How to improve flexibility with gymnastics?',observing:'How to observe the night sky through a telescope?'};
const sources=runtimeReferenceSources(),videos=sources.filter(s=>s.format==='video'),forums=sources.filter(s=>s.format==='forum');
assert.equal(videos.length,8);assert.equal(forums.length,6);assert.equal(new Set(videos.map(s=>s.topic)).size,8);
const videoId=(i)=>String(i+1).padStart(11,'0');
const sampleId=videoId(0);
for(const url of ['https://evil.example/vi/'+sampleId+'/mqdefault.jpg','http://i.ytimg.com/vi/'+sampleId+'/mqdefault.jpg','https://i.ytimg.com/vi/99999999999/mqdefault.jpg','https://i.ytimg.com/vi/'+sampleId+'/mqdefault.jpg?tracking=1'])assert.equal(verifiedVideoThumbnail({medium:{url}},sampleId),null);
assert.equal(verifiedVideoThumbnail({medium:{url:'https://i.ytimg.com/vi/'+sampleId+'/mqdefault.jpg'}},sampleId),'https://i.ytimg.com/vi/'+sampleId+'/mqdefault.jpg');
const forumId=(i)=>100000+i;
try{
 await db.newsReference.deleteMany();
 await db.newsSourceState.deleteMany();
 await db.newsIngestionLease.deleteMany();
 const fetcher=async(source,when)=>{
  if(source.format==='video'){
   const n=videos.findIndex(s=>s.key===source.key),id=videoId(n),privateId=videoId(n+100),foreignId=videoId(n+200);
   const row=(x,status,channelId)=>({id:x,snippet:{channelId,title:titles[source.topic],publishedAt:at.toISOString(),liveBroadcastContent:'none',thumbnails:{medium:{url:'https://i.ytimg.com/vi/'+x+'/mqdefault.jpg'}}},status:{privacyStatus:status,uploadStatus:'processed'}});
   const read=async(method)=>method==='channels'?{items:[{id:source.id,contentDetails:{relatedPlaylists:{uploads:'UU'+source.id.slice(2)}}}]}:method==='playlistItems'?{items:[id,privateId,foreignId,id].map(videoId=>({contentDetails:{videoId}}))}:{items:[row(id,'public',source.id),row(privateId,'private',source.id),row(foreignId,'public','UC'+'x'.repeat(22))]};
   const result=await fetchYouTubeEvidence(source,when,process.env.NEWS_YOUTUBE_API_KEY,read);
   assert.equal(result.rows.length,1,source.key);assert.equal(result.rows[0].thumbnailUrl,'https://i.ytimg.com/vi/'+id+'/mqdefault.jpg');return result.rows;
  }
  const rule=FORUM_RULES.find(r=>r.key===source.id),id=forumId(FORUM_RULES.indexOf(rule));
  const item={question_id:id,title:questionTitles[rule.key],link:'https://'+rule.site+'.stackexchange.com/questions/'+id+'/fixture',creation_date:Math.floor(+at/1000),is_answered:true,tags:[rule.tag],body:'NOT_PUBLIC_BODY',owner:{display_name:'NOT_PUBLIC_USER'}};
  const rows=parseForumLinks({items:[item,{...item,question_id:id+100,link:'https://evil.example/questions/'+(id+100)}],quota_remaining:100},source,when);
  assert.equal(rows.length,1,source.key);return rows;
 };
 for(let i=0;i<forums.length;i++)await refreshReferences(db,now,fetcher);
 const all=await publicReferences(db,undefined,now);
 assert.equal(all.filter(x=>x.format==='video').length,8);assert.equal(all.filter(x=>x.format==='forum').length,6);
 assert.ok(!JSON.stringify(all).includes('NOT_PUBLIC_'));
 assert.equal(new Set(all.map(x=>x.id)).size,14);
 assert.ok(all.filter(x=>x.format==='video').every(x=>x.thumbnailUrl?.startsWith('https://i.ytimg.com/vi/')));
 assert.ok(all.filter(x=>x.format!=='video').every(x=>!('thumbnailUrl' in x)));
 const first=await db.newsReference.findFirstOrThrow({where:{format:'video',topic:'yoga'}});
 await db.newsReference.createMany({data:[{...first,id:'video:99999999999',url:'https://www.youtube.com/watch?v=99999999999',expiresAt:new Date(+now-1)},{...first,id:'video:88888888888',sourceKey:'scd30-video:disabled-fixture',url:'https://www.youtube.com/watch?v=88888888888'}]});
 const visible=await publicReferences(db,'yoga',now);
 assert.ok(visible.some(x=>x.id===first.id));assert.ok(!visible.some(x=>/99999999999|88888888888/.test(x.id)));
 const article=(id,url,source,title,titleUk,score)=>({id,urlHash:id,url,source,title,titleEn:title,titleUk,language:'en',topic:'yoga',tags:['yoga'],score,publishedAt:older,publishedAccuracy:'published',status:'PUBLISHED'});
 await db.newsArticle.createMany({data:[article('aaaaaaaa-news4-primary','https://www.yogabasics.com/news4-fixture','Yoga Basics','Yoga posture fundamentals and breathing exercises','Основи поз йоги та дихальних вправ',10),article('bbbbbbbb-news4-reserve','https://independent.example/news4-fixture','Independent Yoga Journal','Independent yoga philosophy and movement practice','Незалежний огляд філософії йоги та рухової практики',999)]});
 console.log('PASS: NEWS4_WORKER_POSTGRES_FIXTURE_8_VIDEO_6_FORUM');
}finally{await db.$disconnect();}
