import {Controller,Get,Header,Patch,Body,Param,Query,Req,Inject,UnauthorizedException,ForbiddenException,BadRequestException} from '@nestjs/common';
import {ApiProperty,ApiTags} from '@nestjs/swagger';
import {IsBoolean,IsIn} from 'class-validator';
import type {IncomingMessage} from 'node:http';
import {PrismaService} from './prisma.ts';
import {cookieUser,sameOrigin} from './auth.ts';
import {authorIds,newsEditorIds,setAuthor,setNewsEditor} from './authors.ts';
import {effectiveSubscription} from './account-policy.ts';
import {growthSummary,browserAudience,hourlyAudience} from './growth-observatory.ts';
import {readGrowthPerformance} from './admin-growth-performance.ts';
import {readGa4Realtime} from './admin-ga4-realtime.ts';
import {ownStories} from './own-stories.ts';
import {deskTitles} from './news-desk.ts';
import {VISITOR_METRICS,LAG_METRICS,HOUR_BUCKETS,NEWS_STORY_SECTION} from './visitor-aggregate.ts';
import {ADMIN_ROLE_USE_CASE,ChangeRoleUseCase,RoleChangeError} from './admin-role-application.ts';

export class ChangeUserRoleDto {
 @ApiProperty({type:String,enum:['MEMBER','EXPERT','SUPPORT','ADMIN']})
 @IsIn(['MEMBER','EXPERT','SUPPORT','ADMIN'])
 role!: 'MEMBER'|'EXPERT'|'SUPPORT'|'ADMIN';
}

export class ChangeAuthorDto{
 @ApiProperty({type:Boolean}) @IsBoolean() enabled!:boolean;
}

/** Admin-only operational aggregates. Never returns users' birth data, prompts or video briefs. */
@ApiTags('Admin')
@Controller('api/v1/admin')
export class AdminController {
 constructor(@Inject(PrismaService) private readonly prisma:PrismaService,
  @Inject(ADMIN_ROLE_USE_CASE)private readonly roleChanges:ChangeRoleUseCase){}
 private async requireAdmin(req:IncomingMessage){
  const userId=cookieUser(req);
  if(!userId)throw new UnauthorizedException('Sign in required');
  const user=await this.prisma.user.findUnique({where:{id:userId},select:{role:true}});
  if(!user||user.role!=='ADMIN')throw new ForbiddenException('Administrator role required');
  return userId;
 }

