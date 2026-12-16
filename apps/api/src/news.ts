import {BadRequestException,Body,ConflictException,Controller,Delete,Get,Header,HttpException,Inject,NotFoundException,Param,Patch,Post,Put,Query,Req,UnauthorizedException,ForbiddenException,ServiceUnavailableException} from '@nestjs/common';
import {ApiTags} from '@nestjs/swagger';
import {ArrayMaxSize,IsArray,IsBoolean,IsIn} from 'class-validator';
import type {IncomingMessage} from 'node:http';
import {PrismaService} from './prisma.ts';
import {cookieUser,sameOrigin} from './auth.ts';
import {TOPICS,TOPIC_LABELS,INTEREST_TAGS,EXTRA_INTEREST_LABELS,rank,diversify,safeImageUrl,publisherThumbUrl,timeSensitiveTitle,kyivNewsDayStart} from './news-domain.ts';
import {skyEventFromTags} from './news-astronomy.ts';
import {rubricData,rubricFromTags,validRubricKey,type RubricKind} from './news-rubrics.ts';
import {NEWS_STORY_SECTION} from './visitor-aggregate.ts';
import {NewsIngestionService,newsIngestionEnabled} from './news-ingestion.ts';
import {newsOperationalHealth} from './news-operational.ts';
import {headlineDebtSummary} from './news-headline-backlog.ts';
import {excerptSource,teaserLocaleReady} from './news-teaser-nmt.ts';
import {newsScopeApproved,newsTranslationScope} from './news-translation.ts';
import {publicTitleForLocale} from './news-localization.ts';
import {rankPersonalNews} from './news-relevance.ts';
import {newsQualitySnapshot} from './news-quality.ts';
import {createKeyedHourlyLimiter} from './ai.ts';
import {selectedNewsSources,smartDiscoveryEnabled,sourceKindFor,editorialSourceTier} from './news-sources.ts';
import {discoverySnapshot} from './news-smart-discovery.ts';
import {PUBLIC_SELECT,portalDate,portalEligible,loadPublicNewsCandidates,compareLatestPortalRows,isArchiveImport,selectPublicNewsRows,balancePortalTopics,loadBalancedPublicNewsCandidates,editorialPortalOrder} from './news-portal-policy.ts';
import {continuousNewsEnabled,continuousSnapshot} from './news-continuous.ts';
import {publicReferences,runtimeReferenceSources} from './news-reference.ts';
import {publicCoverageSnapshot} from './news-public-coverage.ts';
import {publicVerdictVisible,storedVerdictVisible,type PublishedVerdict} from './news/publication.ts';
import {shadowPoolSnapshot} from './news/shadow-store.ts';
import {semanticRecoverySnapshot} from './news/semantic-recovery.ts';
import {RULESET as SEMANTIC_RULESET} from './news/semantic-taxonomy.mjs';
type PublicRow={url:string;source:string;tags:string[];imageUrl:string|null;imageLicense:string|null;imageLicenseUrl:string|null;publishedAt?:Date;discoveredAt?:Date;title?:string;publishedAccuracy?:string|null}&PublishedVerdict;
/** One public shape for feed and story pages.
 * imageUrl: licensed image that may be shown large.
 * thumbUrl: what may be shown small — licensed image, else the publisher's
 *   own preview (credited, linked to the source, never enlarged).
 * Internal event tags are parsed into `event` and never leak as interests. */
