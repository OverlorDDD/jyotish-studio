/** Composes the birth book. Two layers, as on the website: the client reads about life in everyday words, and the
 * block "How this shows in your chart" gives an astrologer the houses, planets and charts behind every statement.
 * All judgements come from book-facts.ts; this file only selects the words. No layout, database or network here. */
import {DEEP_FORCE,DEEP_LEAD,DEEP_ROOT,DEEP_THREAD} from './book-texts-deep.ts';
import type {CalculatedChart} from '../../../packages/jyotish-core/src/index.ts';
import type {SaveChartInput} from './chart-application.ts';
import {buildBookFacts,SEVEN,type AreaVerdict,type Tier,type YogaId} from './book-facts.ts';
import type {Join} from './book-texts-areas.ts';
import {LOOK,LORD,OCCUPANT} from './book-texts-houses.ts';
import {CHART_TEXT,FORCES,PAIRS} from './book-texts-forces.ts';
import {lifePeriods} from './reader-n6-timing.ts';
import {verifiedVargaSource} from './reader-varga-n4.ts';
import {AREAS,VARGA_NAME} from './reader10-areas.ts';
import {PLANETS,type Planet} from './reader10-facts.ts';
import {ASPECT_PLAIN,FEELINGS,LIFE_THEME,TEMPERAMENT} from './reader10-plain.ts';
import {MOON_NAKSHATRA,NAKSHATRA_NAME,PLANET_NAME,SIGN_NAME} from './reader10-texts.ts';
import {SHODASHAVARGA,type VargaNumber} from './sixteen-charts.ts';
export const REPORT_PRODUCT='natal-report';
export const REPORT_ENTITLEMENT='report:natal';
type Lang='uk'|'en';
type T={uk:string;en:string};
const t=(uk:string,en:string):T=>({uk,en});
const SHORT:Record<Planet,T>={Sun:t('Со','Su'),Moon:t('Мі','Mo'),Mars:t('Ма','Ma'),Mercury:t('Ме','Me'),Jupiter:t('Юп','Ju'),Venus:t('Ве','Ve'),Saturn:t('Са','Sa'),Rahu:t('Ра','Ra'),Ketu:t('Ке','Ke')};
const LEGACY:Record<number,'money'|'home'|'love'|'path'|'work'>={2:'money',4:'home',7:'love',9:'path',10:'work'};
const JOIN_LABEL:Record<Join,T>={agree:t('Карти згодні між собою','The charts agree'),grow:t('Далі стає краще','It gets better later'),fade:t('Обіцяно більше, ніж легко взяти','More is promised than is easy to take'),
 even:t('Вирішує ваша увага','Your attention decides'),hard:t('Чесно про складне','Honestly about the hard part')};
const JOIN_NOTE:Record<Join,T>={agree:t('основа й тематична карта підтримують одна одну','the foundation and the topical chart support each other'),grow:t('тематична карта сильніша за основу, тема розкривається з часом','the topical chart is stronger than the foundation; the theme opens with time'),
 fade:t('тематична карта слабша за основу, обіцяне важче втримати','the topical chart is weaker than the foundation; what is promised is harder to keep'),even:t('тематична карта не змінює основу','the topical chart does not change the foundation'),hard:t('слабка основа без підтримки в тематичній карті','a weak foundation with no support in the topical chart')};
const TONE:Record<Tier,T>={strong:t('Ця сфера у вас міцна, тож роки дають більше, ніж забирають.','This area is strong for you, so these years give more than they take.'),mixed:t('Скільки дадуть ці роки, залежить від уваги, яку ви їм приділите.','How much these years give depends on the attention you pay them.'),
 hard:t('Ця сфера у вас вимоглива, тож не беріть зайвого й залишайте запас сил.','This area is demanding for you, so do not take on extra and keep strength in reserve.')};
