import {BadRequestException,Body,Controller,ForbiddenException,Get,Header,HttpException,Inject,NotFoundException,Param,Post,Query,Req,Res,ServiceUnavailableException,UnauthorizedException} from '@nestjs/common';
import {ApiTags} from '@nestjs/swagger';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {spawn} from 'node:child_process';
import {isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {PrismaService} from './prisma.ts';
import {cookieUser,sameOrigin} from './auth.ts';
import {createKeyedHourlyLimiter} from './ai.ts';
import type {CalculatedChart} from '../../../packages/jyotish-core/src/index.ts';
import type {SaveChartInput} from './chart-application.ts';
import {JYOTISH_REPORT_USE_CASES,type JyotishReportUseCases} from './jyotish-report-application.ts';
import {ReportDto} from './dto.ts';
import {hasFullBook} from './book-access.ts';
import {buildNatalReport} from './natal-report-domain.ts';
const UUID=/^[0-9a-f-]{36}$/i,allowReport=createKeyedHourlyLimiter(20);
let running=0;
/** The renderer gets the content on stdin and returns bytes; birth data never reaches a command line, a log or a file. */
async function render(data:unknown):Promise<Buffer>{
 const python=process.env.ACADEMY_PDF_PYTHON;
 if(!python||!isAbsolute(python)||running>=2)throw new ServiceUnavailableException('The report service is busy. Please try again in a minute.');
 running++;
 try{return await new Promise<Buffer>((resolve,reject)=>{
  const child=spawn(python,[fileURLToPath(new URL('./natal-report-pdf.py',import.meta.url))],{stdio:['pipe','pipe','ignore'],windowsHide:true}),chunks:Buffer[]=[];let size=0;
  const fail=()=>{clearTimeout(timer);child.kill();reject(new ServiceUnavailableException('The report could not be created'));};
  const timer=setTimeout(fail,20000);
  child.on('error',fail);child.stdin.on('error',fail);
  child.stdout.on('data',(part:Buffer)=>{size+=part.length;if(size>4_000_000)fail();else chunks.push(part);});
  child.on('close',code=>{const pdf=Buffer.concat(chunks);if(code!==0||pdf.subarray(0,5).toString()!=='%PDF-')return fail();clearTimeout(timer);resolve(pdf);});
  child.stdin.end(JSON.stringify(data));
 });}finally{running--;}
}
@ApiTags('Billing')
@Controller('api/v1/natal-report')
export class NatalReportController{
 constructor(@Inject(PrismaService)private readonly prisma:PrismaService,@Inject(JYOTISH_REPORT_USE_CASES)private readonly reports:JyotishReportUseCases){}
 /** A paid or gifted entitlement opens the report; closing the shop does not take it away. The administrator always has it. */
 private async reader(req:IncomingMessage){
  const id=cookieUser(req);if(!id)throw new UnauthorizedException('Sign in required');
  if(!await this.prisma.user.findUnique({where:{id},select:{id:true}}))throw new UnauthorizedException('Sign in required');
  if(!await hasFullBook(this.prisma,id))throw new ForbiddenException('The report has not been purchased');
  return id;
 }
 private async send(id:string,input:SaveChartInput,lang:'uk'|'en',res:ServerResponse){
  if(!allowReport(id))throw new HttpException('Too many reports. Please try again in an hour.',429);
  // Recalculated from the birth data, so the file always matches the current verified engine.
  let result:CalculatedChart;
  try{result=await this.reports.calculate(input) as CalculatedChart;}catch{throw new ServiceUnavailableException('The chart could not be calculated');}
  const report=buildNatalReport(result,input,lang,new Date().toISOString().slice(0,10),input.minutesUncertain!==true);
  if(!report)throw new ServiceUnavailableException('The chart did not pass verification');
  const pdf=await render(report);
  res.statusCode=200;res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Length',String(pdf.length));
  res.setHeader('Content-Disposition','attachment; filename="galaxiora-natal-'+lang+'.pdf"');res.setHeader('X-Content-Type-Options','nosniff');
  res.end(pdf);
 }
 @Get(':chartId') @Header('Cache-Control','private, no-store')
 async download(@Param('chartId')chartId:string,@Query('lang')lang:string|undefined,@Req()req:IncomingMessage,@Res()res:ServerResponse){
  if(!cookieUser(req))throw new UnauthorizedException('Sign in required');
  if(!UUID.test(chartId)||(lang!==undefined&&lang!=='uk'&&lang!=='en'))throw new BadRequestException('Unknown chart or language');
  const id=await this.reader(req),chart=await this.prisma.chart.findFirst({where:{id:chartId,ownerId:id},select:{input:true}});if(!chart)throw new NotFoundException();
  await this.send(id,chart.input as unknown as SaveChartInput,lang==='en'?'en':'uk',res);
 }
 /** The chart that is open on the page, saved or not. Nothing is stored. */
 @Post() @Header('Cache-Control','private, no-store')
 async fromBirth(@Body()birth:ReportDto,@Req()req:IncomingMessage,@Res()res:ServerResponse){
  if(!sameOrigin(req))throw new ForbiddenException('Cross-origin request denied');
  await this.send(await this.reader(req),birth,birth.lang,res);
 }
}
Reflect.defineMetadata('design:paramtypes',[String,String,Object,Object],NatalReportController.prototype,'download');
Reflect.defineMetadata('design:paramtypes',[ReportDto,Object,Object],NatalReportController.prototype,'fromBirth');
