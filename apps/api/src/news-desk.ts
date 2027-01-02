/** The news desk: list, write, correct, publish, schedule and take down news on the site. Rules: news-desk-domain.ts. */
import {BadRequestException,Body,ConflictException,Controller,ForbiddenException,Get,Header,Inject,NotFoundException,Param,Patch,Post,Query,Req,StreamableFile,UnauthorizedException} from '@nestjs/common';
import {ApiProperty,ApiTags} from '@nestjs/swagger';
import {IsBoolean,IsIn,IsInt,IsObject,IsOptional,IsString,MaxLength,Min} from 'class-validator';
import {Prisma} from '@prisma/client';
import {randomBytes} from 'node:crypto';
import type {IncomingMessage} from 'node:http';
import {PrismaService} from './prisma.ts';
import {cookieUser,sameOrigin} from './auth.ts';
import {isNewsEditor} from './authors.ts';
import {MAX_COVER_BASE64,assertCoverExists,readEditorialCover,saveEditorialCover} from './editorial-media.ts';
import {EditorialError} from './editorial-policy.ts';
import {branchArticle,branchIndex} from './news-branch.ts';
import {NEWS_STORY_SECTION} from './visitor-aggregate.ts';
import {DESK_ACTIONS,DESK_DAILY_DRAFTS,DESK_TOPICS,DeskError,complete,decide,documentOf,effective,freezeAddress,may,publicArticle,publicRow,validateDocument,
 type BranchArticle,type DeskAction,type DeskDocument,type DeskRole,type DeskRow,type Effective} from './news-desk-domain.ts';

export class DeskCreateDto{
 @ApiProperty({type:Object}) @IsObject() document!:object;
 @ApiProperty({type:Boolean,required:false}) @IsOptional() @IsBoolean() indexable?:boolean;
 @ApiProperty({type:Boolean,required:false}) @IsOptional() @IsBoolean() telegram?:boolean;
}
export class DeskEditDto{
 @ApiProperty({type:Number}) @IsInt() @Min(0) expectedRevision!:number;
 @ApiProperty({type:Object}) @IsObject() document!:object;
 @ApiProperty({type:Boolean,required:false}) @IsOptional() @IsBoolean() indexable?:boolean;
 @ApiProperty({type:Boolean,required:false}) @IsOptional() @IsBoolean() telegram?:boolean;
}
export class DeskActionDto{
 @ApiProperty({type:Number}) @IsInt() @Min(0) expectedRevision!:number;
 @ApiProperty({type:String,enum:DESK_ACTIONS}) @IsIn([...DESK_ACTIONS]) action!:DeskAction;
 @ApiProperty({type:String,required:false}) @IsOptional() @IsString() @MaxLength(40) at?:string;
}
export class DeskCoverDto{
 @ApiProperty({type:String}) @IsString() @MaxLength(MAX_COVER_BASE64) data!:string;
}
function handle(err:unknown):never{
 if(err instanceof DeskError||err instanceof EditorialError){
  if(err.code==='permission')throw new ForbiddenException(err.message);
  if(err.code==='conflict')throw new ConflictException(err.message);
  if(err.code==='missing')throw new NotFoundException(err.message);
  throw new BadRequestException(err.message);
 }
 throw err;
}
const ID=/^[0-9a-f]{8}$/,PAGE=30;
/** Readers' pages ask every few seconds; a change clears it at once. */
let shared:{at:number;value:unknown}|null=null;
type User={id:string;role:DeskRole};
const json=(v:unknown)=>JSON.parse(JSON.stringify(v));

