/** Sky events in plain words for the news page: a headline that says what it is about,
 * and one sentence for a reader who has never opened an ephemeris. */
import type {SkyEvent} from './news-public.ts';
type L={uk:string;en:string};
const l=(uk:string,en:string):L=>({uk,en});
const IN_UK=['Овні','Тельці','Близнюках','Раку','Леві','Діві','Терезах','Скорпіоні','Стрільці','Козорозі','Водолії','Рибах'];
const IN_EN=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const TONE:L[]=[l('швидко й напряму','fast and direct'),l('без поспіху, з любов’ю до зручного','unhurried and fond of comfort'),l('легко, з цікавістю й жартом','lightly, with curiosity and a joke'),l('турботливо, з оглядкою на дім','with care and an eye on home'),l('яскраво й щедро','brightly and generously'),l('уважно до дрібниць','with attention to detail'),
 l('м’яко, у пошуку згоди','softly, looking for agreement'),l('глибоко, без напівтонів','deeply, without half-tones'),l('з розмахом і вірою в краще','widely, with faith in the best'),l('стримано й по-діловому','with restraint and purpose'),l('незалежно й несподівано','independently and unexpectedly'),l('чуйно, радше серцем, ніж розрахунком','sensitively, by heart rather than by reckoning')];
const BODY:Record<string,{uk:string;in:L;is:L;retro:L;direct:L;masc:boolean}>={
 Sun:{uk:'Сонце',in:l('про що буде цей місяць','what this month is about'),is:l('Сонце задає тему місяця. Тепер вона звучить','The Sun sets the theme of the month. Now it sounds'),retro:l('',''),direct:l('',''),masc:true},
 Mercury:{uk:'Меркурій',in:l('як тепер говорити й домовлятися','how to talk and agree now'),is:l('Меркурій веде розмови, листи й угоди. Тепер вони йдуть','Mercury leads talks, letters and deals. Now they go'),retro:l('що варто перевірити двічі','what to check twice'),direct:l('час надсилати й підписувати','time to send and to sign'),masc:true},
 Venus:{uk:'Венера',in:l('що зміниться в коханні й витратах','what changes in love and spending'),is:l('Венера відповідає за кохання, красу й гроші. Тепер ми відчуваємо','Venus rules love, beauty and money. Now we feel'),retro:l('колишні, гроші й давні образи','exes, money and old hurts'),direct:l('стосунки рушають з місця','relationships move again'),masc:false},
 Mars:{uk:'Марс',in:l('куди спрямувати силу','where to put your strength'),is:l('Марс дає силу діяти й сперечатися. Тепер ми діємо','Mars gives the force to act and argue. Now we act'),retro:l('чому краще не штовхати двері','why not to push the door'),direct:l('сили повертаються','strength returns'),masc:true},
 Jupiter:{uk:'Юпітер',in:l('де чекати зростання','where to expect growth'),is:l('Юпітер показує, де росте удача. Тепер вона приходить','Jupiter shows where luck grows. Now it comes'),retro:l('час переглянути великі плани','time to review big plans'),direct:l('великі плани оживають','big plans come alive'),masc:true},
 Saturn:{uk:'Сатурн',in:l('що доведеться вибудувати заново','what will have to be rebuilt'),is:l('Сатурн перевіряє на міцність. Тепер він робить це','Saturn tests what is solid. Now it does so'),retro:l('старі обов’язки просять перегляду','old duties ask for review'),direct:l('довга робота знову рухається','long work moves again'),masc:true}};
