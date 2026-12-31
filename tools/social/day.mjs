/** The morning post: what kind of day it is, when to begin something, one small thing to try and a link.
 * Written for a person who knows nothing about astrology: no Sanskrit names, no terms left unexplained.
 * The text follows the star beside which the Moon stands (27 of them, so it returns after about a month); what each day
 * suits comes from STAR_WORK, the pictures and gods from lib/nakshatra-guides.ts, the hours from our Panchanga API. */
import {cityCivilDate,cityClock} from '../../apps/web/lib/panchanga-city-day.ts';
import {hourPlan} from '../../apps/web/lib/panchanga-today.ts';
import {QUESTIONS,cardOfDay,moonLight,nextLunation} from '../../apps/web/lib/today-notes.ts';
import {ECLIPSE_DATES} from '../../apps/web/lib/my-universe.ts';
import {daySky,shiftDate} from '../../apps/web/lib/sky/day-sky.ts';
import {sidereal,starOf} from '../../apps/web/lib/sky/vedic-sky.ts';
import {tarotDeckArt} from '../../apps/web/lib/tarot-art.ts';

/** [Ukrainian headline, Ukrainian text, English headline, English text], stars 1–27. */
export const STARS=[
['День швидких справ','Зорю цього дня в Індії малюють як голову коня. За переказом, два брати-вершники прилітають на світанку до того, хто в біді. Беріться за те, що можна зробити за годину: дзвінок, покупку, перший урок.',
 'A day for quick jobs','In India the star of this day is drawn as a horse’s head. In the old story two brothers on horseback arrive at dawn to help whoever is in trouble. Pick what can be done in an hour: a call, a purchase, a first lesson.'],
['День, щоб поставити крапку','Зорею цього дня в Індії опікується Яма, суддя, який стежить, щоб усе закінчувалося вчасно. Закрийте справу, що тягнеться, або викиньте те, що давно не служить. Ніжні розмови лишіть на інший день.',
 'A day to put a full stop','In India this day belongs to Yama, the judge who sees that things end on time. Close the matter that drags on, or throw out what has long been useless. Leave tender talks for another day.'],
['День домашніх справ і гарячої плити','Місяць сьогодні там, де на небі Плеяди. В Індії це шість годувальниць хлопчика-воїна, а опікується ними бог вогню. Добрий день спекти, зварити, полагодити.',
 'A day for the house and a hot stove','The Moon is where the Pleiades are. In India they are the six nurses of a boy warrior, and the god of fire looks after them. A good day to bake, cook and mend.'],
['День для того, що має рости','В індійському переказі зорі це дружини Місяця, і сьогодні він гостює в улюбленої. Починайте те, що задумали надовго: сад, ремонт, спільну справу.',
 'A day for what should grow','In an Indian tale the stars are the wives of the Moon, and today he visits his favourite. Begin what you want to last: a garden, a renovation, a shared project.'],
['День знайомств і побачень','Зорю цього дня в Індії малюють як голову оленя: він іде на запах, якого ще не бачить. Покличте когось на прогулянку, послухайте нову музику, вдягніть обновку.',
 'A day to meet someone','In India the star of this day is drawn as a deer’s head: the deer follows a scent it cannot see yet. Ask someone out for a walk, play new music, wear something new.'],
['День, щоб докопатися до правди','Зорю цього дня в Індії малюють як сльозу, а її бог насилає бурю, після якої повітря стає прозорим. Розберіться з тим, чого давно не розуміли. Миритися краще іншого дня.',
 'A day to get to the truth','In India the star of this day is drawn as a teardrop, and its god sends the storm that leaves the air clear. Sort out what has puzzled you for long. Making peace can wait.'],
['День дороги й других спроб','Назва зорі цього дня означає «повернення світла», а малюють її як сагайдак, куди вертаються стріли. Вирушайте в дорогу або вдруге беріться за те, що першого разу не вийшло.',
 'A day for the road and second tries','The name of today’s star means “the return of the light”, and in India it is drawn as a quiver to which the arrows come back. Set off somewhere, or try again what failed the first time.'],
['Найщасливіша зоря місяця','Так її називають старі індійські книги, а ім’я її означає «та, що живить». Починайте вчитися, купуйте потрібне, домовляйтеся про дрібне.',
 'The luckiest star of the month','That is what old Indian books call it, and its name means “the one who feeds”. Start learning, buy what you need, settle small matters.'],
['День, щоб сказати «досить»','Змія, яка стереже скарб: так в Індії малюють сьогоднішню зорю. Змія вміє скидати стару шкіру. Розпрощайтеся із зайвим: підпискою, звичкою, чужим дорученням.',
 'A day to say “enough”','A snake guarding treasure: that is how India draws today’s star. A snake knows how to shed its old skin. Part with something extra: a subscription, a habit, somebody else’s errand.'],
['День, щоб розпитати старших і розібрати шафу','Місяць сьогодні біля Регула, найяскравішої зорі Лева. В Індії її малюють як царський трон і присвятили предкам. Спитайте в рідних те, чого не знаєте про свою родину, і винесіть старий мотлох.',
 'A day to ask the elders and clear a wardrobe','The Moon is near Regulus, the brightest star of Leo. In India it is drawn as a royal throne and belongs to the ancestors. Ask your family what you don’t know about it, and take the old junk out.'],
['День, коли можна нічого не встигнути','В Індії щодня своя зоря. Сьогоднішню малюють як гамак, а її бог роздає людям щастя. Викресліть одну справу, якої давно не хочеться робити, і відпочиньте.',
 'A day when you may get nothing done','In India every day has its star. Today’s is drawn as a hammock, and its god hands out happiness. Cross out one job you have long not wanted to do, and rest.'],
['День обіцянок, які тримають','Зорею цього дня в Індії опікується бог шлюбу, дружби й даного слова. Домовляйтеся про те, що має тривати роками. Обіцяйте лише те, що зробите.',
 'A day for promises you keep','In India the god of marriage, friendship and the given word looks after this day. Agree on what should last for years. Promise only what you will do.'],
['День золотих рук','Розкрита долоня: такий знак в Індії має сьогоднішня зоря. Лагодьте, ліпіть, малюйте. Короткі справи сьогодні теж на часі: покупка, лист, урок.',
 'A day for skilled hands','An open palm: that is the sign of today’s star in India. Mend, shape, draw. Short jobs suit it too: a purchase, a letter, a lesson.'],
['День друзів, музики й обновок','Місяць сьогодні біля Спіки, найяскравішої зорі Діви. В Індії її малюють як перлину й присвятили небесному майстрові, який викував зброю богів. Вдягніть нове, покличте друзів, увімкніть улюблену музику.',
 'A day for friends, music and new clothes','The Moon is near Spica, the brightest star of Virgo. In India it is drawn as a pearl and belongs to the craftsman who forged the weapons of the gods. Wear something new, call your friends, put on the music you love.'],
['День дороги й змін','Паросток на вітрі гнеться, але не ламається. Так в Індії малюють сьогоднішню зорю, здавна щасливу для торгівлі й мандрів. Візьміть квитки, змініть маршрут, пересуньте меблі.',
 'A day for the road and for change','A shoot in the wind bends but does not break. That is how India draws today’s star, long thought lucky for trade and travel. Book the tickets, change your route, move the furniture.'],
['День буденних перемог','Зорю цього дня в Індії малюють як арку, під якою проходять переможці. Опікуються нею двоє: бог сили й бог вогню. Переможіть те, що давно чекає: прання, рахунки, велике готування.',
 'A day for everyday victories','In India the star of this day is drawn as an arch for victors. Two gods look after it, of strength and of fire. Defeat what has been waiting: laundry, bills, a big round of cooking.'],
['День дружби','Зорею цього дня в Індії опікується Мітра, бог дружби, а малюють її як лотос, що цвіте над каламутною водою. Напишіть другові, з яким давно не бачилися. Для побачення день теж добрий.',
 'A day for friendship','In India this day belongs to Mitra, the god of friendship, and its star is drawn as a lotus above muddy water. Write to a friend you have not seen for long. It is a good day for a date too.'],
['День твердого «ні»','Місяць сьогодні біля Антареса, червоної зорі в серці Скорпіона. Індійське ім’я її означає «найстарша». Перевірте умови, розберіться в подробицях, відмовтеся від зайвого. Миритися краще іншого дня.',
 'A day for a firm “no”','The Moon is near Antares, the red star at the heart of Scorpius. Its Indian name means “the eldest”. Check the terms, look into the details, turn down what you don’t need. Making peace can wait.'],
['День, щоб дістатися до кореня','Ім’я зорі цього дня так і перекладають: «корінь», а малюють її в Індії як в’язку коріння. Знайдіть, з чого почалася проблема, і беріться саме за це.',
 'A day to get to the root','That is what the name of today’s star means, and in India it is drawn as a bunch of roots. Find where the problem began and start there.'],
['День великого прибирання','Зорю цього дня в Індії малюють як кошик, яким відвіюють зерно від полови, а опікується нею богиня води. Переберіть речі, фотографії, контакти в телефоні.',
 'A day for a big clear-out','In India the star of this day is drawn as a basket that parts grain from chaff, and the goddess of water looks after it. Go through your things, your photos, the contacts in your phone.'],
['День справ на роки','Зорю цього дня в Індії малюють як бивень слона, а опікуються нею всі боги разом. Кажуть, перемога під нею приходить пізно, зате надовго. Починайте те, з чим житимете роками.',
 'A day for things that last','In India the star of this day is drawn as an elephant’s tusk, and all the gods look after it together. Victory under it is said to come late but stay long. Begin what you will live with for years.'],
['День, коли краще слухати','Сьогоднішню зорю в Індії малюють як вухо, бо колись знання передавали лише з уст в уста. Плануєте поїздку чи переїзд? Спершу розпитайте того, хто вже там був.',
 'A day to listen','In India the star of this day is drawn as an ear: knowledge was once passed on only by word of mouth. Planning a trip or a move? First ask someone who has been there.'],
['День музики й руху','Місяць щодня гостює в іншої зорі. Сьогоднішню в Індії малюють як барабан, а ім’я її означає «найбагатша». Не сидіть на місці: поїздка, танці, спільна справа з друзями.',
 'A day for music and movement','The Moon visits another star every day. In India today’s is drawn as a drum, and its name means “the richest”. Don’t sit still: a trip, a dance, something done together with friends.'],
['День без сповіщень','Ім’я зорі цього дня означає «сто цілителів», а малюють її в Індії як порожнє коло. Вимкніть звук у телефоні й поїдьте туди, де вас ніхто не шукатиме, хоча б на годину.',
 'A day without notifications','The name of today’s star means “a hundred healers”, and in India it is drawn as an empty circle. Mute your phone and go where nobody will look for you, if only for an hour.'],
['День сміливих рішень','Бог цього дня в Індії стоїть на одній нозі, як блискавка між небом і землею. Рубайте те, що віджило: стару домовленість, марну витрату, чужі очікування. Ніжні розмови почекають.',
 'A day for bold decisions','The Indian god of this day stands on one leg, like lightning between sky and earth. Cut what is over: an old arrangement, a useless expense, somebody’s expectations. Tender talks can wait.'],
['День для фундаменту','Бог цього дня в Індії це змій, який спить на дні океану й нікому нічого не доводить. Закладайте те, що має стояти довго, і не розповідайте про це заздалегідь.',
 'A day to lay a foundation','The Indian god of this day is a serpent asleep on the ocean floor, with nothing to prove to anyone. Lay down what must stand for long, and don’t announce it early.'],
['День добрих завершень','Це остання з 27 зір, повз які Місяць проходить за місяць. Її бог в Індії береже подорожніх. Допишіть, доробіть, побажайте комусь щасливої дороги, а ввечері зустріньтеся з друзями.',
 'A day for good endings','This is the last of the 27 stars the Moon passes in a month. In India its god protects travellers. Finish the letter, finish the job, wish someone a safe trip, and see your friends in the evening.']];