 @Get('users')
 async users(@Req()req:IncomingMessage,@Query('page')rawPage?:string){
  await this.requireAdmin(req);
  const page=rawPage===undefined?1:Number(rawPage);
  if(!Number.isSafeInteger(page)||page<1||page>10000)throw new BadRequestException('Invalid page');
  const [total,rows]=await Promise.all([
   this.prisma.user.count(),
   this.prisma.user.findMany({orderBy:{createdAt:'desc'},skip:(page-1)*50,take:50,
    select:{id:true,email:true,role:true,createdAt:true,subscriptionTier:true,subscriptionEndsAt:true}})
  ]);
  const ids=rows.map(u=>u.id),[authors,newsEditors]=await Promise.all([authorIds(this.prisma,ids),newsEditorIds(this.prisma,ids)]);
  return {page,total,pageSize:50,users:rows.map(u=>({
   author:authors.has(u.id),newsEditor:newsEditors.has(u.id),
   id:u.id,email:u.email,role:u.role,createdAt:u.createdAt,
   subscription:effectiveSubscription(u)
  }))};
 }
 @Get('role-audit')
 async roleAudit(@Req()req:IncomingMessage){
  await this.requireAdmin(req);
  return this.prisma.roleChange.findMany({take:50,orderBy:{createdAt:'desc'},
   select:{id:true,createdAt:true,previousRole:true,newRole:true,
    actor:{select:{email:true}},target:{select:{email:true}}}});
 }
 /** The right to write for the blog. It is separate from the role. */
 @Patch('users/:id/author')
 async changeAuthor(@Param('id')targetId:string,@Body()body:ChangeAuthorDto,@Req()req:IncomingMessage){
  if(!sameOrigin(req))throw new ForbiddenException('Cross-origin role operation denied');
  const actorId=await this.requireAdmin(req);
  if(!/^[0-9a-f-]{36}$/i.test(targetId))throw new BadRequestException('Invalid user id');
  const result=await setAuthor(this.prisma,actorId,targetId,body.enabled);
  if(!result)throw new BadRequestException('User not found');
  return result;
 }
 /** The right to write news and send them to the administrator. */
 @Patch('users/:id/news-editor')
 async changeNewsEditor(@Param('id')targetId:string,@Body()body:ChangeAuthorDto,@Req()req:IncomingMessage){
  if(!sameOrigin(req))throw new ForbiddenException('Cross-origin role operation denied');
  const actorId=await this.requireAdmin(req);
  if(!/^[0-9a-f-]{36}$/i.test(targetId))throw new BadRequestException('Invalid user id');
  const result=await setNewsEditor(this.prisma,actorId,targetId,body.enabled);
  if(!result)throw new BadRequestException('User not found');
  return result;
 }
 @Patch('users/:id/role')
 async changeRole(@Param('id')targetId:string,@Body()body:ChangeUserRoleDto,@Req()req:IncomingMessage){
  if(!sameOrigin(req))throw new ForbiddenException('Cross-origin role operation denied');
  const actorId=await this.requireAdmin(req);
  try{return await this.roleChanges.execute(actorId,targetId,body.role);}
  catch(error){
   if(error instanceof RoleChangeError){
    if(error.code==='invalid_id'||error.code==='target_missing')throw new BadRequestException(error.message);
    throw new ForbiddenException(error.message);
   }
   throw error;
  }
 }

