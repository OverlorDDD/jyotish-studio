/** Read-only SCD operator report. Use the active API environment. */
import {existsSync} from 'node:fs';
import {PrismaClient} from '@prisma/client';
import {discoverySnapshot} from '../apps/api/src/news-smart-discovery.ts';
import {selectedNewsSources} from '../apps/api/src/news-sources.ts';
if(existsSync('.env'))process.loadEnvFile('.env');
const db=new PrismaClient();
try{
 const snapshot=await discoverySnapshot(db);
 console.log('SCD_REPORT '+JSON.stringify(snapshot));
 for(const source of selectedNewsSources().rss){
  const last=await db.newsSourceScan.findFirst({where:{sourceKey:source.key},orderBy:{createdAt:'desc'},select:{status:true,candidates:true,accepted:true,duplicates:true,rejected:true,createdAt:true,rejectionReasons:true,failure:true}});
  console.log('SCD_SOURCE '+JSON.stringify({key:source.key,topic:source.hint,last}));
 }
 console.log('PASS: SCD_READ_ONLY_REPORT');
}finally{await db.$disconnect();}
