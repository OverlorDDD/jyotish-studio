import {Body,Controller,Get,Post,Patch,Param,Query,Req,Inject,Header,StreamableFile,ForbiddenException,UnauthorizedException,ConflictException,BadRequestException,NotFoundException} from '@nestjs/common';
import {ApiTags,ApiProperty} from '@nestjs/swagger';
import {IsIn,IsObject,IsString,IsInt,Min,MaxLength} from 'class-validator';
import type {IncomingMessage} from 'node:http';
import {PrismaService} from './prisma.ts';
import {cookieUser,sameOrigin} from './auth.ts';
import {isAuthor} from './authors.ts';
import {EDITORIAL_USE_CASES,EditorialUseCases} from './editorial-application.ts';
import {saveEditorialCover,readEditorialCover,MAX_COVER_BASE64} from './editorial-media.ts';
import {EditorialError,type EditorialDocument,type EditorialRole,type EditorialAction} from './editorial-policy.ts';

export class EditorialCreateDto{
 @ApiProperty({type:String,enum:['ACADEMY','YOGA']}) @IsIn(['ACADEMY','YOGA']) kind!: 'ACADEMY'|'YOGA';
 @ApiProperty({type:String}) @IsString() @MaxLength(80) slug!:string;
 @ApiProperty({type:String}) @IsString() topic!:string;
 @ApiProperty({type:Object}) @IsObject() document!:object;
}
export class EditorialEditDto{
 @ApiProperty({type:Number}) @IsInt() @Min(1) expectedRevision!:number;
 @ApiProperty({type:String}) @IsString() topic!:string;
 @ApiProperty({type:Object}) @IsObject() document!:object;
}
export class EditorialTransitionDto{
 @ApiProperty({type:Number}) @IsInt() @Min(1) expectedRevision!:number;
 @ApiProperty({type:String,enum:['submit','approve','reject','publish','publish-direct','archive','reopen']})
 @IsIn(['submit','approve','reject','publish','publish-direct','archive','reopen']) action!:EditorialAction;
}
export class EditorialCoverDto{
 @ApiProperty({type:String}) @IsString() @MaxLength(MAX_COVER_BASE64) data!:string;
}
function pageNumber(value?:string){
 if(value===undefined)return undefined;
 if(!/^\d{1,6}$/.test(value)||!Number.isSafeInteger(Number(value)))throw new BadRequestException('Invalid page');
 return Number(value);
}
function handle(err:unknown):never{
 if(err instanceof EditorialError){
  if(err.code==='permission')throw new ForbiddenException(err.message);
  if(err.code==='conflict')throw new ConflictException(err.message);
  if(err.code==='missing')throw new NotFoundException(err.message);
  throw new BadRequestException(err.message);
 }
 throw err;
}
@ApiTags('Editorial')
@Controller('api/v1/editorial')
export class EditorialController{
 constructor(@Inject(PrismaService)private readonly prisma:PrismaService,
  @Inject(EDITORIAL_USE_CASES)private readonly editor:EditorialUseCases){}
 private async staff(req:IncomingMessage):Promise<{id:string;role:EditorialRole}>{
  const id=cookieUser(req);
  if(!id)throw new UnauthorizedException('Sign in required');
  const u=await this.prisma.user.findUnique({where:{id},select:{role:true}});
  if(u?.role==='ADMIN'||u?.role==='SUPPORT')return {id,role:u.role};
  if(!u||!await isAuthor(this.prisma,id))throw new ForbiddenException('Editorial access required');
  return {id,role:'AUTHOR'};
 }
 private writing(req:IncomingMessage){
  if(!sameOrigin(req))throw new ForbiddenException('Cross-origin editorial writes denied');
 }
 /** What the signed-in person may do here. A guest or an ordinary member gets an empty answer, not an error. */
 @Get('me') @Header('Cache-Control','private, no-store')
 async me(@Req()req:IncomingMessage){
  if(!cookieUser(req))return {role:null,trusted:false};
  try{const user=await this.staff(req);return await this.editor.me(user.id,user.role);}
  catch(err){if(err instanceof ForbiddenException)return {role:null,trusted:false};throw err;}
 }
 @Get('entries')
 async entries(@Req()req:IncomingMessage,@Query('page')page?:string,@Query('status')status?:string){
  const user=await this.staff(req);
  if(status&&!['DRAFT','IN_REVIEW','APPROVED','PUBLISHED','ARCHIVED'].includes(status))throw new BadRequestException('Invalid status');
  return this.editor.list(user.id,user.role,pageNumber(page),status);
 }
 @Post('media')
 async upload(@Body()body:EditorialCoverDto,@Req()req:IncomingMessage){
  this.writing(req);await this.staff(req);
  try{return await saveEditorialCover(body.data);}catch(err){handle(err);}
 }
 @Get('media/:id')
 @Header('Cache-Control','no-store')
 @Header('X-Content-Type-Options','nosniff')
 async previewCover(@Param('id')id:string,@Req()req:IncomingMessage){
  await this.staff(req);
  try{return new StreamableFile(await readEditorialCover(id),{type:'image/webp'});}catch(err){handle(err);}
 }
 @Get('entries/:id/history')
 async history(@Param('id')id:string,@Req()req:IncomingMessage){
  const user=await this.staff(req);try{return await this.editor.history(user.id,user.role,id);}catch(err){handle(err);}
 }
 @Post('entries')
 async create(@Body()body:EditorialCreateDto,@Req()req:IncomingMessage){
  this.writing(req);const user=await this.staff(req);
  try{return await this.editor.create(user.id,user.role,body.kind,body.slug,body.topic,body.document);}
  catch(err){handle(err);}
 }
 @Patch('entries/:id')
 async edit(@Param('id')id:string,@Body()body:EditorialEditDto,@Req()req:IncomingMessage){
  this.writing(req);const user=await this.staff(req);
  try{return await this.editor.edit(user.id,user.role,id,body.expectedRevision,body.topic,body.document);}
  catch(err){handle(err);}
 }
 @Post('entries/:id/transition')
 async transition(@Param('id')id:string,@Body()body:EditorialTransitionDto,@Req()req:IncomingMessage){
  this.writing(req);const user=await this.staff(req);
  try{return await this.editor.transition(user.id,user.role,id,body.expectedRevision,body.action);}
  catch(err){handle(err);}
 }
}
@ApiTags('Content')
@Controller('api/v1/content')
export class PublicContentController{
 constructor(@Inject(PrismaService)private readonly prisma:PrismaService){}
 @Get()
 async index(@Query('kind')kind?:string,@Query('page')page?:string,@Query('summary')summary?:string){
  if(kind!==undefined&&!['ACADEMY','YOGA'].includes(kind))throw new BadRequestException('Invalid kind');
  const entries=await this.prisma.editorialEntry.findMany({
   where:{status:'PUBLISHED',...(kind?{kind:kind as 'ACADEMY'|'YOGA'}:{})},
   orderBy:[{publishedAt:'desc'},{id:'asc'}],take:100,skip:(pageNumber(page)??0)*100,
   select:{slug:true,kind:true,topic:true,document:true,publishedAt:true,updatedAt:true}
  });
  return summary==='1'?entries.map(({document,...entry})=>{
   const d=document as unknown as EditorialDocument;
   return {...entry,document:{title:d.title,summary:d.summary,...(d.cover?{cover:d.cover}:{}),...(d.author?{author:d.author}:{})}};
  }):entries;
 }
 @Get('media/:id')
 @Header('Cache-Control','no-store')
 @Header('X-Content-Type-Options','nosniff')
 async cover(@Param('id')id:string){
  if(!/^[a-f0-9]{64}$/.test(id))throw new NotFoundException();
  const entry=await this.prisma.editorialEntry.findFirst({where:{status:'PUBLISHED',document:{path:['cover','id'],equals:id}},select:{id:true}});
  if(!entry)throw new NotFoundException();
  try{return new StreamableFile(await readEditorialCover(id),{type:'image/webp'});}catch(err){handle(err);}
 }
 @Get(':kind/:slug')
 async detail(@Param('kind')kind:string,@Param('slug')slug:string){
  if(!['ACADEMY','YOGA'].includes(kind))throw new NotFoundException();
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||slug.length>80)throw new NotFoundException();
  const entry=await this.prisma.editorialEntry.findUnique({
   where:{kind_slug:{kind:kind as 'ACADEMY'|'YOGA',slug}},
   select:{status:true,kind:true,slug:true,topic:true,document:true,publishedAt:true,updatedAt:true}
  });
  if(!entry||entry.status!=='PUBLISHED')throw new NotFoundException();
  return {kind:entry.kind,slug:entry.slug,topic:entry.topic,document:entry.document,publishedAt:entry.publishedAt,updatedAt:entry.updatedAt};
 }
}
/** Tsx runtime metadata for decorated NestJS DTO/controller methods. */
for(const [name,types]of [
 ['me',[Object]],
 ['entries',[Object,String,String]],
 ['upload',[EditorialCoverDto,Object]],
 ['previewCover',[String,Object]],
 ['history',[String,Object]],
 ['create',[EditorialCreateDto,Object]],
 ['edit',[String,EditorialEditDto,Object]],
 ['transition',[String,EditorialTransitionDto,Object]]
] as const)Reflect.defineMetadata('design:paramtypes',types,EditorialController.prototype,name);
Reflect.defineMetadata('design:paramtypes',[String,String,String],PublicContentController.prototype,'index');
Reflect.defineMetadata('design:paramtypes',[String],PublicContentController.prototype,'cover');
Reflect.defineMetadata('design:paramtypes',[String,String],PublicContentController.prototype,'detail');