/** The Moon may meet the same star two mornings running; the second one belongs to the planet of the weekday. Sunday first. */
export const WEEKDAYS=[
['День, коли вирішуєте ви','Неділю присвятили Сонцю і в Індії, і в Римі. Візьміться за те, де останнє слово ваше.','A day when you decide','Both India and Rome gave Sunday to the Sun. Take up something where the last word is yours.'],
['День дому й рідних','Понеділок присвятили Місяцю і в Індії, і в Римі. Почніть тиждень із близьких: подзвоніть рідним, зготуйте улюблене.','A day for home and family','Both India and Rome gave Monday to the Moon. Begin the week with your own people: call the family, cook a favourite dish.'],
['День для сміливого кроку','Вівторок присвятили Марсові і в Індії, і в Римі. Беріться за те, що давно лякає, а суперечки обминайте.','A day for a brave step','Both India and Rome gave Tuesday to Mars. Take on what has long scared you, and walk around arguments.'],
['День листів і розмов','Середу присвятили Меркурієві і в Індії, і в Римі. Він опікується словами й торгівлею: пишіть, дзвоніть, домовляйтеся.','A day for letters and talks','Both India and Rome gave Wednesday to Mercury. He looks after words and trade: write, call, make arrangements.'],
['День доброї поради','Четвер присвятили Юпітерові і в Індії, і в Римі. В Індії його звуть учителем. Спитайте того, хто знає більше, або навчіть когось самі.','A day for good advice','Both India and Rome gave Thursday to Jupiter. India calls him the teacher. Ask someone who knows more, or teach someone yourself.'],
['День побачень і гарних речей','П’ятницю присвятили Венері і в Індії, і в Римі. Покличте когось на побачення, скажіть комплімент, купіть квіти.','A day for dates and pretty things','Both India and Rome gave Friday to Venus. Ask someone out, pay a compliment, buy flowers.'],
['День, щоб доробити','Суботу присвятили Сатурнові і в Індії, і в Римі. Він любить терпіння. Закінчіть одну нудну справу, і тиждень закрито.','A day to finish up','Both India and Rome gave Saturday to Saturn. He likes patience. Finish one dull job, and the week is closed.']];

