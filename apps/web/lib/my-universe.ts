/** «My Universe»: the day, the week, the people and the dates of one person, counted from the Moon sign.
 * Pure functions over lib/sky, so everything works in the browser and nothing about people is sent anywhere. */
import {daySky,kyivInstant,kyivParts,shiftDate} from './sky/day-sky.ts';
import {goodDays,nextChandrashtama,sidereal,starOf,taraOf,vedicReading} from './sky/vedic-sky.ts';
import {TARA,type Tone} from './sky/vedic-texts.ts';
import {NAKSHATRA_SLUGS} from './nakshatra-slugs.ts';
type L={uk:string;en:string};
const l=(uk:string,en:string):L=>({uk,en});
/** star: the birth nakshatra 1–27, known only when the birth time is. */
export type Sky={moon:number;star?:number|null};
export type Person=Sky&{id:string;name:string};
export type DayCard={date:string;tone:Tone;head:L;text:L;step:L;tara:{name:L;text:L}|null};
export function dayFor(who:Sky,date:string,now?:number):DayCard{
 const r=vedicReading(who.moon,date,now),at=now??kyivInstant(date,12);
 const tara=who.star?TARA[taraOf(who.star,starOf(sidereal('Moon',at)))]:null;
 // The Moon's place decides, as the text does; a hard birth-star day only takes one step off it.
 const tone:Tone=tara?.tone!=='careful'?r.tone:r.tone==='good'?'even':'careful';
 return {date,tone,head:r.head,text:r.text,step:r.step,tara:tara?{name:tara.name,text:tara.text}:null};
}
export const daysFor=(who:Sky,start:string,count:number,now?:number)=>Array.from({length:count},(_,i)=>dayFor(who,shiftDate(start,i),i?undefined:now));
const SCORE:Record<Tone,number>={good:2,even:1,careful:-2};
/** The best shared day of the coming week, or null when somebody has a careful day on every one of them. */
export function sharedDay(people:readonly Sky[],start:string,count=7):{date:string;good:number}|null{
 if(people.length<2)return null;
 let best:{date:string;good:number;score:number}|null=null;
 for(let i=0;i<count;i++){
  const date=shiftDate(start,i),tones=people.map(p=>dayFor(p,date).tone);if(tones.includes('careful'))continue;
  const score=tones.reduce((s,t)=>s+SCORE[t],0);if(!best||score>best.score)best={date,good:tones.filter(t=>t==='good').length,score};
 }
 return best&&{date:best.date,good:best.good};
}
/** What to do beside a person today: by both tones. */
export function besideThem(mine:Tone,theirs:Tone):L{
 if(theirs==='careful')return l('Сьогодні бережіть одне одного: без докорів і термінових прохань.','Go gently today: no reproaches and no urgent requests.');
 if(mine==='careful')return l('Важко сьогодні вам, а не їм. Попросіть про допомогу.','Today is hard for you, not for them. Ask for help.');
 if(mine==='good'&&theirs==='good')return l('Легкий день в обох. Запропонуйте те, що давно відкладали.','An easy day for both. Suggest what you have been putting off.');
 if(theirs==='good')return l('Настрій у них добрий. Можна поговорити про важливе.','They are in good spirits. You can talk about what matters.');
 return l('Рівний день. Вистачить короткого повідомлення.','An even day. A short message is enough.');
}
/** All eclipses of 2027 from the NASA catalog; the page /eclipses/2027 tells the rest. */
export const ECLIPSE_DATES=['2027-02-06','2027-02-20','2027-07-18','2027-08-02','2027-08-17'] as const;
export type Important={date:string;kind:'star'|'love'|'lasting'|'trade'|'careful'|'full'|'new'|'eclipse'|'period';title:L;text:L};
export function importantDates(who:Sky,start:string,period?:{date:string;title:L}|null):Important[]{
 const out:Important[]=[],good=goodDays(who.moon,start,30);
 if(who.star)for(let i=0;i<29;i++){const date=shiftDate(start,i);
  if([12,6,18,0].some(h=>starOf(sidereal('Moon',kyivInstant(date,h)))===who.star)){out.push({date,kind:'star',title:l('Ваша зоря народження','Your birth star'),text:l('Раз на місяць Місяць повертається туди, де був у день вашого народження. День для себе.','Once a month the Moon returns to where it stood when you were born. A day for yourself.')});break;}}
 const add=(date:string|undefined,kind:Important['kind'],title:L,text:L)=>{if(date)out.push({date,kind,title,text});};
 add(good.love[0],'love',l('День для близькості','A day for closeness'),l('Для побачення, примирення й теплих розмов.','For a date, making peace and warm talks.'));
 add(good.lasting[0],'lasting',l('День для довгих справ','A day for lasting things'),l('Для договорів, житла й усього, що має тривати.','For agreements, housing and everything meant to last.'));
 add(good.trade[0],'trade',l('День для швидких справ','A day for quick matters'),l('Для покупок, листів і коротких поїздок.','For shopping, letters and short trips.'));
 const now=kyivInstant(start,12),hard=nextChandrashtama(who.moon,start,now),from=kyivParts(Date.parse(hard.from)),to=kyivParts(Date.parse(hard.to));
 const on=from.date<start?start:from.date;
 add(on,'careful',l('Бережіть сили','Save your strength'),l('До '+to.date.slice(8)+'.'+to.date.slice(5,7)+', '+to.time+' не призначайте важкого й не сперечайтеся.','Until '+to.date.slice(8)+'.'+to.date.slice(5,7)+', '+to.time+' avoid heavy plans and arguments.'));
 for(let i=0,seen=0;i<31&&seen<2;i++){const date=shiftDate(start,i),hit=daySky(date).aspects.find(a=>a.body==='Sun'&&(a.angle===0||a.angle===180));if(!hit)continue;seen++;
  if((ECLIPSE_DATES as readonly string[]).includes(kyivParts(Date.parse(hit.at)).date))continue;
  add(date,hit.angle===180?'full':'new',hit.angle===180?l('Повня','Full Moon'):l('Молодик','New Moon'),hit.angle===180?l('Час завершити й подякувати.','Time to finish and give thanks.'):l('Час загадати одну мету на місяць.','Time to choose one aim for the month.'));}
 const eclipse=ECLIPSE_DATES.find(d=>d>=start);
 if(eclipse&&Date.parse(eclipse)-Date.parse(start)<=60*864e5)add(eclipse,'eclipse',l('Затемнення','Eclipse'),l('Традиція радить не починати нового.','Tradition advises against new beginnings.'));
 if(period)add(period.date,'period',period.title,l('Змінюється головна тема ваших років.','The main theme of your years changes.'));
 return out.sort((a,b)=>a.date.localeCompare(b.date));
}
const esc=(s:string)=>s.replace(/([\\,;])/g,'\\$1').replace(/\n/g,'\\n');
/** Folds a content line at 75 bytes, as RFC 5545 asks, without breaking a character. */
function fold(line:string){const enc=new TextEncoder();let out='',size=0;for(const ch of line){const n=enc.encode(ch).length;if(size+n>73){out+='\r\n ';size=1;}out+=ch;size+=n;}return out;}
export function calendarFile(items:readonly Important[],lang:'uk'|'en',stamp:string){
 const day=(d:string)=>d.replaceAll('-',''),lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Galaxiora//My Universe//EN','CALSCALE:GREGORIAN'];
 for(const x of items)lines.push('BEGIN:VEVENT','UID:'+x.date+'-'+x.kind+'@galaxiora.com','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+day(x.date),'DTEND;VALUE=DATE:'+day(shiftDate(x.date,1)),
  'SUMMARY:'+esc(x.title[lang]),'DESCRIPTION:'+esc(x.text[lang]+' https://galaxiora.com/'+lang+'/my-universe'),'TRANSP:TRANSPARENT','BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+esc(x.title[lang]),'TRIGGER:PT9H','END:VALARM','END:VEVENT');
 return [...lines,'END:VCALENDAR'].map(fold).join('\r\n')+'\r\n';
}
export const starSlug=(star:number)=>NAKSHATRA_SLUGS[star-1];
/** Vimshottari in plain words: what the years of each lord ask for. */
export const PERIOD:Record<string,{title:L;text:L}>={
 Sun:{title:l('Час бути помітним','Time to be seen'),text:l('Вас помічають, і відповідати доводиться за себе. Добре для керівництва, гірше для тих, хто чекає дозволу.','You are noticed and must answer for yourself. Good for leading, harder for those who wait for permission.')},
 Moon:{title:l('Час почуттів і дому','Time of feelings and home'),text:l('Важать рідні, житло й спокій. Рішення змінюються разом із настроєм, тож важливе підтверджуйте за кілька днів.','Family, home and calm matter. Decisions change with the mood, so confirm the important ones after a few days.')},
 Mars:{title:l('Час діяти','Time to act'),text:l('Сили багато, терпіння мало. Беріться за справи, де видно результат, і стежте за словами в суперечці.','Much strength, little patience. Take work with a visible result and watch your words in arguments.')},
 Rahu:{title:l('Час великих бажань','Time of big desires'),text:l('Тягне до нового: іншої країни, професії, кола людей. Злет можливий, але перевіряйте обіцянки, які звучать надто гарно.','You are drawn to the new: another country, profession, circle. A rise is possible, but check promises that sound too good.')},
 Jupiter:{title:l('Час рости','Time to grow'),text:l('Добре вчитися, навчати, створювати родину й розширювати справу. Пастка цих років: погодитися на все одразу.','Good for studying, teaching, building a family and expanding work. The trap of these years is agreeing to everything at once.')},
 Saturn:{title:l('Час будувати надовго','Time to build for long'),text:l('Багато праці й мало похвали. Те, що ви складете в ці роки, стоятиме довго.','Much work and little praise. What you build in these years will stand for long.')},
 Mercury:{title:l('Час слова й розрахунку','Time of words and numbers'),text:l('Справи йдуть через розмови, тексти, навчання й торгівлю. Не розпорошуйтеся на десять проєктів.','Things move through talks, texts, study and trade. Do not scatter over ten projects.')},
 Ketu:{title:l('Час відпускати','Time to let go'),text:l('Старе втрачає смак, і це нормально. Завершуйте, спрощуйте, шукайте тиші. Великі покупки краще відкласти.','The old loses its taste, and that is normal. Finish, simplify, look for quiet. Better to postpone large purchases.')},
 Venus:{title:l('Час любові й краси','Time of love and beauty'),text:l('Стосунки, гроші, творчість і комфорт виходять уперед. Радійте, але рахуйте витрати.','Relationships, money, art and comfort come forward. Enjoy, but count the spending.')}};
export const LORDS=['Ketu','Venus','Sun','Moon','Mars','Rahu','Jupiter','Saturn','Mercury'] as const;
export const nextLord=(lord:string)=>LORDS[(LORDS.indexOf(lord as typeof LORDS[number])+1)%9];