function previewKey(raw:string|null){
 const url=publisherThumbUrl(raw);if(!url)return null;
 const u=new URL(url);return u.hostname.toLowerCase()+u.pathname;
}
export function repeatedPublisherPreviews(rows:readonly PublicRow[]):Set<string>{
 const counts=new Map<string,Set<string>>();
 for(const row of rows){
  if(!row.imageUrl||sourceKindFor(row)==='own')continue;
  const key=previewKey(row.imageUrl);if(!key)continue;
  const distinct=counts.get(key)||new Set<string>();distinct.add(row.url);counts.set(key,distinct);
 }
 return new Set([...counts].filter(([,urls])=>urls.size>=3).map(([key])=>key));
}
export function publicNewsItem<T extends PublicRow>(row:T,repeated:ReadonlySet<string>=new Set()){
 const key=previewKey(row.imageUrl);
 const kind=sourceKindFor(row);
 const licensed=row.imageUrl&&(key||kind==='own')?safeImageUrl(row.imageUrl,row.imageLicenseUrl||row.imageLicense||'',row.source,false):null;
 // Generic path names and repeated unlicensed publisher previews fall back to
 // original topic artwork. A repeated licensed editorial photo is not a logo.
 const preview=!licensed&&kind!=='own'&&key&&!repeated.has(key)?publisherThumbUrl(row.imageUrl):null;
 const {editorialRuleset,editorialSourceKey,editorialKind,editorialValidUntilDay,...publicRow}=row;
 void editorialRuleset;void editorialSourceKey;void editorialValidUntilDay;
 return {...publicRow,portalPublishedAt:isArchiveImport(row)?row.discoveredAt??null:null,
  contentKind:editorialKind==='evergreen'?'evergreen':editorialKind==='event'?'time-sensitive':editorialKind==='news'?'unknown':isArchiveImport(row)?'evergreen':timeSensitiveTitle(row.title||'')?'time-sensitive':'unknown',
  tags:row.tags.filter(t=>(INTEREST_TAGS as readonly string[]).includes(t)),
  imageUrl:licensed,thumbUrl:licensed||preview,imageKind:licensed?'licensed':preview?'publisher':null,
  sourceKind:kind,editorialTier:editorialSourceTier(row),event:kind==='own'?skyEventFromTags(row.tags):null,rubric:kind==='own'?rubricFromTags(row.tags):null};
}
class ModerateDto{@IsIn(['PUBLISHED','HIDDEN'])status!:'PUBLISHED'|'HIDDEN';}
class SourcePolicyDto{@IsIn(['DISCOVERED','BLOCKED','TRUSTED'])status!:'DISCOVERED'|'BLOCKED'|'TRUSTED';}
class NewsVoteDto{@IsIn(['YES','NO'])vote!:'YES'|'NO';}
class NewsSettingDto{@IsBoolean()enabled!:boolean;}
const reactionLimiter=createKeyedHourlyLimiter(150);
class NewsInterestsDto{
 @IsArray() @ArrayMaxSize(12) @IsIn(INTEREST_TAGS,{each:true})
 tags!:string[];
}
@ApiTags('GalaxiNews World')
@Controller('api/v1/news')
export class NewsController {
 constructor(@Inject(PrismaService)private readonly prisma:PrismaService,
  @Inject(NewsIngestionService)private readonly ingestion:NewsIngestionService){}
 private async admin(req:IncomingMessage,mutation=false){
  if(mutation&&!sameOrigin(req))throw new ForbiddenException('Cross-origin update denied');
  const uid=cookieUser(req);if(!uid)throw new UnauthorizedException();
  const user=await this.prisma.user.findUnique({where:{id:uid},select:{role:true}});
  if(user?.role!=='ADMIN')throw new ForbiddenException('Admin only');
 }
 @Get('topics') @Header('Cache-Control','public,max-age=300')
 topics(){return {...TOPIC_LABELS,...EXTRA_INTEREST_LABELS};}
 @Get('references') @Header('Cache-Control','public,no-store')
 async references(@Query('topic') topic='all'){
  if(topic!=='all'&&!(TOPICS as readonly string[]).includes(topic))throw new BadRequestException('Unknown topic');
  return {enabled:continuousNewsEnabled(),items:await publicReferences(this.prisma,topic==='all'?undefined:topic as typeof TOPICS[number])};
 }
 @Get('feed') @Header('Cache-Control','private,no-store')
 async feed(@Query('topic')topic='all',@Query('tag')tag='',@Query('limit')limit='24',
  @Query('page')page='1',@Query('sort')sort='relevance',@Query('tags')tags='',@Query('q')q='',@Req()req:IncomingMessage,@Query('lang')lang='all',@Query('scope')scope='all'){
  if(topic!=='all'&&!TOPICS.includes(topic as typeof TOPICS[number])||
   tag&&!INTEREST_TAGS.includes(tag as typeof INTEREST_TAGS[number]))throw new BadRequestException('Invalid category');
  if(!/^\d{1,2}$/.test(limit)||Number(limit)<1||Number(limit)>48||
   !/^\d{1,3}$/.test(page)||Number(page)<1||Number(page)>20)throw new BadRequestException('Invalid pagination');
  if(!['relevance','latest','personal','balanced','editorial'].includes(sort))throw new BadRequestException('Invalid sort');
  if(!['uk','en','all'].includes(lang))throw new BadRequestException('Invalid news locale');
  if(!['all','portal','own','fresh'].includes(scope))throw new BadRequestException('Invalid scope');
  const selectedTags=tags?tags.split(','):[];
  if(selectedTags.length>INTEREST_TAGS.length||selectedTags.some(x=>!INTEREST_TAGS.includes(x as typeof INTEREST_TAGS[number])))
   throw new BadRequestException('Invalid tags');
  const search=q.trim().replace(/[\u0000-\u001F]/g,' ');
  if(search.length>80)throw new BadRequestException('Search query too long');
  const find=search.length>=2?{OR:[
   {title:{contains:search,mode:'insensitive' as const}},
   {titleUk:{contains:search,mode:'insensitive' as const}},
   {titleEn:{contains:search,mode:'insensitive' as const}},
   {summaryUk:{contains:search,mode:'insensitive' as const}},
   {summaryEn:{contains:search,mode:'insensitive' as const}},
   {feedDescription:{contains:search,mode:'insensitive' as const}},
   {source:{contains:search,mode:'insensitive' as const}}
  ]}:{};
  const uid=sort==='personal'?cookieUser(req):null;
  if(sort==='personal'&&!uid)throw new UnauthorizedException('Sign in for personal recommendations');
  const visibilityNow=Date.now();
  const where={status:'PUBLISHED',...(scope==='fresh'?{publishedAccuracy:'published',publishedAt:{gte:new Date(visibilityNow-86400000),lte:new Date(visibilityNow)}}:{}),...find,...(topic!=='all'?{topic}:{}),...(sort==='personal'?{}:tag?{tags:{has:tag}}:selectedTags.length?{tags:{hasSome:selectedTags}}:{})};
  const articles=(sort==='balanced'||sort==='editorial')&&topic==='all'?await loadBalancedPublicNewsCandidates(this.prisma,where):await loadPublicNewsCandidates(this.prisma,where);
  // Front page: no reading-shop blogs; own: only first-party Galaxiora items.
  const visibleArticles=articles.filter(a=>publicVerdictVisible(a,visibilityNow));
  const scoped=scope==='all'?visibleArticles:visibleArticles.filter(a=>{
   const kind=sourceKindFor(a);
   if(scope==='own')return kind==='own';
   if(scope==='fresh')return kind!=='own'&&!isArchiveImport(a)&&portalEligible(a,visibilityNow);
   return portalEligible(a,visibilityNow);
  });
  const date=(a:typeof articles[number])=>(portalDate(a)||a.publishedAt).getTime();
  const ordered=scoped.map(a=>({...a,relevance:rank(a.score,portalDate(a)||a.publishedAt)}))
   .sort((a,b)=>sort==='latest'||sort==='balanced'?compareLatestPortalRows(a,b,visibilityNow):
    b.relevance-a.relevance||date(b)-date(a)||a.id.localeCompare(b.id));
  let ranked=sort==='relevance'&&topic==='all'&&!tag?diversify(ordered,3):ordered;
  let personalEnabled=sort==='personal';
  if(sort==='personal'&&uid){
   const [profile,history]=await Promise.all([
    this.prisma.personalProfile.findUnique({where:{userId:uid},select:{newsTopics:true,newsPersonalizationEnabled:true}}),
    this.prisma.newsReaction.findMany({where:{userId:uid},orderBy:{updatedAt:'desc'},take:1000,
     select:{articleId:true,vote:true,article:{select:{topic:true,tags:true,title:true,titleUk:true}}}})
   ]);
   const chosen=selectedTags.length?selectedTags:
    (profile?.newsTopics||[]).filter(x=>(INTEREST_TAGS as readonly string[]).includes(x));
   if(profile?.newsPersonalizationEnabled===false){
    personalEnabled=false;
    ranked=diversify(ordered,3); // opt-out: no reaction-driven recommendations
   }else{
    ranked=rankPersonalNews(ordered,chosen,history) as typeof ordered;
   }
  }
  // Reduce duplicated event cards only after ranking, before pagination; never delete source records.
  // Locale eligibility precedes grouping; an untranslated duplicate must
  // not hide an already localized version of the same event.
  // First-party calculated sky articles may be localized by composeSkyArticle
  // on the web even if the stored translation is empty. Use the dedicated
  // own-index endpoint for indexing; do not relax external locale guards.
  ranked=selectPublicNewsRows(ranked,lang);
  if(sort==='balanced'&&topic==='all')ranked=balancePortalTopics(ranked);
  if(sort==='editorial')ranked=editorialPortalOrder(ranked,topic==='all',visibilityNow);
  const kyivStart=kyivNewsDayStart(new Date(visibilityNow)).getTime();
  const freshExternal=ranked.filter(a=>sourceKindFor(a)!=='own'&&!isArchiveImport(a)&&a.publishedAccuracy==='published'&&a.publishedAt.getTime()<=visibilityNow);
  const freshness={publisherDatedToday:freshExternal.filter(a=>a.publishedAt.getTime()>=kyivStart).length,
   publisherDated24h:freshExternal.filter(a=>a.publishedAt.getTime()>=visibilityNow-86400000).length,
   activePublishers24h:new Set(freshExternal.filter(a=>a.publishedAt.getTime()>=visibilityNow-86400000).map(a=>a.source)).size,
   asOf:new Date(visibilityNow).toISOString(),
   archiveAddedToday:ranked.filter(a=>sourceKindFor(a)!=='own'&&isArchiveImport(a)&&a.publishedAccuracy==='published'&&a.discoveredAt.getTime()>=kyivStart&&a.discoveredAt.getTime()<=visibilityNow).length,
   latestExternalPublishedAt:freshExternal.reduce<string|null>((best,a)=>!best||a.publishedAt.getTime()>Date.parse(best)?a.publishedAt.toISOString():best,null),
   scope:'ranked locale-ready candidates before pagination'};
  const size=Number(limit),offset=(Number(page)-1)*size;
  const [lastScan,articleCount]=await Promise.all([
   this.prisma.newsScan.findFirst({orderBy:{createdAt:'desc'},select:{createdAt:true,sources:true,accepted:true,errors:true}}),
   this.prisma.newsArticle.count({where:{status:'PUBLISHED'}})
  ]);
  // Legacy RSS thumbnails are rechecked at serving time, not trusted from old DB rows.
  const repeated=repeatedPublisherPreviews(articles);
  return {items:ranked.slice(offset,offset+size).map(({score,...rest})=>publicNewsItem(rest,repeated)),
   total:ranked.length,articleCount,page:Number(page),limit:size,lastScan,
   personalized:personalEnabled,sort,freshness};
 }
 /** Uncollapsed first-party sitemap index, bounded per request. Locale titles
  * for calculated sky events are composed by the same web code as story pages. */
 @Get('own-index') @Header('Cache-Control','public,max-age=120')
 async ownIndex(@Query('cursor')cursor=''){
  if(cursor&&!/^[a-zA-Z0-9_-]{1,100}$/.test(cursor))throw new BadRequestException('Invalid cursor');
  const rows=await this.prisma.newsArticle.findMany({where:{status:'PUBLISHED',source:{startsWith:'Galaxiora'},...(cursor?{id:{gt:cursor}}:{})},
   take:101,orderBy:{id:'asc'},select:PUBLIC_SELECT});
  const page=rows.slice(0,100);
  return {items:page.filter(a=>sourceKindFor(a)==='own'&&publicVerdictVisible(a)).map(({score,...a})=>publicNewsItem(a)),
   nextCursor:rows.length>100?page[page.length-1].id:null};
 }
 /** Public story page: one published item by the first 8 hex chars of its id,
  * plus same-topic stories. Read-only, no cookies, cacheable. */
 @Get('story/:key') @Header('Cache-Control','public,max-age=120')
 async story(@Param('key')key:string){
  if(!/^[0-9a-f]{8}$/.test(key))throw new BadRequestException('Invalid story key');
  const rows=await this.prisma.newsArticle.findMany({where:{status:'PUBLISHED',id:{startsWith:key}},
   take:2,select:PUBLIC_SELECT});
  if(rows.length!==1||!publicVerdictVisible(rows[0]))throw new NotFoundException('Story unavailable');
  const {score,...row}=rows[0];void score;
  const related=await this.prisma.newsArticle.findMany({where:{status:'PUBLISHED',topic:row.topic,id:{not:row.id}},
   take:40,orderBy:{publishedAt:'desc'},select:PUBLIC_SELECT});
  const items=related.filter(r=>portalEligible(r)&&publicTitleForLocale(r,'uk'))
   .slice(0,6).map(({score:_s,...r})=>publicNewsItem(r));
  return {item:publicNewsItem(row),related:items};
 }
 /** «Найчитаніше за тиждень»: anonymous per-day story read counters (last 7 days).
  * Empty until at least three stories have two or more reads. */
 @Get('popular') @Header('Cache-Control','public,max-age=300')
 async popular(@Query('lang')lang='uk'){
  if(lang!=='uk'&&lang!=='en')throw new BadRequestException('Invalid news locale');
  const since=new Date();since.setUTCHours(0,0,0,0);since.setUTCDate(since.getUTCDate()-6);
  const rows=await this.prisma.visitorAggregate.groupBy({by:['metric'],where:{section:NEWS_STORY_SECTION,day:{gte:since}},
   _sum:{count:true},orderBy:{_sum:{count:'desc'}},take:30});
  const ranked=rows.map(r=>({key:r.metric,reads:r._sum.count||0})).filter(r=>/^[0-9a-f]{8}$/.test(r.key)&&r.reads>=2);
  if(ranked.length<3)return {items:[]};
  const found=await this.prisma.newsArticle.findMany({where:{status:'PUBLISHED',OR:ranked.map(r=>({id:{startsWith:r.key}}))},
   select:PUBLIC_SELECT,take:60});
  const items=ranked.map(r=>found.find(f=>f.id.startsWith(r.key))).filter((x):x is NonNullable<typeof x>=>Boolean(x))
   .filter(a=>publicVerdictVisible(a)&&publicTitleForLocale(a,lang as 'uk'|'en')).slice(0,5).map(({score:_s,...a})=>publicNewsItem(a));
  return {items:items.length>=3?items:[]};
 }
 /** Data behind «Тиждень у небі» / «Небо місяця» pages, recomputed from Swiss Ephemeris. */
 @Get('rubric/:kind/:key') @Header('Cache-Control','public,max-age=1800')
 async rubric(@Param('kind')kind:string,@Param('key')key:string){
  if((kind!=='week'&&kind!=='month')||!validRubricKey(kind as RubricKind,key))throw new BadRequestException('Invalid rubric period');
  try{return await rubricData(kind as RubricKind,key);}
  catch{throw new ServiceUnavailableException('Verified Swiss Ephemeris data unavailable');}
 }
 /** P2: one reversible opinion per article, persisted only by explicit user action. */
 private async reactionOwner(req:IncomingMessage,mutation=false){
  if(mutation&&!sameOrigin(req))throw new ForbiddenException('Cross-origin feedback update denied');
  const uid=cookieUser(req);
  if(!uid)throw new UnauthorizedException('Sign in to synchronize news reactions');
  const exists=await this.prisma.user.findUnique({where:{id:uid},select:{id:true}});
  if(!exists)throw new UnauthorizedException('Session invalid');
  return uid;
 }
 @Get('reactions') @Header('Cache-Control','private,no-store')
 async getReactions(@Req()req:IncomingMessage){
  const userId=await this.reactionOwner(req);
  const [rows,total]=await Promise.all([
   this.prisma.newsReaction.findMany({where:{userId},
    orderBy:{updatedAt:'desc'},take:1000,
    select:{articleId:true,vote:true,updatedAt:true,
     article:{select:{title:true,titleUk:true,titleEn:true,url:true,source:true,topic:true,publishedAt:true}}}}),
   this.prisma.newsReaction.count({where:{userId}})
  ]);
  return {items:rows,total};
 }
 @Put('reactions/:articleId') @Header('Cache-Control','private,no-store')
 async putReaction(@Req()req:IncomingMessage,@Param('articleId')articleId:string,@Body()data:NewsVoteDto){
  const userId=await this.reactionOwner(req,true);
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(articleId))
   throw new BadRequestException('Invalid article identifier');
  if(!['YES','NO'].includes(data?.vote))throw new BadRequestException('Invalid reaction');
  const article=await this.prisma.newsArticle.findFirst({where:{id:articleId,status:'PUBLISHED'},select:PUBLIC_SELECT});
  if(!article||!publicVerdictVisible(article))throw new NotFoundException('Article unavailable');
  const personal=await this.prisma.personalProfile.findUnique({where:{userId},
   select:{newsPersonalizationEnabled:true}});
  if(personal?.newsPersonalizationEnabled===false)
   throw new ConflictException('Enable news personalization before recording reactions');
  if(!reactionLimiter(userId))throw new HttpException('Reaction limit reached; retry later',429);
  const entry=await this.prisma.newsReaction.upsert({
   where:{userId_articleId:{userId,articleId}},
   create:{userId,articleId,vote:data.vote},update:{vote:data.vote},
   select:{articleId:true,vote:true,updatedAt:true}
  });
  return entry;
 }
 @Delete('reactions/:articleId') @Header('Cache-Control','private,no-store')
 async undoReaction(@Req()req:IncomingMessage,@Param('articleId')articleId:string){
  const userId=await this.reactionOwner(req,true);
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(articleId))
   throw new BadRequestException('Invalid article identifier');
  const deleted=await this.prisma.newsReaction.deleteMany({where:{userId,articleId}});
  return {deleted:deleted.count};
 }
 @Delete('reactions') @Header('Cache-Control','private,no-store')
 async clearReactions(@Req()req:IncomingMessage){
  const userId=await this.reactionOwner(req,true);
  const deleted=await this.prisma.newsReaction.deleteMany({where:{userId}});
  return {deleted:deleted.count};
 }


 /** P4: one explicit privacy switch: turning this off stops personal ranking and future votes. */
 @Put('settings') @Header('Cache-Control','private,no-store')
 async saveSettings(@Req()req:IncomingMessage,@Body()data:NewsSettingDto){
  const userId=await this.reactionOwner(req,true);
  if(typeof data?.enabled!=='boolean')throw new BadRequestException('Expected enabled boolean');
  const row=await this.prisma.personalProfile.upsert({
   where:{userId},create:{userId,newsPersonalizationEnabled:data.enabled},
   update:{newsPersonalizationEnabled:data.enabled},
   select:{newsPersonalizationEnabled:true,updatedAt:true}
  });
  return {enabled:row.newsPersonalizationEnabled,updatedAt:row.updatedAt};
 }
 /** P4: export only explicit News interests + reactions, never the Personal journal or birth data. */
 @Get('privacy/export') @Header('Cache-Control','private,no-store')
 async exportNewsData(@Req()req:IncomingMessage){
  const userId=await this.reactionOwner(req);
  const [profile,total,reactions]=await Promise.all([
   this.prisma.personalProfile.findUnique({where:{userId},
    select:{newsTopics:true,newsPersonalizationEnabled:true}}),
   this.prisma.newsReaction.count({where:{userId}}),
   this.prisma.newsReaction.findMany({where:{userId},orderBy:{updatedAt:'desc'},take:10000,
    select:{articleId:true,vote:true,createdAt:true,updatedAt:true,
     article:{select:{title:true,titleUk:true,source:true,url:true,topic:true}}}})
  ]);
  return {format:'galaxiora-news-interests-v1',exportedAt:new Date().toISOString(),
   interests:(profile?.newsTopics||[]).filter(t=>(INTEREST_TAGS as readonly string[]).includes(t)),
   enabled:profile?.newsPersonalizationEnabled!==false,
   reactions,total,complete:reactions.length===total};
 }
 /** P4: deliberately scoped to NEWS settings, retaining Personal charts and unrelated interests. */
 @Delete('privacy/reset') @Header('Cache-Control','private,no-store')
 async resetNewsData(@Req()req:IncomingMessage){
  const userId=await this.reactionOwner(req,true);
  return this.prisma.$transaction(async tx=>{
   const saved=await tx.personalProfile.findUnique({where:{userId},select:{newsTopics:true}});
   const legacy=(saved?.newsTopics||[]).filter(tag=>
    !(INTEREST_TAGS as readonly string[]).includes(tag));
   const deleted=await tx.newsReaction.deleteMany({where:{userId}});
   await tx.personalProfile.upsert({where:{userId},
    create:{userId,newsTopics:legacy,newsPersonalizationEnabled:true},
    update:{newsTopics:legacy,newsPersonalizationEnabled:true}});
   return {deleted:deleted.count,tags:[],enabled:true};
  });
 }

 /** Phase P1: account-scoped interests; public World never requires a login. */
 @Get('interests') @Header('Cache-Control','private,no-store')
 async getInterests(@Req()req:IncomingMessage){
  const userId=cookieUser(req);
  if(!userId)throw new UnauthorizedException('Sign in to synchronize news interests');
  const user=await this.prisma.user.findUnique({where:{id:userId},select:{id:true}});
  if(!user)throw new UnauthorizedException('Session is no longer valid');
  const data=await this.prisma.personalProfile.findUnique({
   where:{userId},select:{newsTopics:true,newsPersonalizationEnabled:true,updatedAt:true}
  });
  return {tags:(data?.newsTopics||[]).filter(tag=>(INTEREST_TAGS as readonly string[]).includes(tag)),
   enabled:data?.newsPersonalizationEnabled!==false,
   updatedAt:data?.updatedAt||null};
 }
 @Put('interests') @Header('Cache-Control','private,no-store')
 async saveInterests(@Req()req:IncomingMessage,@Body()dto:NewsInterestsDto){
  if(!sameOrigin(req))throw new ForbiddenException('Cross-origin news preferences update denied');
  const userId=cookieUser(req);
  if(!userId)throw new UnauthorizedException('Sign in to save news interests');
  const user=await this.prisma.user.findUnique({where:{id:userId},select:{id:true}});
  if(!user)throw new UnauthorizedException('Session is no longer valid');
  if(!Array.isArray(dto?.tags)||dto.tags.length>12||new Set(dto.tags).size!==dto.tags.length||
     dto.tags.some(tag=>!(INTEREST_TAGS as readonly string[]).includes(tag))){
   throw new BadRequestException('Choose up to 12 distinct valid interests');
  }
  // Keep legacy Personal interests such as "academy" instead of silently deleting them.
  const saved=await this.prisma.personalProfile.findUnique({
   where:{userId},select:{newsTopics:true}
  });
  const legacy=(saved?.newsTopics||[]).filter(tag=>!(INTEREST_TAGS as readonly string[]).includes(tag));
  const newsTopics=[...legacy,...dto.tags];
  const result=await this.prisma.personalProfile.upsert({
   where:{userId},create:{userId,newsTopics},update:{newsTopics},
   select:{updatedAt:true}
  });
  return {tags:dto.tags,updatedAt:result.updatedAt};
 }
 @Get('status') @Header('Cache-Control','public,no-store')
 async status(){
  const now=new Date(),since=new Date(+now-86400000);
  const legacyWhere={status:'PUBLISHED',OR:[{editorialRuleset:null},{editorialRuleset:{not:SEMANTIC_RULESET}}]};
  const confirmedExternal={...legacyWhere,publishedAccuracy:'published',NOT:{source:{startsWith:'Galaxiora'}}};
  const [last,articles,sources,topics,lastNew,lastPublished,freshExternal24h,semanticRows,semanticStored,recentRows]=await Promise.all([
   this.prisma.newsScan.findFirst({orderBy:{createdAt:'desc'},select:{createdAt:true,sources:true,accepted:true,errors:true}}),
   this.prisma.newsArticle.count({where:legacyWhere}),
   this.prisma.newsArticle.groupBy({by:['source'],where:legacyWhere,_count:{_all:true}}),
   this.prisma.newsArticle.groupBy({by:['topic'],where:legacyWhere,_count:{_all:true}}),
   this.prisma.newsArticle.findFirst({where:legacyWhere,orderBy:{discoveredAt:'desc'},select:{discoveredAt:true}}),
   this.prisma.newsArticle.findFirst({where:{...confirmedExternal,publishedAt:{lte:now}},orderBy:{publishedAt:'desc'},select:{publishedAt:true}}),
   this.prisma.newsArticle.count({where:{...confirmedExternal,publishedAt:{gte:since,lte:now}}}),
   this.prisma.newsArticle.findMany({where:{status:'PUBLISHED',editorialRuleset:SEMANTIC_RULESET},orderBy:[{discoveredAt:'desc'},{id:'asc'}],take:10001,select:{id:true,title:true,titleUk:true,titleEn:true,language:true,source:true,topic:true,publishedAt:true,publishedAccuracy:true,discoveredAt:true,editorialRuleset:true,editorialSourceKey:true,editorialKind:true,editorialValidUntilDay:true}}),
   this.prisma.newsArticle.count({where:{editorialRuleset:SEMANTIC_RULESET}}),
   this.prisma.newsArticle.findMany({where:{status:'PUBLISHED',publishedAccuracy:'published',publishedAt:{gte:since,lte:now}},
    take:601,orderBy:[{publishedAt:'desc'},{id:'asc'}],select:PUBLIC_SELECT})
  ]);
  const recentEligible=recentRows.slice(0,600).filter(a=>sourceKindFor(a)!=='own'&&!isArchiveImport(a)&&publicVerdictVisible(a,+now)&&portalEligible(a,+now));
  const ukReady=selectPublicNewsRows(recentEligible,'uk'),enReady=selectPublicNewsRows(recentEligible,'en');
  const enIds=new Set(enReady.map(a=>a.id));
  const publicBilingual=ukReady.filter(a=>enIds.has(a.id));
  const visibleFreshness={uk:ukReady.length,en:enReady.length,bilingual:publicBilingual.length,
   publishersBilingual:new Set(publicBilingual.map(a=>a.source)).size,sampled:recentRows.length,truncated:recentRows.length>600,
   storedBeforeVisibility:freshExternal24h+semanticRows.filter(a=>a.publishedAccuracy==='published'&&a.publishedAt>=since&&a.publishedAt<=now).length};
  const visible=semanticRows.filter(x=>publicVerdictVisible(x,+now));
  const pending=semanticRows.filter(x=>storedVerdictVisible(x,+now)&&!publicVerdictVisible(x,+now));
  const visibleFresh=visible.filter(x=>x.publishedAt>=since&&x.publishedAt<=now);
  const publisherNames=new Set([...sources.map(x=>x.source),...visible.map(x=>x.source)]);
  const counts=new Map(topics.map(x=>[x.topic,x._count._all]));
  for(const row of visible)counts.set(row.topic,(counts.get(row.topic)??0)+1);
  const newest=(dates:(Date|null|undefined)[])=>dates.reduce<Date|null>((a,b)=>b&&(!a||b>a)?b:a,null);
  return {lastScan:last,articleCount:articles+visible.length,activePublishers:publisherNames.size,
   byTopic:[...counts].map(([topic,count])=>({topic,count})),intervalMinutes:15,running:newsIngestionEnabled(),
   articleCountScope:'legacy stored PUBLISHED rows plus V3 bilingual policy-visible rows; not ranked feed totals',
   visibleFreshness,
   semanticPublication:{ruleset:SEMANTIC_RULESET,stored:semanticStored,publicReady:visible.length,pendingBilingual:pending.length,freshPublicReady24h:visibleFresh.length,sampled:semanticRows.length,truncated:semanticRows.length>=10001},
   freshness:newsOperationalHealth({enabled:newsIngestionEnabled(),lastScanAt:last?.createdAt??null,
    lastDiscoveredAt:newest([lastNew?.discoveredAt,...visible.map(x=>x.discoveredAt)]),lastPublishedAt:newest([lastPublished?.publishedAt,...visible.map(x=>x.publishedAt)]),
    recentErrors:last?.errors??0,freshExternal24h:visibleFreshness.bilingual,now})};
 }
 @Patch('admin/:id/status') @Header('Cache-Control','private,no-store')
 async moderate(@Req()req:IncomingMessage,@Param('id')id:string,@Body()body:ModerateDto){
  await this.admin(req,true);
  const result=await this.prisma.newsArticle.updateMany({where:{id},data:{status:body.status}});
  return {updated:result.count};
 }
 @Get('admin/health') @Header('Cache-Control','private,no-store')
 async health(@Req()req:IncomingMessage){
  await this.admin(req);
  const [last,scans,articleCount,byTopic,byPublisher,untranslated,unsummarized,unillustrated,publishers,qualitySample,lastNew,lastPublished,pending,quarantined]=await Promise.all([
   this.prisma.newsScan.findFirst({orderBy:{createdAt:'desc'}}),
   this.prisma.newsSourceScan.findMany({orderBy:{createdAt:'desc'},take:120}),
   this.prisma.newsArticle.count({where:{status:'PUBLISHED'}}),
   this.prisma.newsArticle.groupBy({by:['topic'],where:{status:'PUBLISHED'},_count:{_all:true}}),
   this.prisma.newsArticle.groupBy({by:['source'],where:{status:'PUBLISHED'},_count:{_all:true}}),
   this.prisma.newsArticle.count({where:{status:'PUBLISHED',titleUk:null}}),
   this.prisma.newsArticle.count({where:{status:'PUBLISHED',summaryUk:null}}),
   this.prisma.newsArticle.count({where:{status:'PUBLISHED',imageUrl:null}}),
   this.prisma.newsDiscoveredSource.findMany({orderBy:{articleCount:'desc'},take:100}),
   this.prisma.newsArticle.findMany({where:{status:'PUBLISHED'},orderBy:{publishedAt:'desc'},take:600,
    select:{id:true,url:true,title:true,titleUk:true,titleEn:true,editorialAttempts:true,editorialNextAttemptAt:true,topic:true,source:true,publishedAt:true,
     publishedAccuracy:true,imageUrl:true,summaryUk:true,summaryEn:true,language:true,summaryKind:true,feedDescription:true,summary:true}}),
   this.prisma.newsArticle.findFirst({where:{status:'PUBLISHED'},orderBy:{discoveredAt:'desc'},select:{discoveredAt:true}}),
   this.prisma.newsArticle.findFirst({where:{status:'PUBLISHED'},orderBy:{publishedAt:'desc'},select:{publishedAt:true}}),
   this.prisma.newsArticle.count({where:{status:'PUBLISHED',OR:[{titleUk:null},{titleUk:''}]}}),
   this.prisma.newsArticle.count({where:{status:'PUBLISHED',editorialAttempts:{gte:6},
    editorialNextAttemptAt:{not:null}}})
  ]);
  const activitySince=new Date(Date.now()-24*3600000);
  const activityRows=await this.prisma.newsSourceScan.groupBy({by:['status'],where:{createdAt:{gte:activitySince}},_count:{_all:true},_sum:{candidates:true,accepted:true,duplicates:true,rejected:true,errors:true}});
  const sourceActivity24h={since:activitySince.toISOString(),attempts:activityRows.reduce((n,r)=>n+r._count._all,0),
   candidates:activityRows.reduce((n,r)=>n+(r._sum.candidates??0),0),accepted:activityRows.reduce((n,r)=>n+(r._sum.accepted??0),0),
   duplicates:activityRows.reduce((n,r)=>n+(r._sum.duplicates??0),0),rejected:activityRows.reduce((n,r)=>n+(r._sum.rejected??0),0),
   errors:activityRows.reduce((n,r)=>n+(r._sum.errors??0),0),byStatus:Object.fromEntries(activityRows.map(r=>[r.status,r._count._all]))};
  const seen=new Set<string>(),latest:typeof scans=[];
  for(const row of scans){if(!seen.has(row.sourceKey)){seen.add(row.sourceKey);latest.push(row);}}
  let translationScope='invalid',translationApproved=false,translationConfigError:string|null=null;
  try{translationScope=newsTranslationScope();translationApproved=newsScopeApproved();}
  catch(e){translationConfigError=e instanceof Error?e.message:String(e);}
  const headlineBacklog=headlineDebtSummary(qualitySample);
  const sourceBacked=qualitySample.filter(r=>Boolean(excerptSource(r)));
  const teaserDebt={sampled:qualitySample.length,sourceBacked:sourceBacked.length,
   missingUk:sourceBacked.filter(r=>!teaserLocaleReady(r,'uk')).length,
   missingEn:sourceBacked.filter(r=>!teaserLocaleReady(r,'en')).length,
   titleOnly:qualitySample.length-sourceBacked.length};
  const smartDiscovery=smartDiscoveryEnabled()?await discoverySnapshot(this.prisma):null;
  const configured=selectedNewsSources();
  const scd21=process.env.NEWS_SCD21_PUBLIC_COVERAGE_ENABLED==='1'?await publicCoverageSnapshot(this.prisma,new Date(),smartDiscovery?.quota,true).catch(()=>null):null;
  const continuous=continuousNewsEnabled()?await continuousSnapshot(this.prisma,new Date(),runtimeReferenceSources()).catch(error=>{console.warn('[news] continuous diagnostics',String(error).slice(0,160));return null;}):null;
  const news5r=await shadowPoolSnapshot(this.prisma).catch(()=>({enabled:true,error:'shadow_snapshot_unavailable'}));
  const semanticV3=await semanticRecoverySnapshot(this.prisma).catch(()=>({enabled:true,error:'semantic_snapshot_unavailable'}));
  return {smartDiscovery,scd21,continuous,news5r,semanticV3,enabled:newsIngestionEnabled(),last,generatedAt:new Date().toISOString(),
   freshness:newsOperationalHealth({enabled:newsIngestionEnabled(),lastScanAt:last?.createdAt??null,
    lastDiscoveredAt:lastNew?.discoveredAt??null,lastPublishedAt:lastPublished?.publishedAt??null,
    recentErrors:last?.errors??0,freshExternal24h:smartDiscovery?.fresh24h}),
   runtime:this.ingestion.runtimeStatus(),
   editorial:{translationEnabled:process.env.NEWS_TRANSLATION_ENABLED!=='0',
    scope:translationScope,qualityApproved:translationApproved,
    configError:translationConfigError,pending,quarantined,
    headlineBacklog,teaserDebt},
   registeredSources:configured.rss.length+configured.gdelt.length,
   // Legacy field retained for older dashboards; news translation never uses LLM.
   editorialAiConfigured:false,
   articleCount,publishers:byPublisher.length,untranslated,unsummarized,unillustrated,discoveredSources:publishers,
   byTopic:byTopic.map(t=>({topic:t.topic,count:t._count._all})),
   quality:newsQualitySnapshot(qualitySample),sourceActivity24h,sources:latest,history:scans.slice(0,40)};
 }
 @Patch('admin/sources/:domain') @Header('Cache-Control','private,no-store')
 async sourcePolicy(@Req()req:IncomingMessage,@Param('domain')domain:string,@Body()body:SourcePolicyDto){
  await this.admin(req,true);
  if(!/^[a-z0-9][a-z0-9.-]{2,190}$/.test(domain))throw new BadRequestException('Invalid domain');
  const changed=await this.prisma.newsDiscoveredSource.updateMany({where:{domain},data:{status:body.status}});
  if(body.status==='BLOCKED')await this.prisma.newsArticle.updateMany({
   where:{status:'PUBLISHED',OR:[{url:{startsWith:'https://'+domain+'/'}},{url:{startsWith:'https://www.'+domain+'/'}}]},data:{status:'HIDDEN'}});
  return {updated:changed.count};
 }
 @Post('admin/refresh') @Header('Cache-Control','private,no-store')
 async refresh(@Req()req:IncomingMessage,@Query('backfill')backfill='false'){
  await this.admin(req,true);
  if(!['true','false'].includes(backfill))throw new BadRequestException('Invalid backfill');
  return this.ingestion.requestManualRefresh(backfill==='true');
 }
}
for(const [method,types] of [
 ['feed',[String,String,String,String,String,String,String,Object,String,String]],
 ['ownIndex',[String]],
 ['story',[String]],
 ['rubric',[String,String]],
 ['popular',[String]],
 ['getReactions',[Object]],
 ['putReaction',[Object,String,NewsVoteDto]],
 ['undoReaction',[Object,String]],
 ['clearReactions',[Object]],
 ['saveSettings',[Object,NewsSettingDto]],
 ['exportNewsData',[Object]],
 ['resetNewsData',[Object]],
 ['moderate',[Object,String,ModerateDto]],
 ['health',[Object]],
 ['refresh',[Object,String]],
 ['sourcePolicy',[Object,String,SourcePolicyDto]],
 ['getInterests',[Object]],
 ['saveInterests',[Object,NewsInterestsDto]]
] as const){Reflect.defineMetadata('design:paramtypes',types,NewsController.prototype,method);}