/** Zodiac signs in the plural: who, to whom. */
const PEOPLE=[['Овни','Овнам','Aries'],['Тельці','Тельцям','Taurus'],['Близнюки','Близнюкам','Gemini'],['Раки','Ракам','Cancer'],['Леви','Левам','Leo'],['Діви','Дівам','Virgo'],
 ['Терези','Терезам','Libra'],['Скорпіони','Скорпіонам','Scorpio'],['Стрільці','Стрільцям','Sagittarius'],['Козороги','Козорогам','Capricorn'],['Водолії','Водоліям','Aquarius'],['Риби','Рибам','Pisces']];
export const dayNumber=date=>Math.round(Date.parse(date+'T00:00:00Z')/864e5);
/** The star at a moment of the day, and whether it was there at the same time yesterday. */
export function starAt(day,at){
 const now=day.periods.nakshatra.find(p=>Date.parse(p.startUtc)<=at&&at<Date.parse(p.endUtc)),number=(now?.value||day.sunrise.nakshatra).number;
 return {number,again:starOf(sidereal('Moon',at-864e5))===number};
}
/** The New or Full Moon that falls on this date of the city. */
const lunation=(date,zone)=>[-1,0,1].flatMap(n=>daySky(shiftDate(date,n)).aspects).find(a=>a.body==='Sun'&&(a.angle===0||a.angle===180)&&cityCivilDate(new Date(a.at),zone)===date);
/** The two longest good stretches still ahead at the time of the post, and the hour and a half tradition leaves alone. */
export function hours(day,from){
 const good=hourPlan(day,Date.parse(day.sunsetUtc)).filter(p=>p.q==='best'||p.q==='good')
  .reduce((a,p)=>{const l=a.at(-1);if(l&&l.endMs===p.startMs)l.endMs=p.endMs;else a.push({...p});return a;},[])
  .map(p=>({...p,startMs:Math.max(p.startMs,from)})).filter(p=>p.endMs-p.startMs>=30*60000)
  .sort((a,b)=>(b.endMs-b.startMs)-(a.endMs-a.startMs)).slice(0,2).sort((a,b)=>a.startMs-b.startMs);
 return {good,rahu:day.daytimeKalas.rahuKalam};
}
/** Four small things take turns. */
export function extra(date,lang,clock,zone,number=dayNumber(date)){
 const uk=lang==='uk',sky=daySky(date),turn=number%4===3&&lunation(date,zone)?1:number%4;
 const longDate=d=>new Intl.DateTimeFormat(uk?'uk-UA':'en-GB',{timeZone:'UTC',day:'numeric',month:'long'}).format(new Date(d+'T12:00:00Z'));
 if(turn===0){const c=cardOfDay(date);
  return {kind:'card',text:'🃏 '+(uk?'Карта Таро на сьогодні: ':'Tarot card for today: ')+c.name[lang]+'. '+c[lang].a,path:'tarot',label:uk?'Витягнути свою карту':'Draw your own card',card:tarotDeckArt(c.id)?.src};}
 if(turn===1){const who=(house,i)=>PEOPLE[(sky.moonSign-1+13-house)%12][i];
  return {kind:'signs',text:uk?'✨ '+who(1,0)+' сьогодні помітні всім, '+who(5,1)+' щастить у коханні, '+who(10,1)+' на роботі. А '+who(12,1)+' краще виспатися.'
   :'✨ '+who(1,2)+' gets noticed today, '+who(5,2)+' is lucky in love, '+who(10,2)+' at work. '+who(12,2)+' had better catch up on sleep.'};}
 if(turn===2)return {kind:'question',text:'💬 '+(uk?'Питання на вечір: ':'A question for tonight: ')+QUESTIONS[number%QUESTIONS.length][lang].replace(/^./,c=>uk?c.toLowerCase():c)};
 const m=nextLunation(date),light=moonLight(Date.parse(date+'T12:00:00Z')),growing=((sky.lon.Moon-sky.lon.Sun)%360+360)%360<180;
 const at=daySky(m.date).aspects.find(a=>a.body==='Sun'&&(a.angle===0||a.angle===180)).at;
 return {kind:'moon',text:'🌙 '+(uk?'Місяць '+(growing?'росте':'тане')+': сьогодні світиться '+light+' % диска. '+(m.kind==='full'?'Повня ':'Новий почнеться ')+longDate(cityCivilDate(new Date(at),zone))+' о '+clock(at)+'.'
  :'The Moon is '+(growing?'growing':'shrinking')+': '+light+'% of the disc is lit today. '+(m.kind==='full'?'Full Moon ':'New Moon ')+'on '+longDate(cityCivilDate(new Date(at),zone))+' at '+clock(at)+'.')};
}
const STEP=5*60000,up=t=>Math.ceil(t/STEP)*STEP,down=t=>Math.floor(t/STEP)*STEP;
/** The text without markup: {head, body, when, extra}. Times are rounded to five minutes, always to the safe side. */
export function dayText(day,lang,city,from){
 const uk=lang==='uk',date=day.date,clock=t=>cityClock(new Date(t).toISOString(),city.timeZone,lang);
 const span=(a,b)=>(uk?'з ':'from ')+clock(a)+(uk?' до ':' to ')+clock(b);
 const {number,again}=starAt(day,Date.parse(day.sunriseUtc)+4*3600000),star=again?WEEKDAYS[new Date(date+'T12:00:00Z').getUTCDay()]:STARS[number-1];
 let head=star[uk?0:2],body=star[uk?1:3],image=null,quiet=false;
 const meet=lunation(date,city.timeZone);
 if(meet){const full=meet.angle===180,time=clock(meet.at);image=full?'moon-full':'moon-new';
  // The lunar eclipses of 2027 only dim the Moon a little, so they stay an ordinary Full Moon here.
  if(!full&&ECLIPSE_DATES.includes(date)){quiet=true;image='eclipse-solar';
   head=uk?'Сьогодні сонячне затемнення':'A solar eclipse today';
   body=uk?'В Індії такого дня за давнім звичаєм не починають нового. Доробіть розпочате, а решту перенесіть на завтра.':'On such a day people in India by old custom begin nothing new. Finish what you have started and move the rest to tomorrow.';
  }else if(full){head=uk?'Повня: не вирішуйте зопалу':'Full Moon: don’t decide in the heat of the moment';
   body=uk?'Місяць стане повним о '+time+'. Те, що назрівало два тижні, стає видимим, а почуття на піку. Спершу подивіться, тоді вирішуйте.':'The Moon is full at '+time+'. What has been building for two weeks comes into view, and feelings peak. Look first, decide later.';
  }else{head=uk?'День, щоб загадати одне бажання':'A day to make one wish';
   body=uk?'О '+time+' починається новий Місяць. Одне чітке бажання зараз варте десяти планів. Запишіть його й перечитайте за місяць.':'The new Moon begins at '+time+'. One clear wish is worth ten plans now. Write it down and read it again in a month.';}}
 if(date.endsWith('-01-01'))head=(uk?'З Новим роком! ':'Happy New Year! ')+head;
 const {good,rahu}=hours(day,from),a=down(Date.parse(rahu.fromUtc)),b=up(Date.parse(rahu.untilUtc));
 const old=b>from?(uk?'А '+span(a,b)+' в Індії за давнім звичаєм нічого не починають.':'But '+span(a,b)+' people in India by old custom begin nothing.'):'';
 const when=(good.length?(uk?'Добрий час почати нове: ':'A good time to begin something: ')+good.map(p=>span(up(p.startMs),down(p.endMs))).join(uk?' або ':' or ')+'.':uk?'Нове сьогодні краще не починати, доробіть розпочате.':'Better finish old things today than begin new ones.')+(old?' '+old:'')+(uk?' Час київський.':' London time.');
 return {date,head,body,when:quiet?null:'🕘 '+when,extra:extra(date,lang,clock,city.timeZone),image};
}
