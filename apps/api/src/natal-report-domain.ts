/** Builds the content of the PDF birth report from the verified chart. No layout, database or network here.
 * Every sentence comes from the same reader that the website uses; this file only selects and orders it. */
import type {CalculatedChart} from '../../../packages/jyotish-core/src/index.ts';
import type {SaveChartInput} from './chart-application.ts';
import {buildN6Reader} from './reader-n6.ts';
import {lifePeriods} from './reader-n6-timing.ts';
import {buildReader10Facts,PLANETS,type Planet} from './reader10-facts.ts';
import {NAKSHATRA_NAME,PLANET_NAME,SIGN_NAME} from './reader10-texts.ts';
export const REPORT_PRODUCT='natal-report';
export const REPORT_ENTITLEMENT='report:natal';
type Lang='uk'|'en';
const SHORT_UK:Record<Planet,string>={Sun:'Со',Moon:'Мі',Mars:'Ма',Mercury:'Ме',Jupiter:'Юп',Venus:'Ве',Saturn:'Са',Rahu:'Ра',Ketu:'Ке'};
const SHORT_EN:Record<Planet,string>={Sun:'Su',Moon:'Mo',Mars:'Ma',Mercury:'Me',Jupiter:'Ju',Venus:'Ve',Saturn:'Sa',Rahu:'Ra',Ketu:'Ke'};
const arc=(d:number)=>{const m=Math.floor(d*60+1e-6);return Math.floor(m/60)+'°'+String(m%60).padStart(2,'0')+'′';};
const day=(iso:string,lang:Lang)=>{const [y,m,d]=iso.slice(0,10).split('-');return lang==='uk'?d+'.'+m+'.'+y:new Date(iso.slice(0,10)+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});};
const age=(birth:string,iso:string)=>{const at=iso.slice(0,10);return Math.max(0,Number(at.slice(0,4))-Number(birth.slice(0,4))-(at.slice(5)<birth.slice(5)?1:0));};
export type NatalReport=NonNullable<ReturnType<typeof buildNatalReport>>;
export function buildNatalReport(chart:CalculatedChart,input:SaveChartInput,lang:Lang,asOf:string){
 // The account does not record whether the birth minutes are certain, so D60 is never used.
 const safe={...chart,n4D60:undefined} as CalculatedChart,reader=buildN6Reader(safe,lang,asOf,false);
 if(!reader)return null;
 const uk=lang==='uk',f=buildReader10Facts(safe),short=uk?SHORT_UK:SHORT_EN;
 const planet=(n:Planet)=>PLANET_NAME[n][lang],sign=(n:number)=>SIGN_NAME[n-1][lang];
 const state={exalted:uk?'екзальтація':'exalted',own:uk?'свій знак':'own sign',debilitated:uk?'падіння':'debilitated',neutral:''};
 const square=(id:string,title:string,rows:CalculatedChart['d1'],lagna:number)=>({id,title,lagna,cells:Array.from({length:12},(_,i)=>({sign:i+1,name:sign(i+1),house:(i+1-lagna+12)%12+1,
  planets:rows.filter(p=>p.sign===i+1&&PLANETS.includes(p.name as Planet)).map(p=>short[p.name as Planet]+(p.retrograde&&!['Rahu','Ketu'].includes(p.name)?' R':''))}))});
 const birth=input.date.slice(0,10),horizon=new Date(Date.parse(asOf+'T00:00:00Z')+5*365.25*86400000).toISOString();
 const now=asOf+'T12:00:00.000Z',seen=new Set<string>(),periods=lifePeriods(safe,lang);
 return {
  language:lang,createdAt:day(asOf,lang),
  brand:'GALAXIORA',title:uk?'Ваша натальна карта':'Your birth chart',subtitle:uk?'Звіт за ведичною астрологією Джйотіш':'A Vedic astrology (Jyotish) report',
  birth:[[uk?'Дата':'Date',day(birth,lang)],[uk?'Час':'Time',input.time.slice(0,5)],[uk?'Місце':'Place',input.place||input.latitude.toFixed(2)+', '+input.longitude.toFixed(2)],[uk?'Часовий пояс':'Time zone',input.timeZone]] as [string,string][],
  key:[[uk?'Лагна':'Lagna',sign(f.lagna.sign)+' '+arc(f.lagna.degrees)],[uk?'Місяць':'Moon',sign(f.planets.Moon.sign)+', '+NAKSHATRA_NAME[f.planets.Moon.nakshatraNumber-1][lang]],[uk?'Сонце':'Sun',sign(f.planets.Sun.sign)]] as [string,string][],
  chartsTitle:uk?'Карти':'Charts',
  charts:[square('D1',uk?'Головна карта':'Main chart',safe.d1,f.lagna.sign),square('D9',uk?'Навамша: стосунки й внутрішня сила':'Navamsha: relationships and inner strength',safe.d9,safe.lagnaD9.sign),square('D10',uk?'Дашамша: робота':'Dashamsha: work',safe.d10,safe.lagnaD10.sign)],
  legend:PLANETS.map(n=>short[n]+' '+planet(n)).join(', ')+'. '+(uk?'R: ретроградна. Число в клітинці: номер дому.':'R: retrograde. The number in a cell is the house.'),
  tableTitle:uk?'Положення планет у D1':'Planet positions in D1',
  tableHead:uk?['Планета','Знак','Градус','Дім','Накшатра','Стан']:['Planet','Sign','Degree','House','Nakshatra','State'],
  table:PLANETS.map(n=>{const p=f.planets[n];return [planet(n),sign(p.sign),arc(p.degrees),String(p.house),NAKSHATRA_NAME[p.nakshatraNumber-1][lang]+', '+p.pada,[state[p.dignity],p.retrograde&&n!=='Rahu'&&n!=='Ketu'?(uk?'ретроградна':'retrograde'):''].filter(Boolean).join(', ')];}),
  chapters:reader.chapters.map(c=>({title:c.title,lead:c.lead,paragraphs:c.paragraphs,why:c.details?(c.details.compact??c.details.paragraphs):[]})),
  whyTitle:uk?'З чого це видно в карті':'Where the chart shows this',
  periodsTitle:uk?'Карта періодів життя':'Map of life periods',
  periodsLead:uk?'Система Вімшоттарі ділить життя на великі періоди. Кожним керує одна планета, і на перший план виходить тема дому, де вона стоїть.':'The Vimshottari system divides life into long periods. One planet rules each, and the theme of the house it occupies comes to the front.',
  periods:periods.filter(p=>p.end.slice(0,10)>birth&&age(birth,p.start)<90).map(p=>{
   // The wording speaks about the present, so finished periods show facts only; a repeated theme is described once.
   const text=p.end<=now||seen.has(p.text)?'':p.text;if(text)seen.add(text);const from=p.start.slice(0,10)<birth?birth:p.start.slice(0,10);
   return {planet:planet(p.fact.name),dates:day(from,lang)+' – '+day(p.end,lang),age:(uk?'вік ':'age ')+age(birth,from)+'–'+age(birth,p.end),current:p.start<=now&&now<p.end,
    fact:(uk?'Стоїть у '+p.fact.house+'-му домі: ':'Stands in house '+p.fact.house+': ')+p.topic+'.'+(p.rules.length?(uk?' Керує домами: ':' Rules houses: ')+p.rules.map(r=>r.house+' ('+r.topic+')').join(', ')+'.':''),text};}),
  currentLabel:uk?'зараз':'now',
  minorTitle:uk?'Найближчі п’ять років':'The next five years',minorHead:uk?['Період','Дати','Порада']:['Period','Dates','Advice'],
  minor:periods.flatMap(p=>p.minor.filter(m=>m.end>now&&m.start<horizon).map(m=>[planet(p.fact.name)+' / '+planet(m.lord),day(m.start,lang)+' – '+day(m.end,lang),m.text])),
  noteTitle:uk?'Як читати цей звіт':'How to read this report',
  note:uk?['Карту розраховано за Swiss Ephemeris, айанамша Лахірі, доми за знаками. Тексти підбирає програма за правилами класичної традиції. Ваші дані не передаються сервісам штучного інтелекту.','Джйотіш описує схильності, а рішення лишаються за вами. Звіт не замінює лікаря, юриста чи фінансового консультанта.']
   :['The chart is calculated with Swiss Ephemeris, Lahiri ayanamsha and whole-sign houses. A program selects the texts by rules of the classical tradition. Your data is not sent to artificial intelligence services.','Jyotish describes tendencies; the decisions stay yours. This report does not replace a doctor, lawyer or financial adviser.']
 };
}
