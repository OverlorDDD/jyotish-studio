import {NextRequest,NextResponse} from 'next/server';
import {publicSection} from '../../../../lib/first-party-analytics';
export const runtime='nodejs';
const sections=new Set(['home','about','astrology','jyotish','tarot','tarot_cards','panchanga','eclipses','horoscope','yoga','learn','news','community','methodology','aura','partners','nakshatra','academy']);
const metrics=new Set(['browser_view','browser_interaction','browser_day_first','browser_day_next','browser_day_return','tool_start','tool_success','tool_failure','tool_auth_required','tool_export_intent','browser_internal_click','browser_entry','browser_navigation','browser_other_view','browser_news_navigation','browser_news_tool','academy_enroll','academy_lesson_01','academy_lesson_02','academy_lesson_03','academy_lesson_04','academy_lesson_05','academy_exam_pass','academy_exam_fail','academy_certificate_issued','academy_next_level_interest']);
for(let i=0;i<=31;i++)metrics.add('browser_day_lag_'+String(i).padStart(2,'0'));
let minute=0,requests=0;
const response=(status:number)=>new NextResponse(null,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(req:NextRequest){
 const mode=process.env.NEXT_PUBLIC_FIRST_PARTY_MODE||'consent';
 if(mode==='off'||!['consent','anonymous'].includes(mode))return response(403);
 const origin=req.headers.get('origin'),site=req.headers.get('sec-fetch-site');
 const configured=process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/,'')||'https://galaxiora.com';
 const local=(process.env.NODE_ENV!=='production'||process.env.GALAXIORA_E2E_TEST_AUTH==='1')&&origin!==null&&/^http:\/\/(localhost|127\.0\.0\.1):\d{4,5}$/.test(origin);
 if(!origin||(!local&&origin!==configured&&origin!=='https://galaxiora.com')||site!=='same-origin')return response(403);
 if(req.headers.get('dnt')==='1'||req.headers.get('sec-gpc')==='1'||!publicSection('/',req.headers.get('user-agent')||''))return response(403);
 if(!req.headers.get('content-type')?.startsWith('application/json'))return response(415);
 const length=req.headers.get('content-length');if(length!==null&&(!/^\d+$/.test(length)||Number(length)<2||Number(length)>256))return response(413);
 const now=Math.floor(Date.now()/60000);if(now!==minute){minute=now;requests=0;}if(++requests>600)return response(429);
 let e:Record<string,unknown>;
 try{const reader=req.body?.getReader();if(!reader)return response(400);let size=0;const decoder=new TextDecoder();let text='';while(true){const x=await reader.read();if(x.done)break;size+=x.value.byteLength;if(size>256){await reader.cancel();return response(413);}text+=decoder.decode(x.value,{stream:true});}text+=decoder.decode();const parsed=JSON.parse(text);if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))return response(400);e=parsed;}catch{return response(400);}
 if(Object.keys(e).length!==3||typeof e.section!=='string'||!sections.has(e.section)||typeof e.metric!=='string'||!metrics.has(e.metric)||typeof e.consented!=='boolean')return response(400);
 if(e.metric.startsWith('academy_')&&(e.section!=='academy'||!e.consented))return response(403);
 if((mode==='consent'||e.metric.startsWith('browser_day_'))&&!e.consented)return response(403);
 const secret=process.env.AUTH_SECRET;if(!secret||secret.length<24)return response(503);
 try{
  const upstream=await fetch((process.env.INTERNAL_API_ORIGIN||'http://127.0.0.1:4000')+'/api/v1/internal/visitor-analytics/browser',{method:'POST',cache:'no-store',signal:AbortSignal.timeout(3000),headers:{'Content-Type':'application/json','x-galaxiora-internal-key':secret},body:JSON.stringify({section:e.section,metric:e.metric})});
  return response(upstream.status===204?204:upstream.status===403?400:503);
 }catch{return response(503);}
}