@ApiTags('News desk')
@Controller('api/v1/news-desk')
export class NewsDeskController{
 constructor(@Inject(PrismaService)private readonly prisma:PrismaService){}
 private async role(req:IncomingMessage):Promise<User|null>{
  const id=cookieUser(req);if(!id)return null;
  const u=await this.prisma.user.findUnique({where:{id},select:{role:true}});
  return u?.role==='ADMIN'?{id,role:'ADMIN'}:u&&await isNewsEditor(this.prisma,id)?{id,role:'EDITOR'}:null;
 }
 private async staff(req:IncomingMessage,write=false):Promise<User>{
  if(write&&!sameOrigin(req))throw new ForbiddenException('Cross-origin news writes denied');
  if(!cookieUser(req))throw new UnauthorizedException('Sign in required');
  const user=await this.role(req);
  if(!user)throw new ForbiddenException('News editor access required');
  return user;
 }
 private async rows(){return new Map((await this.prisma.newsDeskStory.findMany({orderBy:{updatedAt:'desc'},take:2000}) as DeskRow[]).map(r=>[r.id,r]));}
 private async one(id:string):Promise<{row?:DeskRow;now:Effective}>{
  if(!ID.test(id))throw new DeskError('missing','No such story');
  const row=(await this.prisma.newsDeskStory.findUnique({where:{id}}) as DeskRow|null)||undefined;
  const now=effective((await branchIndex()).get(id),row,Date.now());
  if(!now)throw new DeskError('missing','No such story');
  return {row,now};
 }
 /** The text as it stands: the correction, or the article of the branch, or the copy kept with a decision. */
 private async text(now:Effective,row?:DeskRow):Promise<{doc:DeskDocument;branch:BranchArticle|null}>{
  const branch=now.origin==='branch'?await branchArticle(now.id)||(row?.base as BranchArticle|null)||null:null;
  const doc=(row?.document as DeskDocument|null)||(branch&&documentOf(branch));
  if(!doc)throw new DeskError('conflict','The text is not available at the moment, try again');
  return {doc,branch};
 }
 @Get('me') @Header('Cache-Control','private, no-store')
 async me(@Req()req:IncomingMessage){return {role:(await this.role(req))?.role||null};}