const TIER_WORD:Record<Tier,T>={strong:t('міцно','strong'),mixed:t('рівно','even'),hard:t('складно','difficult')};
/** kind: a gift, a price, or a trait with both sides. */
const YOGA:Record<YogaId,{kind:'plus'|'minus'|'both';title:T;text:T;term:T}>={
 raja:{kind:'plus',title:t('Становище й удача разом','Position and luck together'),text:t('Ви здатні піднятися вище, ніж дозволяє старт. Нагоди приходять тоді, коли ви берете відповідальність за інших.','You can rise higher than your start allows. Chances come when you take responsibility for others.'),term:t('раджа-йога','raja yoga')},
 yogakaraka:{kind:'plus',title:t('Одна сила тягне все','One force pulls everything'),text:t('У вас є внутрішня сила, яка допомагає одразу і вдачі, і становищу. Коли ви спираєтеся на неї, решта підтягується.','You have one inner force that helps both luck and position. When you lean on it, the rest follows.'),term:t('йога-карака','yogakaraka')},
 gajakesari:{kind:'plus',title:t('Добре ім’я','A good name'),text:t('Вас поважають за розсудливість, і добра слава переживає ваші помилки.','People respect you for good sense, and your good name outlives your mistakes.'),term:t('гаджакесарі-йога','gajakesari yoga')},
 dhana:{kind:'plus',title:t('Гроші до грошей','Money to money'),text:t('Заробіток і великі прибутки у вас пов’язані: один вдалий крок тягне за собою наступний.','Earnings and large gains are linked for you: one good step brings the next.'),term:t('дхана-йога','dhana yoga')},
 exchange:{kind:'both',title:t('Дві сфери міняються місцями','Two areas trade places'),text:t('Дві сфери вашого життя живуть одна в одній. Рішення в першій завжди змінює другу, тож не розглядайте їх окремо.','Two areas of your life live inside each other. A decision in the first always changes the second, so do not treat them apart.'),term:t('парівартана, обмін управителів','parivartana, an exchange of lords')},
 viparita:{kind:'both',title:t('Виграш після поразки','Gain after a loss'),text:t('Погані обставини несподівано працюють на вас. Відбувається це після втрати, а не замість неї.','Bad circumstances unexpectedly work for you. This happens after a loss, not instead of it.'),term:t('віпаріта-йога','viparita yoga')},
 neechabhanga:{kind:'both',title:t('Слабкість, що стає силою','A weakness that becomes strength'),text:t('У молодості ця риса вас підводить, а згодом через неї вас і цінують. Вона виростає з праці.','In youth this trait lets you down, and later it is what people value you for. It grows out of work.'),term:t('нічабханга, скасування падіння','neechabhanga, cancellation of debility')},
 vargottama:{kind:'plus',title:t('Те, що не змінюється','What does not change'),text:t('Є риси, які лишаються вашими в будь-яких обставинах. На них можна спиратися, навіть коли все інше хитається.','Some traits stay yours in any circumstances. You can lean on them even when everything else shakes.'),term:t('варготтама','vargottama')},
 cluster:{kind:'both',title:t('Усе зібрано в одному місці','Everything gathered in one place'),text:t('Велика частина ваших сил іде в одну сферу. Там ви досягаєте більшого, ніж інші, а решті тем бракує уваги.','A large part of your strength goes into one area. There you achieve more than others, while the rest lacks attention.'),term:t('скупчення планет в одному домі','a cluster of planets in one house')},
 manglik:{kind:'minus',title:t('Гарячий характер у парі','A hot temper in a couple'),text:t('У близьких стосунках ви швидко переходите до суперечки. Вам потрібна людина, яка не боїться говорити прямо.','In close relationships you quickly turn to argument. You need a person who is not afraid to speak plainly.'),term:t('мангала-доша','mangala dosha')},
 kemadruma:{kind:'minus',title:t('Самотність серед людей','Lonely among people'),text:t('Навіть у компанії ви часом почуваєтеся самі. Допомагає не більше знайомих, а одна людина, з якою можна мовчати.','Even in company you sometimes feel alone. What helps is not more acquaintances but one person you can be silent with.'),term:t('кемадрума','kemadruma')}};
