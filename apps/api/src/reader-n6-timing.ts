/** Additive N6.1 timing interpretation. No changes to Reader 10 life chapters or astronomical calculations. */
import type {CalculatedChart} from '../../../packages/jyotish-core/src/index.ts';
import type {Reader10Chapter} from './reader10.ts';
import {buildReader10Facts,PLANETS,aspectedHouses,signLord,dignityOf,type Planet,type PlanetFact} from './reader10-facts.ts';
import {PLANET_NAME,SIGN_NAME} from './reader10-texts.ts';
import {verifiedVargaSource} from './reader-varga-n4.ts';
type Lang='uk'|'en';
/** Everyday words for the period, by the house its ruler occupies. Index 0 is English, 1 is Ukrainian. */
type Pair=readonly [string,string];
const LONG:readonly {lead:Pair;text:Pair}[]=[
 {lead:['Right now the main work of your life is you.','Зараз головна справа вашого життя — ви самі.'],
  text:['You take on decisions you used to leave to others. Habits, looks and company change, and that is natural.','Ви берете на себе рішення, які раніше лишали іншим. Змінюються звички, вигляд, коло людей, і це природно.']},
 {lead:['Right now money and family come first.','Зараз на першому місці гроші й родина.'],
  text:['You learn to earn, count and keep. Talks with family about money weigh more than usual in these years.','Ви вчитеся заробляти, рахувати й берегти. Розмови з рідними про гроші в ці роки важать більше, ніж зазвичай.']},
 {lead:['Right now your own initiative moves things.','Зараз усе зрушує ваша ініціатива.'],
  text:['Little happens by itself, but every call, letter or trip of yours changes something. Learning new things and working with words go well.','Саме собою мало що станеться, зате кожен ваш дзвінок, лист чи поїздка щось змінює. Добре вдається вчитися нового й працювати словом.']},
 {lead:['Right now the main things happen at home.','Зараз головне відбувається вдома.'],
  text:['A move, repairs, parents or the search for your own place take much strength. When home is in order, the rest settles too.','Переїзд, ремонт, батьки або пошук свого місця забирають багато сил. Коли вдома лад, решта теж налагоджується.']},
 {lead:['Now is a time to learn and create.','Зараз час учитися й створювати.'],
  text:['Study, teaching, creative projects and time with children go well. What began as a hobby may become your work.','Добре йдуть навчання, викладання, творчі проєкти, час із дітьми. Те, що починалося як захоплення, може стати справою.']},
 {lead:['Now is a time of daily work.','Зараз час щоденної праці.'],
  text:['Things that need order have piled up: schedule, debts, hard tasks. These years do not spoil you, but they teach you to cope.','Накопичилося те, що потребує порядку: графік, борги, складні завдання. Ці роки не балують, зате вчать справлятися.']},
 {lead:['Right now much depends on another person.','Зараз багато залежить від іншої людини.'],
  text:['A couple, a partnership or an important deal shapes these years. You have to agree more often than decide alone.','Ці роки визначають пара, партнерство чи важлива угода. Домовлятися доводиться частіше, ніж вирішувати самому.']},
 {lead:['Now is a time of great change.','Зараз час великих змін.'],
  text:['The old comes to an end, and not always on your schedule. In such years people often change occupation, review shared money and learn new things about themselves.','Старе закінчується, і не завжди за вашим розкладом. У такі роки люди часто змінюють заняття, переглядають спільні гроші й дізнаються про себе нове.']},
 {lead:['Right now you are looking for meaning and teachers.','Зараз ви шукаєте сенс і вчителів.'],
  text:['You want to study, travel and talk with those who know more. Good advice helps more in these years than your own stubbornness.','Тягне вчитися, подорожувати, говорити з тими, хто знає більше. Добра порада в ці роки допомагає дужче, ніж власна впертість.']},
 {lead:['Right now work comes first.','Зараз на першому місці робота.'],
  text:['You are noticed, given responsibility and expected to deliver. It is a time to build a name, but watch that work does not take everything else.','Вас помічають, дають відповідальність і чекають результату. Це час будувати ім’я, але стежте, щоб робота не забрала всього іншого.']},
 {lead:['Now is a time to gather results.','Зараз час збирати результати.'],
  text:['What you did earlier starts to come back as money, contacts and plans fulfilled. Friends open doors in these years.','Те, що ви робили раніше, починає повертатися грошима, знайомствами й здійсненими планами. Друзі в ці роки відчиняють двері.']},
 {lead:['Now is a time to let go and rest.','Зараз час відпускати й відпочивати.'],
  text:['More money and strength go out than come in, but there is quiet. Distant travel, work behind the scenes and all that needs solitude go well.','Грошей і сил іде більше, ніж приходить, зате з’являється тиша. Добре вдаються далекі поїздки, робота за лаштунками й усе, що потребує самоти.']}
];
const SHORT:readonly Pair[]=[
 ['It is time to look after yourself and decide what you yourself want.','Час подбати про себе й вирішити, чого хочете саме ви.'],
 ['Count what comes in and goes out, and talk it over with your family.','Порахуйте доходи й витрати та поговоріть про це з рідними.'],
 ['Start the conversation first: write, call, make offers.','Починайте розмову першими: пишіть, дзвоніть, пропонуйте.'],
 ['Home asks for attention, and evenings in are not wasted time now.','Дім просить уваги, і вечори вдома зараз не марна трата часу.'],
 ['Take up what you have long wanted to try, and do not demand perfection of yourself.','Візьміться за те, що давно хотіли спробувати, і не вимагайте від себе досконалості.'],
 ['Small unfinished tasks drain you, so close them one at a time.','Дрібні незавершені справи тягнуть сили, тож закривайте їх по одній.'],
 ['Relationships decide much, so say plainly what you expect.','Багато вирішують стосунки, тож говоріть прямо, чого чекаєте.'],
 ['Something familiar is changing, and holding on to it costs more than letting go.','Щось звичне змінюється, і триматися за нього дорожче, ніж відпустити.'],
 ['Look for a teacher, a course or a trip that will show you more of the world.','Пошукайте вчителя, курс або поїздку, які покажуть вам більше світу.'],
 ['You are clearly seen at work, so show what you have done.','На роботі вас добре видно, тож показуйте зроблене.'],
 ['Remind old acquaintances of yourself, because new chances come through people.','Нагадайте про себе старим знайомим, бо нові можливості приходять через людей.'],
 ['Plan less and leave yourself time without company.','Плануйте менше й лишіть собі час без співрозмовників.']
];
const NAMES:readonly Pair[]=[['your own decisions','власні рішення'],['money','гроші'],['initiative','ініціатива'],['home','дім'],['creativity','творчість'],['daily work','щоденна праця'],['partnership','партнерство'],['change','зміни'],['learning','навчання'],['work','робота'],['friends','друзі'],['rest','відпочинок']];
/** One concrete thing to do, by the ruler of the long period. */
const STEP:Record<Planet,Pair>={
 Sun:['Name one decision you will make alone and one you will share with others.','Назвіть одне рішення, яке ухвалите самі, і одне, яке розділите з іншими.'],
 Moon:['Before you decide something important, sleep on it.','Перш ніж вирішувати важливе, переночуйте з цією думкою.'],
 Mars:['Choose one task for all your stubbornness and carry it through.','Оберіть одне завдання, на яке спрямуєте всю впертість, і доведіть його до кінця.'],
 Mercury:['Write down what you agreed on and read it again in a week.','Запишіть, про що ви домовилися, і перечитайте через тиждень.'],
 Jupiter:['Compare what you believe with what the past year has taught you.','Порівняйте те, у що ви вірите, з тим, чого вас навчив минулий рік.'],
 Venus:['Ask someone close whether what you agreed on suits them.','Спитайте в близької людини, чи влаштовує її те, про що ви домовилися.'],
 Saturn:['Choose one thing for the year ahead and do a little of it every week.','Виберіть одну справу на рік уперед і робіть її потроху щотижня.'],
 Rahu:['Try something new, but first write down how much time and money you are ready to give it.','Спробуйте нове, але спершу запишіть, скільки часу й грошей готові на це віддати.'],
 Ketu:['List what you do out of habit and cross one thing out.','Складіть список того, що робите за звичкою, і викресліть одну річ.']
};
const interactions:Partial<Record<Planet,Pair>>={
 Mars:['Do not answer in the heat of the moment, because words wound more now.','Не відповідайте зопалу, бо слова зараз ранять сильніше.'],
 Jupiter:['Listen to those who have already walked this road.','Слухайте тих, хто вже пройшов цей шлях.'],
 Saturn:['Keep a pace you can hold for months, not days.','Тримайте темп, який витримаєте місяцями, а не днями.'],
 Venus:['Those close to you need your attention even when you are busy.','Близьким потрібна ваша увага, навіть коли справ багато.'],
 Mercury:['Ask again and write agreements down.','Перепитуйте й записуйте домовленості.']
};
const MONTH_UK=['січня','лютого','березня','квітня','травня','червня','липня','серпня','вересня','жовтня','листопада','грудня'];
const MONTH_EN=['January','February','March','April','May','June','July','August','September','October','November','December'];
const until=(date:string,uk:boolean)=>{const m=Number(date.slice(5,7))-1,y=date.slice(0,4);return uk?MONTH_UK[m]+' '+y+' року':MONTH_EN[m]+' '+y;};
export function timingChapter(chart:CalculatedChart,lang:Lang,asOf:string):Reader10Chapter{
 const uk=lang==='uk',l=uk?1:0,at=Date.parse(asOf+'T12:00:00Z'),f=buildReader10Facts(chart);
 const major=chart.dasha.find(p=>Date.parse(p.start)<=at&&at<Date.parse(p.end));
 const minor=major?.antardashas?.find(p=>Date.parse(p.start)<=at&&at<Date.parse(p.end));
 const title=uk?'Поточний період життя':'Current life period';
 const describe=(lord:string)=>PLANETS.includes(lord as Planet)?f.planets[lord as Planet]:null;
 const a=major&&describe(major.lord),b=minor&&describe(minor.lord);
 if(!major||!minor||!a||!b)return {id:'timing',title,lead:uk?'Для цієї дати немає підтвердженої пари періодів.':'No verified pair of periods is available for this date.',paragraphs:[uk?'Не робимо висновків про поточний період без обох розрахованих управителів.':'No current-period inference without both calculated rulers.'],details:null};
 const name=(n:Planet)=>PLANET_NAME[n][lang],period=(p:{start:string;end:string},n:Planet)=>name(n)+' '+p.start.slice(0,10)+' — '+p.end.slice(0,10);
 const dignity=(p:PlanetFact)=>p.dignity==='own'?(uk?'власний знак':'own sign'):p.dignity==='exalted'?(uk?'екзальтація':'exaltation'):p.dignity==='debilitated'?(uk?'знак падіння':'debilitation'):(uk?'без екзальтації, падіння чи власного знака':'neither own sign, exaltation nor debilitation');
 const detail=(p:PlanetFact)=>name(p.name)+' — '+SIGN_NAME[p.sign-1][lang]+', '+(uk?p.house+'-й дім':'house '+p.house)+'; '+dignity(p)+(p.rules.length?(uk?'; управитель домів ':'; rules houses ')+p.rules.join(', '):'')+'.';
 const relation=a.name===b.name?'same_planet':a.house===b.house?'same_house':aspectedHouses(a.name,a.house).includes(b.house)||aspectedHouses(b.name,b.house).includes(a.house)?'aspect':signLord(a.sign)===b.name||signLord(b.sign)===a.name?'dispositor':'distinct';
 const same=relation==='same_planet'||relation==='same_house';
 const link=same?(uk?'Обидві теми зійшлися в одній, тож решту справ можна зробити простішими.':'Both themes have met in one, so the rest of your tasks can be made simpler.'):
  (uk?'Поруч стоять '+NAMES[a.house-1][1]+' та '+NAMES[b.house-1][1]+'. ':'Two things stand side by side: '+NAMES[a.house-1][0]+' and '+NAMES[b.house-1][0]+'. ')+
  (relation==='aspect'?(uk?'Вони впливають одне на одне: коли рухається перше, оживає й друге.':'They affect each other: when one moves, the other comes alive.'):
   relation==='dispositor'?(uk?'Одне тримається на іншому, тож почніть із того, що зараз болить дужче.':'One rests on the other, so start with what hurts more now.'):
   (uk?'Вони живуть окремо, тож не жертвуйте одним заради швидкого успіху в іншому.':'They live apart, so do not sacrifice one for quick success in the other.'));
 const duty=a.name==='Saturn'&&b.name==='Moon'?(uk?' Обов’язки не скасовують почуттів, тож лишіть місце й для них.':' Duties do not cancel feelings, so leave room for them too.'):'';
 const others=PLANETS.map(n=>f.planets[n]).filter(p=>p.name!==a.name&&p.name!==b.name&&(p.house===b.house||aspectedHouses(p.name,p.house).includes(b.house)));
 const meaningful=others.filter(p=>interactions[p.name]).sort((x,y)=>['Mars','Saturn','Jupiter','Venus','Mercury'].indexOf(x.name)-['Mars','Saturn','Jupiter','Venus','Mercury'].indexOf(y.name)).slice(0,1);
 const interactionText=meaningful.map(p=>interactions[p.name]![l]).join(' ');
 const technical=others.map(p=>name(p.name)+(p.house===b.house?(uk?' у тому самому домі, що й ':' shares a house with '):(uk?' аспектує ':' aspects '))+name(b.name)+'.');
 const co=PLANETS.map(n=>f.planets[n]).filter(p=>p.name!==a.name&&p.house===a.house);
 const source=verifiedVargaSource(chart);
 const extra:string[]=[];
 for(const div of [9,10]){
  const v=source?.charts.find(c=>c.division===div);if(!v)continue;
  for(const n of [...new Set([a.name,b.name])]){
   const p=v.planets.find(q=>q.name===n);if(!p)continue;
   extra.push('D'+div+': '+name(n)+', '+SIGN_NAME[p.sign-1][lang]+', '+(uk?p.house+'-й дім':'house '+p.house)+', '+dignity({ ...f.planets[n],dignity:dignityOf(n,p.sign) })+'.');
  }
 }
 const indirect=others.filter(p=>p.house===a.house||p.name===signLord(a.sign));
 const bridge=indirect.map(p=>name(p.name)+(p.house===a.house?(uk?' у домі управителя махадаші':' shares the major ruler’s house'):(uk?' — диспозитор управителя махадаші':' disposits the major ruler'))+(p.house===b.house?(uk?' та в домі управителя антардаші':' and shares the minor ruler’s house'):(uk?' та аспектує управителя антардаші':' and aspects the minor ruler'))).join('; ');
 const relationFact=(uk?'Зв’язок управителів періодів: ':'Relationship between period rulers: ')+
  (relation==='same_planet'?(uk?'та сама планета':'same planet'):relation==='same_house'?(uk?'той самий дім D1':'same D1 house'):relation==='aspect'?(uk?'аспект D1':'D1 aspect'):relation==='dispositor'?(uk?'диспозиторний зв’язок D1':'D1 dispositor link'):(uk?'різні сфери D1; прямого аспекту між ними за цією методикою немає':'distinct D1 sectors; no direct aspect in this method'))+'.'+(bridge?(uk?' Опосередковані зв’язки: ':' Indirect links: ')+bridge+'.':'');
 // Years and months are visible: «until when» is the first question about a period.
 return {id:'timing',title,lead:LONG[a.house-1].lead[l],
 paragraphs:[
  LONG[a.house-1].text[l]+' '+(uk?'Цей довгий період почався '+major.start.slice(0,4)+' року й триває до '+until(major.end,true)+'.':'This long period began in '+major.start.slice(0,4)+' and lasts until '+until(major.end,false)+'.'),
  (uk?'До '+until(minor.end,true)+(same?' ця сама тема звучить іще гучніше. ':' додається ще одна тема. '):'Until '+until(minor.end,false)+(same?' the same theme sounds even louder. ':' there is one more theme. '))+SHORT[b.house-1][l],
  link+duty+(interactionText?' '+interactionText:''),
  (uk?'Крок на цей тиждень: ':'A step for this week: ')+STEP[a.name][l]
 ],
 details:{paragraphs:[(uk?'Махадаша: ':'Mahadasha: ')+period(major,a.name)+'.',(uk?'Антардаша: ':'Antardasha: ')+period(minor,b.name)+'.',detail(a),detail(b),relationFact,
  ...(co.length?[(uk?'У домі управителя махадаші також: ':'Other occupants of the major ruler’s house: ')+co.map(p=>name(p.name)).join(', ')+'.']:[]),
  ...technical,...extra],
 basis:(uk?'Основа: ':'Basis: ')+asOf+'; '+detail(a)+' '+detail(b),links:[{label:uk?'Вімшоттарі: життєві цикли':'Vimshottari life cycles',path:'pedia/vimshottari-life-cycle'}]}};
}
/** Every long period of the life map in the same words as the current one. The wording is time-neutral. */
export function lifePeriods(chart:CalculatedChart,lang:Lang){
 const l=lang==='uk'?1:0,f=buildReader10Facts(chart);
 return chart.dasha.flatMap(p=>{
  if(!PLANETS.includes(p.lord as Planet))return [];
  const fact=f.planets[p.lord as Planet];
  return [{fact,start:p.start,end:p.end,text:LONG[fact.house-1].text[l],topic:NAMES[fact.house-1][l],rules:fact.rules.map(h=>({house:h,topic:NAMES[h-1][l]})),
   minor:(p.antardashas??[]).flatMap(m=>PLANETS.includes(m.lord as Planet)?[{lord:m.lord as Planet,start:m.start,end:m.end,text:SHORT[f.planets[m.lord as Planet].house-1][l]}]:[])}];
 });
}
