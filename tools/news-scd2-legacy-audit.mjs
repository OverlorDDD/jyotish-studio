/** Read-only legacy audit. Never changes dates, translations, quota or DB. */
import {existsSync} from 'node:fs';
import {PrismaClient} from '@prisma/client';
import {isAstrologicalYogaTitle,timeSensitiveTitle,scdEligibleDate,smartEvergreen,publisherThumbUrl,SCD_EVERGREEN_TAG} from '../apps/api/src/news-domain.ts';
import {RSS_SOURCES} from '../apps/api/src/news-sources.ts';
if(existsSync('.env'))process.loadEnvFile('.env');
const db=new PrismaClient(),now=Date.now(),counts={rows:0,astrologicalYoga:0,stale:0,eligibleLegacyEvergreen:0,genericImage:0},repeated=new Map(),taxonomy=[];
try{
 let cursor;
 for(;;){
  const rows=await db.newsArticle.findMany({where:{status:'PUBLISHED',NOT:{source:{startsWith:'Galaxiora'}}},take:200,orderBy:{id:'asc'},...(cursor?{cursor:{id:cursor},skip:1}:{}),select:{id:true,title:true,url:true,source:true,language:true,topic:true,tags:true,publishedAt:true,publishedAccuracy:true,discoveredAt:true,imageUrl:true,imageLicense:true,feedDescription:true}});
  if(!rows.length)break;
  for(const row of rows){
   counts.rows++;
   const candidate={...row,description:row.feedDescription||'',hint:row.topic,curatedSource:RSS_SOURCES.some(s=>s.name===row.source)};
   const report=(kind)=>console.log('LEGACY '+JSON.stringify({kind,id:row.id,title:row.title,topic:row.topic,source:row.source,publishedAt:row.publishedAt}));
   if(row.topic==='yoga'&&isAstrologicalYogaTitle(row.title)){counts.astrologicalYoga++;report('RECLASSIFY_JYOTISH');taxonomy.push({id:row.id,title:row.title,oldTopic:'yoga',newTopic:'jyotish',oldTags:row.tags,newTags:[...new Set(['jyotish',...row.tags.filter(t=>t!=='yoga'&&t!=='jyotish')])]});}
   if(timeSensitiveTitle(row.title)&&!scdEligibleDate(candidate,now)){counts.stale++;report('EXCLUDE_FROM_LATEST');}
   if(!row.tags.includes(SCD_EVERGREEN_TAG)&&smartEvergreen(candidate,now)){counts.eligibleLegacyEvergreen++;report('EVERGREEN_CANDIDATE_KEEP_ORIGINAL_INSERT_DATE');}
   if(row.imageUrl&&!publisherThumbUrl(row.imageUrl)){counts.genericImage++;report('GENERIC_IMAGE');}
   if(row.imageUrl&&!row.imageLicense&&publisherThumbUrl(row.imageUrl)){const url=new URL(row.imageUrl),key=url.hostname+url.pathname;const ids=repeated.get(key)||[];ids.push(row.id);repeated.set(key,ids);}
  }
  cursor=rows.at(-1).id;
  if(rows.length<200)break;
 }
 for(const [key,ids] of repeated)if(ids.length>=3)console.log('REPEATED_IMAGE '+JSON.stringify({key,count:ids.length,ids}));
 console.log('LEGACY_TAXONOMY_PLAN '+JSON.stringify(taxonomy));
 console.log('LEGACY_COUNTS '+JSON.stringify(counts));
 console.log('PASS: SCD2_LEGACY_READ_ONLY');
}finally{await db.$disconnect();}