const arc=(d:number)=>{const m=Math.floor(d*60+1e-6);return Math.floor(m/60)+'°'+String(m%60).padStart(2,'0')+'′';};
const day=(iso:string,lang:Lang)=>{const [y,m,d]=iso.slice(0,10).split('-');return lang==='uk'?d+'.'+m+'.'+y:new Date(iso.slice(0,10)+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});};
const age=(birth:string,iso:string)=>{const at=iso.slice(0,10);return Math.max(0,Number(at.slice(0,4))-Number(birth.slice(0,4))-(at.slice(5)<birth.slice(5)?1:0));};
const cap=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1);
const first=(s:string)=>s.match(/^.*?[.!?](?=\s|$)/)?.[0]??s;
/** The scale follows the verdict, so the dots never contradict the words. */
const meter=(tier:Tier,value:number)=>tier==='strong'?(value>=2.75?5:4):tier==='hard'?(value<=-1.25?1:2):3;
export type NatalReport=NonNullable<ReturnType<typeof buildNatalReport>>;
export function buildNatalReport(chart:CalculatedChart,input:SaveChartInput,lang:Lang,asOf:string,exactMinutes=true){
 if(!verifiedVargaSource(chart))return null;
 const b=buildBookFacts(chart,exactMinutes),f=b.f,uk=lang==='uk',l=lang,say=(x:T)=>x[l];
 const planet=(p:Planet)=>PLANET_NAME[p][l],sign=(n:number)=>SIGN_NAME[n-1][l],house=(n:number)=>uk?n+'-й дім':'house '+n;
 const chartName=(n:number)=>n===1?(uk?'D1 (Раші)':'D1 (Rashi)'):VARGA_NAME[n][l],num=(n:number)=>n.toFixed(1).replace('.',uk?',':'.');
 const dignity={exalted:uk?'екзальтація':'exalted',own:uk?'власний знак':'own sign',debilitated:uk?'падіння':'debilitated',neutral:''};
 const inD1=(p:Planet)=>{const x=f.planets[p];return planet(p)+': '+[sign(x.sign)+' '+arc(x.degrees),house(x.house),dignity[x.dignity],x.retrograde?(uk?'ретроградний рух':'retrograde'):''].filter(Boolean).join(', ');};
 const inVarga=(p:Planet,n:VargaNumber)=>{const x=b.charts.get(n)!.planets[p];return planet(p)+': '+(n===2?(x.sign===5?(uk?'половина Сонця':'the Sun’s half'):(uk?'половина Місяця':'the Moon’s half')):[sign(x.sign),house(x.house),dignity[b.force[p].dignities[n]]].filter(Boolean).join(', '));};
 const part=(p:Planet)=>{const x=b.deep![p].part;return (uk?'частка ':'part ')+x.number+(uk?' «'+x.name.uk+'»':' “'+x.name.en+'”');};
 const quote=(s:string)=>uk?'«'+s+'»':'“'+s+'”';
 const areaOf=(h:number)=>b.areas[h-1],areaTitle=(h:number)=>say(areaOf(h).area.title);
 const picture=(n:VargaNumber)=>{const c=b.charts.get(n)!;return {id:'D'+n,cells:Array.from({length:12},(_,i)=>({sign:i+1,name:sign(i+1),house:(i+1-c.lagnaSign+12)%12+1,
  planets:PLANETS.filter(p=>c.planets[p].sign===i+1).map(p=>SHORT[p][l]+(n===1&&f.planets[p].retrograde?'ᴿ':''))}))};};
 const legacyMeaning=(text:string)=>cap(text.slice(text.indexOf(': ')+2));

 const life=lifePeriods(chart,lang),now=asOf+'T12:00:00.000Z',decade=new Date(Date.parse(asOf+'T00:00:00Z')+12*365.25*86400000).toISOString();
 const month=(iso:string)=>iso.slice(5,7)+'.'+iso.slice(0,4);
 /** An area wakes up in the periods of its lord and of the planets that stand in it. */
 const awake=(v:AreaVerdict)=>life.flatMap(x=>x.minor).filter(m=>m.end>now&&m.start<decade&&(m.lord===v.lord||v.occupants.includes(m.lord))).sort((x,y)=>Number(y.lord===v.lord)-Number(x.lord===v.lord)).slice(0,2).sort((x,y)=>x.start<y.start?-1:1);
 const areas=b.areas.map((v:AreaVerdict)=>{
  const H=v.area.house,old=LEGACY[H],rule=old&&AREAS.find(a=>a.id===old)!,L=f.planets[v.lord],n=v.area.chart as VargaNumber;
  const given=[...v.occupants.map(p=>rule?legacyMeaning(rule.occupants[p][l]):OCCUPANT[H][PLANETS.indexOf(p)][l]),
   H===1?LIFE_THEME[L.house-1][l]:rule?rule.lord[L.house-1][l]:LORD[H][L.house-1][l]].join(' ');
  const people=v.lookers.map(p=>rule?ASPECT_PLAIN[old][p===v.lord?'own':p as 'Jupiter'|'Saturn'|'Mars'][l]:LOOK[H][['Jupiter','Saturn','Mars'].indexOf(p)][l]).join(' ');
  const evidence:[string,string][]=[
   [uk?'Дім у D1':'House in D1',house(H)+', '+sign(v.sign)+(uk?'; аштакаварга ':'; ashtakavarga ')+v.bindus],
   [uk?'Управитель':'Lord',inD1(v.lord)+(uk?'; сила ':'; strength ')+num(b.force[v.lord].score!)+(uk?' з 20':' of 20')],
   [uk?'Планети в домі':'Planets here',v.occupants.length?v.occupants.map(planet).join(', '):(uk?'немає':'none')],
   ...(v.lookers.length?[[uk?'Аспекти на дім':'Aspects here',v.lookers.map(planet).join(', ')] as [string,string]]:[]),
   ...(v.area.karaka!==v.lord?[[uk?'Природний показник':'Significator',inD1(v.area.karaka)] as [string,string]]:[]),
   [chartName(n),(n===2?'':(uk?'лагна ':'lagna ')+sign(b.charts.get(n)!.lagnaSign)+'; ')+inVarga(v.lord,n)+(v.area.karaka!==v.lord?'; '+inVarga(v.area.karaka,n):'')],
   ...v.area.support.map(s=>[chartName(s),inVarga(v.lord,s as VargaNumber)] as [string,string]),
   ...(b.deep&&n!==60?[[chartName(60),inVarga(v.lord,60)+'; '+part(v.lord)] as [string,string]]:[]),
   [uk?'Як зважено':'How it is weighed',(uk?'D1: ':'D1: ')+say(TIER_WORD[v.givenTier])+', D'+n+': '+say(TIER_WORD[v.unfoldTier])+'. '+cap(say(JOIN_NOTE[v.join]))+'.']];
  const drive=(uk?'Цю сферу рухає ваша внутрішня сила «':'This area is driven by your inner force “')+say(FORCES[v.lord].name)+(uk?'». ':'”. ')+say(FORCES[v.lord][b.force[v.lord].tier]);
  const when=awake(v),timing=when.length?when.map(m=>(m.start<=now?(uk?'зараз, до ':'now, until ')+month(m.end):month(m.start)+' – '+month(m.end))).join(uk?' і ':' and '):'';
  if(when.length)evidence.push([uk?'Періоди':'Periods',when.map(m=>planet(m.lord)+' '+month(m.start)+'–'+month(m.end)).join('; ')]);
  const links=[v.alsoRules,v.leadsTo].filter((h,i,a):h is number=>h!==null&&h!==H&&a.indexOf(h)===i).map(areaTitle);
  return {house:H,title:say(v.area.title),about:say(v.area.about),tier:v.tier,lead:say(v.area.lead[v.tier]),given:meter(v.givenTier,v.given),unfold:meter(v.unfoldTier,v.unfold),
   paragraphs:H===1?[TEMPERAMENT[f.lagna.sign-1][l],FEELINGS[f.planets.Moon.sign-1][l],(uk?'Ви маєте ':'You have ')+MOON_NAKSHATRA[f.planets.Moon.nakshatraNumber-1][l]+'.',...(v.occupants.length>2?[v.occupants.slice(0,2),v.occupants.slice(2)].map(q=>q.map(p=>OCCUPANT[1][PLANETS.indexOf(p)][l]).join(' ')):[given]),people].filter(Boolean):[given,people].filter(Boolean),drive,timing,
   join:{kind:v.join,label:say(JOIN_LABEL[v.join]),text:say(v.area.join[v.join])},advice:say(v.area.advice[v.tier==='strong'?'strong':'weak']),links,evidence,charts:[picture(1),picture(n)]};
 });

 // The D60 chapter. It exists only when the birth time is known.
 const deep=b.deep?(()=>{
  const d=b.deep!,outer=b.chartTier(1),inner=b.chartTier(60),rank={hard:0,mixed:1,strong:2},lead=outer===inner?(inner==='strong'?DEEP_LEAD.both:inner==='hard'?DEEP_LEAD.hard:DEEP_LEAD.even):rank[inner]>rank[outer]?DEEP_LEAD.deeper:DEEP_LEAD.doubt;
  const c=b.charts.get(60)!,L=c.planets[f.lagnaLord.name],pick=(tier:Tier)=>PLANETS.filter(p=>d[p].tier===tier).sort((x,y)=>Math.abs(d[y].value)-Math.abs(d[x].value)).map(p=>({name:say(FORCES[p].name),text:DEEP_FORCE[p][tier==='strong'?'gift':'debt'][l],evidence:inVarga(p,60)+'; '+part(p)}));
  const themes=(tier:Tier)=>b.areas.filter(v=>d[v.lord].tier===tier).map(v=>say(v.area.title));
  return {title:uk?'Ваше коріння':'Your roots',about:uk?'Найглибша з 16 карт показує, що дісталося вам від початку, ще до ваших рішень. За традицією вона важить більше за інші.':'The deepest of the 16 charts shows what was yours from the start, before any decision. By tradition it weighs more than the others.',
   tier:inner,lead:say(lead),root:DEEP_ROOT[c.lagnaSign-1][l],thread:DEEP_THREAD[L.house-1][l],giftTitle:uk?'Дано від початку':'Given from the start',gifts:pick('strong'),debtTitle:uk?'Доводиться вчитися':'Has to be learned',debts:pick('hard'),
   holdTitle:uk?'Коріння підтримує ці сфери':'Your roots support these areas',hold:themes('strong'),askTitle:uk?'Ці сфери просять більше праці, ніж здається':'These areas ask for more work than it seems',ask:themes('hard'),
   evidence:[[uk?'Лагна D60':'D60 lagna',sign(c.lagnaSign)],[uk?'Управитель лагни D1 у D60':'D1 lagna lord in D60',inVarga(f.lagnaLord.name,60)+'; '+part(f.lagnaLord.name)],[uk?'Решта планет':'Other planets',PLANETS.filter(p=>d[p].tier==='mixed').map(p=>inVarga(p,60)+'; '+part(p)).join('. ')||'—'],
    [uk?'Як зважено':'How it is weighed',uk?'Природа 60-ї частки, де стоїть планета (сприятлива чи сувора за «Бріхат Парашара Хора Шастрою»), її гідність і дім у D60. Вага D60 у Вімшопаці: 4 з 20.':'The nature of the sixtieth part a planet occupies (kind or harsh in the Brihat Parashara Hora Shastra), its dignity and house in D60. D60 weighs 4 of 20 in Vimshopaka.']] as [string,string][],picture:picture(60)};
 })():null;

 const forces=PLANETS.map(p=>{const x=b.force[p],h=b.houseIn(p),scored=x.byChart!==null;
  return {name:say(FORCES[p].name),planet:planet(p),tier:x.tier,score:x.score===null?null:Math.round(x.score*10)/10,text:say(FORCES[p][x.tier]),
   where:(uk?'Найпомітніше тут: ':'Most visible here: ')+areaTitle(h)+'.'+(scored?(uk?' Найлегше дається в темі «':' Easiest in the theme “')+say(CHART_TEXT[x.best!].title)+(uk?'», найважче в темі «':'”, hardest in “')+say(CHART_TEXT[x.worst!].title)+(uk?'».':'”.'):''),
   evidence:inD1(p).slice(planet(p).length+2)+', '+NAKSHATRA_NAME[f.planets[p].nakshatraNumber-1][l]+' '+f.planets[p].pada+'. '+SHODASHAVARGA.filter(n=>n!==1&&n!==2&&(n!==60||exactMinutes)&&x.dignities[n]!=='neutral').map(n=>'D'+n+' '+dignity[x.dignities[n]]).join(', '),
   strip:scored?SHODASHAVARGA.map(n=>n===60&&!exactMinutes?-1:x.byChart![n]>=18?4:x.byChart![n]>=15?3:x.byChart![n]>=10?2:x.byChart![n]>=7?1:0):null};});

 const pairs=b.pairs.map(x=>{const q=PAIRS.get(x.a+'-'+x.b)!;return {title:cap(say(FORCES[x.a].lower))+' + '+say(FORCES[x.b].lower),gift:say(q.gift),price:say(q.price),close:x.together,
  evidence:x.together?planet(x.a)+', '+planet(x.b)+(uk?': разом, ':': together, ')+house(b.houseIn(x.a)):x.from.length===2?planet(x.a)+', '+planet(x.b)+(uk?': взаємний аспект':': mutual aspect'):planet(x.from[0])+(uk?' дивиться на: ':' aspects: ')+planet(x.from[0]===x.a?x.b:x.a)};});

 // One lord, two houses: these areas rise and fall together. This is the plainest form of influence between areas.
 const twins=SEVEN.filter(p=>f.planets[p].rules.length===2).map(p=>{const [x,y]=f.planets[p].rules,tier=b.force[p].tier;return {areas:[areaTitle(x),areaTitle(y)],tier,
  text:(uk?'Обидві сфери тримаються на одному: ':'Both areas rest on one thing: ')+say(FORCES[p].lower)+'. '+(tier==='strong'?(uk?'Це ваша сильна риса, тож успіх в одній сфері швидко видно і в другій.':'It is a strong trait of yours, so success in one area soon shows in the other.'):tier==='hard'?(uk?'Ця риса у вас слабша, тож негаразди теж приходять парою. Почніть із тієї сфери, де легше.':'This trait is weaker in you, so troubles also come in pairs. Start with the area that is easier.'):(uk?'Коли налагоджується одна, легшає і в другій.':'When one gets better, the other becomes easier too.')),
  evidence:planet(p)+(uk?': управитель ':': lord of houses ')+x+(uk?'-го і ':' and ')+y+(uk?'-го домів':'')};});
 const visits=Array.from({length:12},(_,i)=>({house:i+1,from:Array.from({length:12},(_x,k)=>k+1).filter(h=>h!==i+1&&b.houseIn(b.lordOf(h))===i+1)})).sort((x,y)=>y.from.length-x.from.length)[0];
 const hub=visits.from.length>=2?{title:areaTitle(visits.house),from:visits.from.map(areaTitle),text:(uk?'Сюди сходяться нитки з інших сфер. Коли тут порядок, полегшує одразу в кількох місцях, а коли тут безлад, його відчуває все життя.':'Threads from other areas meet here. When this place is in order, several others ease at once; when it is not, your whole life feels it.')}:null;

 const charts=SHODASHAVARGA.map(n=>{const c=CHART_TEXT[n],tier=b.chartTier(n),quiet=n===60&&!exactMinutes,ranked=SEVEN.slice().sort((x,y)=>b.force[y].byChart![n]-b.force[x].byChart![n]);
  const up=SEVEN.filter(p=>b.force[p].byChart![n]-b.force[p].byChart![1]>=8),down=SEVEN.filter(p=>b.force[p].byChart![1]-b.force[p].byChart![n]>=8);
  return {id:'D'+n,name:chartName(n),title:say(c.title),about:say(c.about),tier:quiet?null:tier,
   text:quiet?(uk?'Ця карта змінюється приблизно за дві хвилини. Ви позначили, що не знаєте точного часу народження, тому ми її показуємо, але висновку не робимо.':'This chart changes in about two minutes. You marked that you do not know your exact birth time, so we show it but draw no conclusion.'):say(c[tier]),
   helps:quiet?'':(uk?'Допомагає: ':'Helps: ')+say(FORCES[ranked[0]].lower)+'. '+(uk?'Заважає слабке місце: ':'The weak spot: ')+say(FORCES[ranked[6]].lower)+'.',
   evidence:(uk?'Лагна ':'Lagna ')+sign(b.charts.get(n)!.lagnaSign)+'.'+(n===1||quiet?'':(up.length?(uk?' Сильніші, ніж у D1: ':' Stronger than in D1: ')+up.map(planet).join(', ')+'.':'')+(down.length?(uk?' Слабші, ніж у D1: ':' Weaker than in D1: ')+down.map(planet).join(', ')+'.':'')),
   picture:picture(n)};});

 const yogas=b.yogas.map(y=>{const q=YOGA[y.id];return {kind:q.kind,title:say(q.title),text:say(q.text)+(y.id==='exchange'?' '+y.houses.map(h=>quote(areaTitle(h))).join(', ')+'.':y.id==='cluster'?' '+quote(areaTitle(y.houses[0]))+'.':y.id==='vargottama'||y.id==='yogakaraka'||y.id==='neechabhanga'?(uk?' Що саме: ':' What exactly: ')+(y.id==='neechabhanga'?[y.planets[0]]:y.planets).map(p=>say(FORCES[p].lower)).join(', ')+'.':''),
  evidence:cap(say(q.term))+': '+y.planets.map(planet).join(', ')+(y.houses.length?'; '+(y.houses.length===1?house(y.houses[0]):(uk?'доми ':'houses ')+y.houses.join(', ')):'')};});

 // The balance: everything the chart says, good and bad, strongest first.
 type Item={weight:number;title:string;text:string;evidence:string};
 const note=(v:AreaVerdict)=>house(v.area.house)+(uk?', управитель ':', lord ')+planet(v.lord)+', D'+v.area.chart;
 const items=(tier:'strong'|'hard'):Item[]=>[
  ...b.areas.filter(v=>v.tier===tier||v.tier==='mixed'&&v.join===(tier==='strong'?'grow':'fade')).map(v=>({weight:v.tier===tier?Math.abs(v.total)+1:.5,title:say(v.area.title),text:cap(say(tier==='strong'?v.area.plus:v.area.minus))+'.',evidence:note(v)})),
  ...SEVEN.filter(p=>b.force[p].tier===tier).map(p=>({weight:Math.abs(b.force[p].total),title:say(FORCES[p].name),text:first(say(FORCES[p][tier])),evidence:planet(p)+', '+num(b.force[p].score!)+(uk?' з 20':' of 20')})),
  ...yogas.filter(y=>y.kind===(tier==='strong'?'plus':'minus')).map(y=>({weight:1.5,title:y.title,text:first(y.text),evidence:y.evidence}))
 ].sort((x,y)=>y.weight-x.weight);
 const pluses=items('strong'),minuses=items('hard'),clash=b.areas.filter(v=>v.join==='grow'||v.join==='fade').sort((x,y)=>Math.abs(y.unfold-y.given)-Math.abs(x.unfold-x.given));
 const contradictions=clash.map(v=>({title:say(v.area.title),kind:v.join as 'grow'|'fade',text:say(v.area.join[v.join]),evidence:'D1 '+say(TIER_WORD[v.givenTier])+', D'+v.area.chart+' '+say(TIER_WORD[v.unfoldTier])}));

 const birth=input.date.slice(0,10),horizon=new Date(Date.parse(asOf+'T00:00:00Z')+5*365.25*86400000).toISOString(),seen=new Set<string>();
 const periods=life.filter(x=>x.end.slice(0,10)>birth&&age(birth,x.start)<90).map(x=>{
  // The wording speaks about the present, so finished periods show the theme only; a repeated theme is described once.
  const past=x.end<=now,text=past||seen.has(x.text)?'':x.text;if(text)seen.add(text);const from=x.start.slice(0,10)<birth?birth:x.start.slice(0,10),h=x.fact.house;
  return {dates:day(from,lang)+' – '+day(x.end,lang),age:age(birth,from)+'–'+age(birth,x.end),current:x.start<=now&&now<x.end,past,title:areaTitle(h),tier:areaOf(h).tier,
   text:[past?'':(uk?'Веде вас у ці роки: ':'What leads you in these years: ')+say(FORCES[x.fact.name].lower)+'.',text,past?'':say(TONE[areaOf(h).tier])].filter(Boolean).join(' '),evidence:planet(x.fact.name)+', '+house(h)+(x.fact.rules.length?(uk?'; управитель домів: ':'; lord of houses: ')+x.fact.rules.join(', '):'')};});
 const minor=life.flatMap(x=>x.minor.filter(m=>m.end>now&&m.start<horizon).map(m=>{const h=b.houseIn(m.lord);return {dates:day(m.start,lang)+' – '+day(m.end,lang),title:areaTitle(h),tier:areaOf(h).tier,text:m.text,evidence:planet(x.fact.name)+' / '+planet(m.lord)};}));

 return {
  language:lang,createdAt:day(asOf,lang),brand:'GALAXIORA',title:uk?'Книга вашої карти':'The Book of Your Chart',subtitle:uk?'Повне читання за шістнадцятьма картами Джйотіш':'A full reading of your sixteen Jyotish charts',
  birth:[[uk?'Дата':'Date',day(birth,lang)],[uk?'Час':'Time',input.time.slice(0,5)],[uk?'Місце':'Place',input.place||input.latitude.toFixed(2)+', '+input.longitude.toFixed(2)],[uk?'Часовий пояс':'Time zone',input.timeZone]] as [string,string][],
  words:{why:uk?'Як це видно у вашій карті':'How this shows in your chart',given:uk?'Що дано':'What is given',unfold:uk?'Як розкривається':'How it unfolds',advice:uk?'Що робити':'What to do',links:uk?'Пов’язано з темами':'Linked with',timing:uk?'Коли ця тема оживає':'When this theme wakes up',now:uk?'зараз':'now',
   past:uk?'минуло':'past',age:uk?'вік':'age',gift:uk?'Дає':'Gives',price:uk?'Коштує':'Costs',tier:{strong:uk?'міцна сторона':'strong side',mixed:uk?'залежить від вас':'up to you',hard:uk?'вимоглива сторона':'demanding side'},
   grow:uk?'з часом краще':'better with time',fade:uk?'важко втримати':'hard to keep',scale:uk?'слабко … сильно':'weak … strong'},
  guide:{title:uk?'Як читати цю книгу':'How to read this book',items:uk?['Основний текст написано для вас. Він каже про життя прямо, без термінів.','Блок «Як це видно у вашій карті» написано для астролога. Його можна пропускати.',
    'Перша шкала показує, що вам дано від народження. Друга, як це розкривається в житті. Коли вони різні, про це сказано окремо.','Ми пишемо і про сильне, і про складне. Складне не вирок: це місце, де потрібна увага.']
   :['The main text is written for you. It speaks about life directly, without terms.','The block “How this shows in your chart” is written for an astrologer. You can skip it.','The first scale shows what you are given from birth. The second shows how it unfolds in life. When they differ, we say so.','We write about strong and difficult things alike. A difficult one is not a verdict: it is a place that needs attention.']},
  brief:{title:uk?'Головне за хвилину':'The main thing in a minute',theme:LIFE_THEME[f.lagnaLord.house-1][l],plusTitle:uk?'На що спиратися':'What to lean on',minusTitle:uk?'Де буде складно':'Where it will be hard',
   plus:pluses.slice(0,5).map(x=>x.text),minus:minuses.slice(0,3).map(x=>x.text),clashTitle:uk?'Головна суперечність':'The main contradiction',clash:contradictions[0]?{title:contradictions[0].title,text:contradictions[0].text}:null},
  deep,
  areasTitle:uk?'Дванадцять сфер життя':'Twelve areas of life',areasLead:uk?'Кожну сферу перевірено за двома картами: головною і тією, що відповідає саме за цю тему.':'Every area is checked in two charts: the main one and the one that answers for this very theme.',areas,
  forcesTitle:uk?'Ваші внутрішні сили':'Your inner forces',forcesLead:uk?'Дев’ять сил, із яких складається характер. Клітинки показують, наскільки впевнено кожна почувається в кожній із 16 карт.':'Nine forces that make up your character. The cells show how confident each one is in each of the 16 charts.',columns:SHODASHAVARGA.map(n=>'D'+n),forces,
  pairsTitle:uk?'Як ваші сили впливають одна на одну':'How your forces affect each other',pairsLead:uk?'Риси характеру працюють разом. Кожна пара щось дає і чогось коштує.':'Traits work together. Every pair gives something and costs something.',pairs,
  linksTitle:uk?'Як сфери тягнуть одна одну':'How areas pull each other',linksLead:uk?'Деякі теми життя зв’язані так, що рухаються разом.':'Some themes of life are tied so closely that they move together.',twins,hub,hubLabel:uk?'Вузол вашого життя':'The knot of your life',hubFrom:uk?'Сюди ведуть теми':'Themes that lead here',
  chartsTitle:uk?'Шістнадцять карт':'Sixteen charts',chartsLead:uk?'Головна карта показує все життя, а кожна з решти збільшує одну тему, як лупа.':'The main chart shows the whole life, and each of the others enlarges one theme like a magnifying glass.',charts,
  legend:PLANETS.map(p=>SHORT[p][l]+' '+planet(p)).join(', ')+'. '+(uk?'ᴿ ретроградний рух. Число в клітинці: номер дому.':'ᴿ retrograde. The number in a cell is the house.'),
  yogasTitle:uk?'Рідкісні поєднання':'Special combinations',yogasLead:uk?'Особливості, які є не в кожній карті.':'Features that not every chart has.',yogas,
  periodsTitle:uk?'Коли що чекати':'What to expect and when',periodsLead:uk?'Життя ділиться на великі періоди. Кожен виводить наперед одну сферу.':'Life is divided into long periods. Each brings one area to the front.',periods,minorTitle:uk?'Найближчі п’ять років':'The next five years',minor,
  balanceTitle:uk?'Усе про вас, чесно':'Everything about you, honestly',balanceLead:uk?'Підсумок усіх шістнадцяти карт: спершу найвиразніше.':'The summary of all sixteen charts, the clearest first.',plusTitle:uk?'Плюси':'Pluses',minusTitle:uk?'Мінуси':'Minuses',clashesTitle:uk?'Де ваша карта сперечається сама з собою':'Where your chart argues with itself',
  pluses:pluses.map(({title,text,evidence})=>({title,text,evidence})),minuses:minuses.map(({title,text,evidence})=>({title,text,evidence})),contradictions,
  noteTitle:uk?'Про цю книгу':'About this book',
  note:uk?['Карти розраховано за Swiss Ephemeris, айанамша Лахірі, доми за знаками. Силу планет визначено за Вімшопака-балою: вагами шістнадцяти карт із «Бріхат Парашара Хора Шастри». Дім оцінено за правилом «Пхаладіпіки»: сам дім, його управитель і природний показник. Межі між «міцно», «рівно» і «складно» встановила редакція Galaxiora.',
    'Тексти підбирає програма. Ваші дані не передаються сервісам штучного інтелекту. Джйотіш описує схильності, а рішення лишаються за вами. Книга не замінює лікаря, юриста чи фінансового консультанта.']
   :['The charts are calculated with Swiss Ephemeris, Lahiri ayanamsha and whole-sign houses. Planetary strength is Vimshopaka Bala with the sixteen-chart weights of the Brihat Parashara Hora Shastra. A house is judged by the rule of the Phaladeepika: the house, its lord and its natural significator. The limits between “strong”, “even” and “difficult” are set by the Galaxiora editors.',
    'A program selects the texts. Your data is not sent to artificial intelligence services. Jyotish describes tendencies; the decisions stay yours. This book does not replace a doctor, lawyer or financial adviser.']
 };
}