const day=(iso:string,uk:boolean)=>new Intl.DateTimeFormat(uk?'uk-UA':'en-GB',{timeZone:'Europe/Kyiv',day:'numeric',month:'long'}).format(new Date(iso));
export function plainEvent(e:Pick<SkyEvent,'kind'|'body'|'atUtc'|'toSign'|'sign'>):{title:L;text:L}|null{
 const d=l(day(e.atUtc,true),day(e.atUtc,false));
 const phase:Record<string,[L,L]>={
  new_moon:[l('Молодик '+d.uk+': що почати з чистого аркуша','New Moon on '+d.en+': what to begin afresh'),l('Місяць зникає з неба й народжується знову. Добрий день для задуму, а не для галасу.','The Moon leaves the sky and is born again. A good day for an intention, not for noise.')],
  first_quarter:[l('Перша чверть '+d.uk+': де потрібне рішення','First Quarter on '+d.en+': where a decision is due'),l('Місяць освітлений наполовину і зростає. Те, що почали на молодик, просить зусилля.','The Moon is half lit and growing. What began at the New Moon asks for effort.')],
  full_moon:[l('Повня '+d.uk+': що дозріло й просить завершення','Full Moon on '+d.en+': what is ripe and ready to finish'),l('Місяць світить на повну, і почуття теж. Завершуйте, дякуйте, говоріть м’яко.','The Moon shines in full, and so do feelings. Finish, give thanks, speak softly.')],
  last_quarter:[l('Остання чверть '+d.uk+': що час відпустити','Last Quarter on '+d.en+': what to let go'),l('Місяць убуває. Зручно закривати справи, прибирати й відмовлятися від зайвого.','The Moon is waning. Easy days to close things, tidy up and say no.')],
  'solar-eclipse':[l('Сонячне затемнення '+d.uk+': що воно змінює','Solar eclipse on '+d.en+': what it changes'),l('Місяць закриває Сонце. Традиція радить тишу, молитву й жодних поспішних рішень.','The Moon covers the Sun. Tradition advises quiet, prayer and no hasty decisions.')],
  'lunar-eclipse':[l('Місячне затемнення '+d.uk+': що виходить на світло','Lunar eclipse on '+d.en+': what comes to light'),l('Місяць заходить у тінь Землі. Почуття гострішають, тож важливі розмови краще відкласти на кілька днів.','The Moon enters the Earth’s shadow. Feelings sharpen, so leave big talks for a few days.')]};
 if(phase[e.kind])return {title:phase[e.kind][0],text:phase[e.kind][1]};
 const b=e.body?BODY[e.body]:undefined;if(!b||!e.body)return null;
 if(e.kind==='sidereal_ingress'&&e.toSign&&e.toSign>=1&&e.toSign<=12){const s=e.toSign-1;
  return {title:l(b.uk+' у '+IN_UK[s]+': '+b.in.uk,e.body+' in '+IN_EN[s]+': '+b.in.en),text:l(b.is.uk+' '+TONE[s].uk+'.',b.is.en+' '+TONE[s].en+'.')};}
 if(e.kind==='retrograde_station'&&b.retro.uk)return {title:l((b.masc?'Ретроградний ':'Ретроградна ')+b.uk+': '+b.retro.uk,e.body+' retrograde: '+b.retro.en),text:l('З '+d.uk+' планета видимо повертає назад. Час повернутися до незакінченого, а нове почати трохи згодом.','From '+d.en+' the planet appears to turn back. Return to what is unfinished and begin new things a little later.')};
 if(e.kind==='direct_station'&&b.direct.uk)return {title:l(b.uk+' знову рухається вперед: '+b.direct.uk,e.body+' moves forward again: '+b.direct.en),text:l('Ретроградність закінчується '+d.uk+'. Те, що стояло, потроху зрушується.','The retrograde ends on '+d.en+'. What stood still begins to move.')};
 return null;
}
const NAME_UK:Record<string,string>={Шукра:'Венера',Будга:'Меркурій',Мангал:'Марс','Сур’я':'Сонце',Гуру:'Юпітер',Шані:'Сатурн'},NAME_EN:Record<string,string>={Shukra:'Venus',Budha:'Mercury',Mangal:'Mars',Surya:'The Sun',Guru:'Jupiter',Shani:'Saturn'};
/** «Шукра у восьмому дарує близькість» → «Венера дарує близькість». The same reading without the terms. */
export function plainLine(t:L):L{
 const uk=t.uk.replace(/(^|[.:] )(Шукра|Будга|Мангал|Сур’я|Гуру|Шані)( сильний)?( в домі (?:розуму|карми)| (?:у|в) (?:другому|третьому|четвертому|п’ятому|шостому|сьомому|восьмому|дев’ятому(?:, найсвітлішому домі)?|десятому|одинадцятому|дванадцятому))?/gu,(_,a,n,s)=>a+NAME_UK[n]+(s||'')).replace(/^(?:\p{L}+|[^:]*Шані): (.)/u,(_,c)=>c.toUpperCase());
 const en=t.en.replace(/(^|[.:] )(Shukra|Budha|Mangal|Surya|Guru|Shani)( is strong)?( in the (?:house of (?:mind|karma)|second|third|fourth|fifth|sixth|seventh|eighth|ninth(?:, the brightest house)?|tenth|eleventh|twelfth))?/g,(_,a,n,s)=>a+NAME_EN[n]+(s||'')).replace(/^(?:The Sun|[A-Z][a-z]+|[^:]*Shani[^:]*): (.)/,(_,c)=>c.toUpperCase());
 return {uk,en};
}
