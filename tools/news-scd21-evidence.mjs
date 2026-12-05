/** SCD21 live DB evidence. Reads only. Output excludes secrets and article bodies. */
import {PrismaClient} from '@prisma/client';
import {readFileSync,writeFileSync} from 'node:fs';
import {discoverySnapshot} from '../apps/api/src/news-smart-discovery.ts';
import {publicCoverageSnapshot} from '../apps/api/src/news-public-coverage.ts';
import {selectedNewsSources} from '../apps/api/src/news-sources.ts';
if(process.argv.includes('--runtime-env'))Object.assign(process.env,JSON.parse(readFileSync(0,'utf8')));
const i=process.argv.indexOf('--out'),output=i>=0?process.argv[i+1]:null;
if(!output||!process.env.DATABASE_URL)throw Error('Missing output path or active runtime database configuration');
const db=new PrismaClient(),now=new Date(),DAY=86400000,cut=new Date(now.getTime()-30*DAY);
try{
 await db.$transaction(async tx=>{
 await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');
 const mode=await tx.$queryRawUnsafe('SHOW transaction_read_only');
 if(mode[0]?.transaction_read_only!=='on')throw Error('PostgreSQL read-only transaction not confirmed');
 console.log('PASS: POSTGRES_TRANSACTION_READ_ONLY');
 const raw=await discoverySnapshot(tx,now),visible=await publicCoverageSnapshot(tx,now,raw.quota);
 const count=await tx.newsSourceScan.count({where:{createdAt:{gte:cut,lte:now}}});
 const stats=Object.create(null),newBucket=()=>({attempts:0,candidates:0,accepted:0,duplicates:0,rejected:0,errors:0,byStatus:Object.create(null),reasons:Object.create(null)});
 let cursor,seen=0;const cap=50000;
 while(seen<cap){
  const rows=await tx.newsSourceScan.findMany({where:{createdAt:{gte:cut,lte:now}},
   orderBy:[{createdAt:'desc'},{id:'desc'}],take:Math.min(500,cap-seen),...(cursor?{cursor:{id:cursor},skip:1}:{}),
   select:{id:true,sourceKey:true,createdAt:true,status:true,candidates:true,accepted:true,duplicates:true,rejected:true,errors:true,rejectionReasons:true}});
  if(!rows.length)break;
  for(const r of rows){
   const b=stats[r.sourceKey]??={lastScanAt:r.createdAt.toISOString(),windows:{'24h':newBucket(),'7d':newBucket(),'30d':newBucket()}};
   const age=now.getTime()-r.createdAt.getTime();
   for(const [window,days] of [['24h',1],['7d',7],['30d',30]]){if(age>days*DAY)continue;const t=b.windows[window];t.attempts++;for(const k of ['candidates','accepted','duplicates','rejected','errors'])t[k]+=r[k];t.byStatus[r.status]=(t.byStatus[r.status]??0)+1;
    if(r.rejectionReasons&&typeof r.rejectionReasons==='object'&&!Array.isArray(r.rejectionReasons))for(const [k,v] of Object.entries(r.rejectionReasons))if(/^[a-z0-9_]{1,80}$/.test(k)&&Number.isInteger(v)&&v>=0)t.reasons[k]=(t.reasons[k]??0)+v;
   }
  }
  seen+=rows.length;cursor=rows.at(-1).id;if(rows.length<500)break;
 }
 const selected=selectedNewsSources();
 const configured=[...selected.rss.map(s=>({key:s.key,topic:s.hint,source:s.name})),...selected.gdelt.map(([key,_q,topic])=>({key:'gdelt-'+key,topic,source:'GDELT'}))];
 const report={version:1,generatedAt:now.toISOString(),visible,raw,sourceScans:{count,scanned:seen,truncated:seen<count,scope:'scan counters attributed to source jobs, not proven per-topic publication or exact funnel cohorts',configured,stats}};
 writeFileSync(output,JSON.stringify(report,null,2)+'\n',{mode:0o600});
 console.log('SCD21_COVERAGE '+JSON.stringify(Object.fromEntries(Object.entries(visible.categories).map(([k,v])=>[k,{freshUk:v.freshUk,freshEn:v.freshEn,freshBoth:v.freshBoth,evergreen:v.evergreen,pending:v.pendingTranslation,deficit:v.freshDeficit}]))));
 console.log('SCD21_SCAN_HISTORY '+JSON.stringify({count,scanned:seen,truncated:seen<count}));
 },{maxWait:10000,timeout:180000});
 console.log('PASS: SCD21_DB_EVIDENCE_READ_ONLY');
}finally{await db.$disconnect();}
