/** Anonymous date/category counters; no personal identifiers. */
import type {PrismaService} from './prisma.ts';
export const VISITOR_METRICS=[
 'public_html_request','jyotish_chart_completed','tarot_spread_completed','panchanga_calculation_completed',
 'browser_view','browser_interaction','browser_day_first','browser_day_next','browser_day_return','tool_start','tool_success','tool_failure','tool_auth_required','tool_export_intent','browser_internal_click','browser_entry','browser_navigation','browser_other_view','browser_news_navigation','browser_news_tool',
 'academy_enroll','academy_lesson_01','academy_lesson_02','academy_lesson_03','academy_lesson_04','academy_lesson_05','academy_exam_pass','academy_exam_fail','academy_certificate_issued','academy_next_level_interest',
 'ref_google','ref_other_search','ref_social','ref_partner_tag','ref_other_referral','ref_internal','ref_unknown'
] as const;
export type VisitorMetric=typeof VISITOR_METRICS[number];
export const REFERRAL_BUCKETS=['google','other_search','social','partner_tag','other_referral','internal','unknown'] as const;
export type ReferralBucket=typeof REFERRAL_BUCKETS[number];
export function validReferralBucket(input:unknown):input is ReferralBucket{
 return typeof input==='string'&&(REFERRAL_BUCKETS as readonly string[]).includes(input);
}
export function referralMetric(input:ReferralBucket):VisitorMetric{return ('ref_'+input) as VisitorMetric;}
export const VISITOR_SECTIONS=[
 'home','about','astrology','jyotish','tarot','tarot_cards','panchanga','eclipses',
 'horoscope','yoga','learn','news','community','methodology','tools','aura','partners','nakshatra','academy'
] as const;
export function validSection(x:unknown):x is typeof VISITOR_SECTIONS[number]{
 return typeof x==='string'&&(VISITOR_SECTIONS as readonly string[]).includes(x);
}
export function toolMetric(method:string,url:string):VisitorMetric|null{
 if(method==='POST'&&url==='/api/v1/charts/calculate')return 'jyotish_chart_completed';
 if(method==='POST'&&url==='/api/v1/tarot/readings')return 'tarot_spread_completed';
 if(method==='GET'&&(url==='/api/v1/panchanga/day'||url==='/api/v1/panchanga/range'))
  return 'panchanga_calculation_completed';
 return null;
}
export const LAG_METRICS=Array.from({length:32},(_,i)=>'browser_day_lag_'+String(i).padStart(2,'0'));
export type LagMetric=`browser_day_lag_${string}`;
export const HOUR_METRICS=['browser_view','browser_entry','browser_navigation'] as const;
export const HOUR_BUCKETS=Array.from({length:24},(_,h)=>HOUR_METRICS.map(m=>'hour_'+String(h).padStart(2,'0')+'_'+m)).flat();
export async function countVisitorAggregate(prisma:PrismaService,metric:VisitorMetric|LagMetric,section:string,now=new Date()){
 if(LAG_METRICS.includes(metric)){
  if(section!=='home')throw Error('Invalid browser-day section');
  const lag=Number(metric.slice(-2));
  const legacy=lag===0?'browser_day_first':lag===1?'browser_day_next':'browser_day_return';
  const day=new Date(now);day.setUTCHours(0,0,0,0);
  const write=(m:string)=>prisma.visitorAggregate.upsert({where:{day_section_metric:{day,section,metric:m}},create:{day,section,metric:m,count:1},update:{count:{increment:1}}});
  await prisma.$transaction([write(legacy),write(metric)]);
  return;
 }
 if(!(VISITOR_METRICS as readonly string[]).includes(metric)||!validSection(section))throw Error('Invalid visitor category');
 const day=new Date(now);day.setUTCHours(0,0,0,0);
 const write=(s:string,m:string)=>prisma.visitorAggregate.upsert({where:{day_section_metric:{day,section:s,metric:m}},create:{day,section:s,metric:m,count:1},update:{count:{increment:1}}});
 if((HOUR_METRICS as readonly string[]).includes(metric)){
  // Same transaction and UTC instant as daily aggregate; no client time or identity.
  await prisma.$transaction([write(section,metric),write('home','hour_'+String(now.getUTCHours()).padStart(2,'0')+'_'+metric)]);
 }else await write(section,metric);
}

/** GalaxiNews «Найчитаніше за тиждень»: per-day read counter for one story,
 * keyed only by the public 8-hex story key. Same server-side, bot-filtered
 * document requests as public_html_request; nothing about the reader. */
export const NEWS_STORY_SECTION='news_story';
export async function countStoryRead(prisma:PrismaService,key:string){
 if(!/^[0-9a-f]{8}$/.test(key))return;
 const day=new Date();day.setUTCHours(0,0,0,0);
 await prisma.visitorAggregate.upsert({
  where:{day_section_metric:{day,section:NEWS_STORY_SECTION,metric:key}},
  create:{day,section:NEWS_STORY_SECTION,metric:key,count:1},
  update:{count:{increment:1}}
 });
}