 /** Only explicit expert submissions are visible to staff.
  * Old owner-private questions are excluded by expertSubmittedAt:null. */
 @Get('expert-requests')
 async expertRequests(@Req()req:IncomingMessage){
  await this.requireAdmin(req);
  const [unread,total,items]=await Promise.all([
   this.prisma.tarotQuestion.count({where:{expertSubmittedAt:{not:null},expertReviewedAt:null}}),
   this.prisma.tarotQuestion.count({where:{expertSubmittedAt:{not:null}}}),
   this.prisma.tarotQuestion.findMany({where:{expertSubmittedAt:{not:null}},
    take:100,orderBy:{expertSubmittedAt:'desc'},
    select:{id:true,createdAt:true,expertSubmittedAt:true,expertReviewedAt:true,
     topic:true,question:true,context:true,timeframe:true,
     user:{select:{email:true}}}})
  ]);
  return {unread,total,items};
 }
 @Patch('expert-requests/:id/review')
 async reviewExpertRequest(@Param('id')id:string,@Req()req:IncomingMessage){
  if(!sameOrigin(req))throw new ForbiddenException('Cross-origin review denied');
  await this.requireAdmin(req);
  const changed=await this.prisma.tarotQuestion.updateMany({
   where:{id,expertSubmittedAt:{not:null},expertReviewedAt:null},
   data:{expertReviewedAt:new Date()}
  });
  if(changed.count!==1)throw new BadRequestException('Request not found or already reviewed');
  return {reviewed:true};
 }
 @Get('orders')
 async orders(@Req()req:IncomingMessage){
  await this.requireAdmin(req);
  // Admin can monitor the complete order state without exposing private briefing text on overview.
  return this.prisma.readingOrder.findMany({take:100,orderBy:{createdAt:'desc'},select:{
    id:true,createdAt:true,updatedAt:true,status:true,offerCode:true,currency:true,amountMinor:true,
    paymentVerifiedAt:true,expertId:true,customerId:true,completedAt:true,
    question:true,context:true,deliveryFileKey:true
  }});
 }
 /** No browser-side GA4 key: Data API permission is checked server-side,
  * after this existing admin auth gate. Not a count of registered accounts. */
 @Get('traffic/realtime') @Header('Cache-Control','private,no-store')
 async trafficRealtime(@Req()req:IncomingMessage){
  await this.requireAdmin(req);
  return readGa4Realtime();
 }
 @Get('traffic/growth-performance') @Header('Cache-Control','private,no-store')
 async growthPerformance(@Req()req:IncomingMessage,@Query('days')rawDays?:string){
  await this.requireAdmin(req);
  const days=rawDays===undefined?7:Number(rawDays);
  if(days!==7&&days!==30)throw new BadRequestException('days must be 7 or 30');
  return readGrowthPerformance(days);
 }
 @Get('traffic/visitor-analytics') @Header('Cache-Control','private,no-store')
 async visitorAnalytics(@Req()req:IncomingMessage,@Query('days')rawDays?:string){
  await this.requireAdmin(req);
  const days=rawDays===undefined?7:Number(rawDays);
  if(days!==7&&days!==30)throw new BadRequestException('days must be 7 or 30');
  const now=new Date(),today=new Date(now);today.setUTCHours(0,0,0,0);
  const since=new Date(today);since.setUTCDate(today.getUTCDate()-(days-1));
  const rows=await this.prisma.visitorAggregate.findMany({
   where:{day:{gte:since,lte:today}},select:{day:true,section:true,metric:true,count:true}
  });
  const firstBrowser=await this.prisma.visitorAggregate.findFirst({where:{metric:'browser_view'},orderBy:{day:'asc'},select:{day:true}});
  const comparisonStart=new Date(today);comparisonStart.setUTCDate(today.getUTCDate()-days*2);
  const browserRows=await this.prisma.visitorAggregate.findMany({where:{day:{gte:comparisonStart,lte:today},metric:{in:['browser_view','browser_interaction','browser_day_first','browser_day_next','browser_day_return','tool_start','tool_success','tool_failure','tool_auth_required','tool_export_intent','browser_internal_click','browser_entry','browser_navigation','browser_other_view','browser_news_navigation','browser_news_tool',...LAG_METRICS,...HOUR_BUCKETS]}},select:{day:true,section:true,metric:true,count:true}});
  const observatory={...growthSummary(browserRows,days,today,firstBrowser?.day??null),audience:browserAudience(browserRows,today,days),hourly:hourlyAudience(browserRows,now)};
  const totals=Object.fromEntries(VISITOR_METRICS.map(m=>[m,0])) as Record<string,number>;
  const sources=Object.fromEntries(
   ['google','other_search','social','partner_tag','other_referral','internal','unknown'].map(k=>[k,0])
  ) as Record<string,number>;
  const bySection:Record<string,number>={};
  const daily=new Map<string,number>();
  // The same counters for the current UTC day only.
  const todayKey=today.toISOString().slice(0,10),current={totals:{} as Record<string,number>,bySection:{} as Record<string,number>,bySource:{} as Record<string,number>};
  for(let i=0;i<days;i++){
   const date=new Date(since);date.setUTCDate(since.getUTCDate()+i);
   daily.set(date.toISOString().slice(0,10),0);
  }
  for(const row of rows){
   if(row.metric in totals)totals[row.metric]+=row.count;
   if(row.day.toISOString().slice(0,10)===todayKey){
    if(row.metric in totals)current.totals[row.metric]=(current.totals[row.metric]||0)+row.count;
    if(row.metric==='public_html_request')current.bySection[row.section]=(current.bySection[row.section]||0)+row.count;
    if(row.metric.startsWith('ref_'))current.bySource[row.metric.slice(4)]=(current.bySource[row.metric.slice(4)]||0)+row.count;
   }
   if(row.metric==='public_html_request'){
    bySection[row.section]=(bySection[row.section]||0)+row.count;
    const key=row.day.toISOString().slice(0,10);
    if(daily.has(key))daily.set(key,(daily.get(key)||0)+row.count);
   }
   if(row.metric.startsWith('ref_')){
    const channel=row.metric.slice(4);
    if(channel in sources)sources[channel]+=row.count;
   }
  }
  // A source row is a separate counter for the same request, NOT more traffic.
  // Old anonymous hits predate attribution and are explicitly unclassified.
  const attributed=Object.values(sources).reduce((a,b)=>a+b,0);
  const requests=totals.public_html_request||0;
  // Reads of single stories: the public eight-character key and a count, nothing about the reader.
  const reads=new Map<string,{count:number;today:number}>();
  for(const row of rows)if(row.section===NEWS_STORY_SECTION&&/^[0-9a-f]{8}$/.test(row.metric)){
   const r=reads.get(row.metric)||{count:0,today:0};r.count+=row.count;if(row.day.toISOString().slice(0,10)===todayKey)r.today+=row.count;reads.set(row.metric,r);
  }
  const top=[...reads].sort((a,b)=>b[1].count-a[1].count).slice(0,20),own=top.length?new Map([...await ownStories(),...await deskTitles(this.prisma)]):new Map<string,{uk:string;en:string}>();
  const older=top.filter(([key])=>!own.has(key)),found=older.length?await this.prisma.newsArticle.findMany({where:{OR:older.map(([key])=>({id:{startsWith:key}}))},select:{id:true,title:true,titleUk:true,titleEn:true}}):[];
  const stories=top.map(([key,r])=>{const o=own.get(key),f=found.find(x=>x.id.startsWith(key));return {key,...r,uk:o?.uk||f?.titleUk||f?.title||key,en:o?.en||f?.titleEn||f?.title||key};});
  return {status:'ok',source:'server_aggregate',period:'last_'+days+'_utc_dates',
   days,generatedAt:new Date().toISOString(),totals,bySection,today:current,observatory,stories,
   daily:Array.from(daily,([date,count])=>({date,count})),
   bySource:sources,sourceAttributionCount:attributed,
   unattributedHistoricCount:Math.max(0,requests-attributed),
   caveat:'Anonymous HTML request candidates, not unique visitors, users or GA4 sessions. Referrer/UTM category is approximate and begins only after this release. Automatic API operations are not verified human conversions. No raw source, IP, URL, user identifiers or birth details retained.'};
 }
 @Get('overview') @Header('Cache-Control','private,no-store')
 async overview(@Req()req:IncomingMessage){
  await this.requireAdmin(req);
  const now=new Date(),start=new Date(now.getTime()-30*24*60*60*1000);
  const weekStart=new Date(now.getTime()-7*24*60*60*1000);
  const utcToday=new Date(now);utcToday.setUTCHours(0,0,0,0);
  const accountDays=(days:number)=>new Date(utcToday.getTime()-days*86400000);
  const [users,charts,orders,usage,providers,subscribers,unpaidDrafts,tarotReadings,expertRequestsUnread,newUsers7d,newCharts7d,newOrders7d,editorialPipeline,accountsToday,accounts7,accounts30,newsToReview]=await Promise.all([
   this.prisma.user.count(),
   this.prisma.chart.count(),
   this.prisma.readingOrder.groupBy({by:['status'],_count:{_all:true}}),
   this.prisma.aiUsage.aggregate({
    where:{createdAt:{gte:start}},
    _count:{_all:true,totalTokens:true},
    _sum:{promptTokens:true,completionTokens:true,totalTokens:true,costUsd:true}
   }),
   this.prisma.aiUsage.groupBy({
    by:['provider','model'],where:{createdAt:{gte:start}},
    _count:{_all:true,totalTokens:true},_sum:{promptTokens:true,completionTokens:true,totalTokens:true,costUsd:true}
   }),
   this.prisma.user.count({where:{subscriptionTier:'PREMIUM',subscriptionEndsAt:{gt:new Date()}}}),
   this.prisma.readingDraft.count({where:{expiresAt:{gt:new Date()}}}),
   this.prisma.tarotReading.count({where:{spread:{not:'daily'}}}),
   this.prisma.tarotQuestion.count({where:{expertSubmittedAt:{not:null},expertReviewedAt:null}}),
   this.prisma.user.count({where:{createdAt:{gte:weekStart}}}),
   this.prisma.chart.count({where:{createdAt:{gte:weekStart}}}),
   this.prisma.readingOrder.count({where:{createdAt:{gte:weekStart}}}),
   this.prisma.editorialEntry.groupBy({by:['status'],_count:{_all:true}}),
   this.prisma.user.count({where:{createdAt:{gte:utcToday,lte:now}}}),
   this.prisma.user.count({where:{createdAt:{gte:accountDays(7),lt:utcToday}}}),
   this.prisma.user.count({where:{createdAt:{gte:accountDays(30),lt:utcToday}}}),
   this.prisma.newsDeskStory.count({where:{status:'REVIEW'}})
  ]);
  return {
   generatedAt:now.toISOString(),windowDays:30,users,charts,subscribers,freeMembers:users-subscribers,
   newUsers7d,newCharts7d,newOrders7d,accountActivity:{date:utcToday.toISOString().slice(0,10),today:accountsToday,days7:accounts7,days30:accounts30},
   editorialPipeline:editorialPipeline.map(e=>({status:e.status,count:e._count._all})),newsToReview,unpaidDrafts,tarotReadings,expertRequestsUnread,
   orders:orders.map(row=>({status:row.status,count:row._count._all})),
   ai:{
    requests:usage._count._all,
    requestsWithTokenUsage:usage._count.totalTokens,
    promptTokensReported:usage._sum.promptTokens??0,
    completionTokensReported:usage._sum.completionTokens??0,
    totalTokensReported:usage._sum.totalTokens??0,
    // Not all providers report tokens or price: zero is NOT an accurate cost estimate.
    costUsdReported:usage._sum.costUsd,
    byProvider:providers.map(row=>({
     provider:row.provider,model:row.model,requests:row._count._all,
     requestsWithTokenUsage:row._count.totalTokens,
     promptTokensReported:row._sum.promptTokens??0,
     completionTokensReported:row._sum.completionTokens??0,
     totalTokensReported:row._sum.totalTokens??0,
     costUsdReported:row._sum.costUsd
    }))
   }
  };
 }
}
Reflect.defineMetadata('design:paramtypes',[Object],AdminController.prototype,'trafficRealtime');
Reflect.defineMetadata('design:paramtypes',[Object],AdminController.prototype,'overview');
Reflect.defineMetadata('design:paramtypes',[Object],AdminController.prototype,'orders');
Reflect.defineMetadata('design:paramtypes',[Object,String],AdminController.prototype,'users');
Reflect.defineMetadata('design:paramtypes',[Object],AdminController.prototype,'roleAudit');
Reflect.defineMetadata('design:paramtypes',[String,ChangeUserRoleDto,Object],AdminController.prototype,'changeRole');
Reflect.defineMetadata('design:paramtypes',[String,ChangeAuthorDto,Object],AdminController.prototype,'changeAuthor');
Reflect.defineMetadata('design:paramtypes',[String,ChangeAuthorDto,Object],AdminController.prototype,'changeNewsEditor');

Reflect.defineMetadata('design:paramtypes',[Object],AdminController.prototype,'expertRequests');
Reflect.defineMetadata('design:paramtypes',[String,Object],AdminController.prototype,'reviewExpertRequest');

Reflect.defineMetadata('design:paramtypes',[Object],AdminController.prototype,'visitorAnalytics');

Reflect.defineMetadata('design:paramtypes',[Object,String],AdminController.prototype,'growthPerformance');