 @Get('list') @Header('Cache-Control','private, no-store')
 async list(@Req()req:IncomingMessage,@Query('tab')tab='site',@Query('topic')topic='',@Query('q')q='',@Query('page')page='0'){
  const user=await this.staff(req);
  if(!['site','planned','drafts','off'].includes(tab)||topic&&!(DESK_TOPICS as readonly string[]).includes(topic)||!/^\d{1,4}$/.test(page)||q.length>100)throw new BadRequestException('Invalid filter');
  const [branch,rows]=await Promise.all([user.role==='ADMIN'?branchIndex():Promise.resolve(new Map()),this.rows()]),at=Date.now();
  const all=[...new Set([...branch.keys(),...rows.keys()])].map(id=>effective(branch.get(id),rows.get(id),at)).filter((e):e is Effective=>!!e&&(user.role==='ADMIN'||e.origin==='site'&&e.creatorId===user.id));
  const counts={site:0,planned:0,drafts:0,off:0,review:0};
  for(const e of all){counts[e.tab]++;if(e.status==='REVIEW')counts.review++;}
  const word=q.trim().toLowerCase(),updated=(e:Effective)=>rows.get(e.id)?.updatedAt.getTime()||0;
  const found=all.filter(e=>e.tab===tab&&(!topic||e.topic===topic)&&(!word||Object.values(e.texts).some(t=>t!.title.toLowerCase().includes(word))))
   .sort((a,b)=>tab==='planned'?a.openAt-b.openAt:Number(b.status==='REVIEW')-Number(a.status==='REVIEW')||(tab==='drafts'?updated(b)-updated(a):0)||Date.parse(b.shownAt||'')-Date.parse(a.shownAt||'')||updated(b)-updated(a));
  const items=found.slice(Number(page)*PAGE,(Number(page)+1)*PAGE);
  const reads=new Map((items.length?await this.prisma.visitorAggregate.groupBy({by:['metric'],where:{section:NEWS_STORY_SECTION,metric:{in:items.map(e=>e.id)}},_sum:{count:true}}):[]).map(r=>[r.metric,r._sum.count||0]));
  return {counts,more:found.length>(Number(page)+1)*PAGE,branch:user.role!=='ADMIN'||branch.size>0,
   items:items.map(({creatorId,...e})=>({...e,mine:creatorId===user.id,reads:reads.get(e.id)||0}))};
 }
 @Get('stories/:id') @Header('Cache-Control','private, no-store')
 async open(@Param('id')id:string,@Req()req:IncomingMessage){
  const user=await this.staff(req);
  try{return await this.view(id,user);}catch(err){handle(err);}
 }
 private async view(id:string,user:User){
  const {row,now}=await this.one(id);may(user.role,user.id,now,'read');
  const {doc,branch}=await this.text(now,row),{creatorId,...story}=now;
  return {...story,mine:creatorId===user.id,document:doc,links:branch?.links||[]};
 }
 @Post('stories')
 async create(@Body()body:DeskCreateDto,@Req()req:IncomingMessage){
  const user=await this.staff(req,true);
  try{
   const doc=validateDocument(body.document);if(doc.cover)await assertCoverExists({id:doc.cover} as never);
   if(await this.prisma.newsDeskStory.count({where:{creatorId:user.id,origin:'site',createdAt:{gte:new Date(Date.now()-864e5)}}})>=DESK_DAILY_DRAFTS)throw new DeskError('conflict','Too many new stories today');
   const taken=await branchIndex();let id='';
   for(let i=0;i<5&&!id;i++){
    const next=randomBytes(4).toString('hex');
    // The eight characters are the story's public key: no other story may have them.
    if(!taken.has(next)&&!await this.prisma.newsDeskStory.count({where:{id:next}})&&!await this.prisma.newsArticle.count({where:{id:{startsWith:next}}}))id=next;
   }
   if(!id)throw new DeskError('conflict','Try again');
   const admin=user.role==='ADMIN';
   await this.prisma.newsDeskStory.create({data:{id,origin:'site',status:'DRAFT',document:json(doc),indexable:admin&&body.indexable===true,telegram:admin&&body.telegram===true,creatorId:user.id,
    versions:{create:{revision:1,action:'create',actorId:user.id,snapshot:json({status:'DRAFT',document:doc})}}}});
   return await this.view(id,user);
  }catch(err){handle(err);}
 }
 /** One place for every change: a fresh revision, the change and the record of it in one transaction. */
 private async write(user:User,id:string,expected:number,action:string,now:Effective,row:DeskRow|undefined,data:Record<string,unknown>){
  if((row?.revision||0)!==expected)throw new DeskError('conflict','The story was changed in another window');
  const snapshot=json({status:row?.status??null,publishAt:row?.publishAt??null,indexable:row?.indexable??null,telegram:row?.telegram??null,document:row?.document??null,address:row?.address??null,...data,...(action==='original'?{document:null}:{})});
  let keep:BranchArticle|null=null;
  if(!row){
   // The first decision about a branch article keeps a copy of it, so it stays ours if the branch lets it go.
   keep=await branchArticle(id);if(!keep)throw new DeskError('conflict','The text is not available at the moment, try again');
  }
  await this.prisma.$transaction(async tx=>{
   if(!row)await tx.newsDeskStory.create({data:{id,origin:'branch',base:json(keep),creatorId:user.id,...data} as never});
   else{
    const done=await tx.newsDeskStory.updateMany({where:{id,revision:expected},data:{...data,revision:{increment:1}} as never});
    if(done.count!==1)throw new DeskError('conflict','The story was changed in another window');
   }
   await tx.newsDeskVersion.create({data:{storyId:id,revision:expected+1,action,actorId:user.id,snapshot}});
  }).then(()=>{shared=null;}).catch(e=>{throw (e as {code?:string}).code==='P2002'?new DeskError('conflict','The story was changed in another window'):e;});
 }
 @Patch('stories/:id')
 async edit(@Param('id')id:string,@Body()body:DeskEditDto,@Req()req:IncomingMessage){
  const user=await this.staff(req,true);
  try{
   const {row,now}=await this.one(id);may(user.role,user.id,now,'edit');
   const doc=validateDocument(body.document),{branch}=await this.text(now,row);
   if(doc.cover)await assertCoverExists({id:doc.cover} as never);
   if(now.status==='LIVE'||now.status==='REVIEW')complete(doc);
   // What the robot wrote stays marked as such after a correction.
   if(branch)doc.ai=true;
   const fixed=now.origin==='branch'||now.status==='LIVE'||Object.keys(now.address).length>0;
   await this.write(user,id,body.expectedRevision,'edit',now,row,{document:json(doc),...(fixed?{address:freezeAddress(row?.address,doc,branch||undefined)}:{}),
    ...(user.role==='ADMIN'&&body.indexable!==undefined&&body.indexable!==now.indexable?{indexable:body.indexable}:{}),...(user.role==='ADMIN'&&body.telegram!==undefined&&body.telegram!==now.telegram?{telegram:body.telegram}:{})});
   return await this.view(id,user);
  }catch(err){handle(err);}
 }
 @Post('stories/:id/action')
 async act(@Param('id')id:string,@Body()body:DeskActionDto,@Req()req:IncomingMessage){
  const user=await this.staff(req,true);
  try{
   const {row,now}=await this.one(id);may(user.role,user.id,now,body.action);
   const {original,...change}=decide(body.action,now,Date.now(),body.at),{doc,branch}=await this.text(now,row);
   if(change.status==='LIVE'||change.status==='REVIEW')complete(doc);
   await this.write(user,id,body.expectedRevision,body.action,now,row,{...change,...(original?{document:Prisma.DbNull}:{}),
    ...(change.status==='LIVE'?{address:freezeAddress(row?.address,doc,branch||undefined)}:{})});
   return await this.view(id,user);
  }catch(err){handle(err);}
 }
 @Post('media')
 async upload(@Body()body:DeskCoverDto,@Req()req:IncomingMessage){
  await this.staff(req,true);
  try{return await saveEditorialCover(body.data);}catch(err){handle(err);}
 }
 @Get('media/:id/preview') @Header('Cache-Control','no-store') @Header('X-Content-Type-Options','nosniff')
 async previewCover(@Param('id')id:string,@Req()req:IncomingMessage){
  await this.staff(req);
  try{return new StreamableFile(await readEditorialCover(id),{type:'image/webp'});}catch(err){handle(err);}
 }
 /* Public, without accounts: only what is open to readers now. */
 @Get('public') @Header('Cache-Control','no-store')
 async overlay(){
  if(shared&&Date.now()-shared.at<10_000)return shared.value;
  const [branch,rows]=await Promise.all([branchIndex(),this.rows()]),at=Date.now();
  const value={v:1,items:[...rows.values()].map(r=>effective(branch.get(r.id),r,at)).filter((e):e is Effective=>!!e&&(e.origin==='branch'||e.visible)).map(publicRow)};
  shared={at,value};return value;
 }
 @Get('public/:id') @Header('Cache-Control','no-store')
 async story(@Param('id')id:string){
  try{
   const {row,now}=await this.one(id);if(!row||!now.visible)throw new DeskError('missing','No such story');
   const {doc,branch}=await this.text(now,row);
   return publicArticle(now,doc,branch?.links||[]);
  }catch(err){handle(err);}
 }
 @Get('media/:id') @Header('Cache-Control','public, max-age=3600') @Header('X-Content-Type-Options','nosniff')
 async cover(@Param('id')id:string){
  try{
   if(!/^[a-f0-9]{64}$/.test(id))throw new DeskError('missing','No such picture');
   const [branch,rows]=await Promise.all([branchIndex(),this.prisma.newsDeskStory.findMany({where:{document:{path:['cover'],equals:id}},take:20}) as Promise<DeskRow[]>]);
   if(!rows.some(r=>effective(branch.get(r.id),r,Date.now())?.visible))throw new DeskError('missing','No such picture');
   return new StreamableFile(await readEditorialCover(id),{type:'image/webp'});
  }catch(err){handle(err);}
 }
}
/** Titles of stories open on the site now, for counting and naming their reads. */
export async function deskTitles(prisma:PrismaService):Promise<Map<string,{uk:string;en:string}>>{
 const rows=await prisma.newsDeskStory.findMany({where:{origin:'site'},orderBy:{updatedAt:'desc'},take:2000}) as DeskRow[],out=new Map<string,{uk:string;en:string}>();
 for(const r of rows){const e=effective(undefined,r,Date.now());if(e?.visible)out.set(r.id,{uk:(e.texts.uk||e.texts.en)!.title,en:(e.texts.en||e.texts.uk)!.title});}
 return out;
}
/** Tsx runtime metadata for decorated NestJS methods. */
for(const [name,types] of [['me',[Object]],['list',[Object,String,String,String,String]],['open',[String,Object]],['create',[DeskCreateDto,Object]],['edit',[String,DeskEditDto,Object]],['act',[String,DeskActionDto,Object]],
 ['upload',[DeskCoverDto,Object]],['previewCover',[String,Object]],['overlay',[]],['story',[String]],['cover',[String]]] as const)Reflect.defineMetadata('design:paramtypes',types,NewsDeskController.prototype,name);
