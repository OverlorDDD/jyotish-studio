/** Birth book, the D60 chapter. In the Shodashavarga scheme this chart weighs more than any other (4 of 20), so it gets a chapter of its own.
 * Client sentences carry no astrological terms; the names of the sixty parts appear only in the evidence.
 * Names and order: Brihat Parashara Hora Shastra 6, forward in odd signs and backward in even ones. Published lists disagree
 * about the nature of seven parts (5, 6, 13, 16, 27, 52, 56); those count as neither kind nor harsh. */
import type {Planet} from './reader10-facts.ts';
type T={uk:string;en:string};
const rows=(x:string,n:number):T[]=>{const r=x.trim().split('\n').map(s=>{const [uk,en]=s.split(' | ');if(!uk||!en)throw Error('Birth book text: '+s);return {uk:uk.trim(),en:en.trim()};});if(r.length!==n)throw Error('Birth book rows '+r.length+' of '+n);return r;};
const UK='Гхора,Ракшаса,Дева,Кубера,Якша,Кіннара,Бхрашта,Кулагхна,Гарала,Вахні,Майя,Пурішака,Апампаті,Марут,Кала,Сарпа,Амріта,Інду,Мріду,Комала,Херамба,Брахма,Вішну,Махешвара,Дева,Ардра,Калінаша,Кшітішвара,Камалакара,Гуліка,Мрітью,Кала,Давагні,Гхора,Яма,Кантака,Судха,Амріта,Пурначандра,Вішадагдха,Куланаша,Вамшакшая,Утпата,Кала,Саумья,Комала,Шітала,Караладамштра,Чандрамукхі,Правіна,Калагні,Дандаюдха,Нірмала,Саумья,Крура,Атішітала,Амріта,Пайодхі,Бхрамана,Чандрарекха'.split(',');
const EN='Ghora,Rakshasa,Deva,Kubera,Yaksha,Kinnara,Bhrashta,Kulaghna,Garala,Vahni,Maya,Purishaka,Apampati,Marut,Kala,Sarpa,Amrita,Indu,Mridu,Komala,Heramba,Brahma,Vishnu,Maheshvara,Deva,Ardra,Kalinasha,Kshitishvara,Kamalakara,Gulika,Mrityu,Kala,Davagni,Ghora,Yama,Kantaka,Sudha,Amrita,Purnachandra,Vishadagdha,Kulanasha,Vamshakshaya,Utpata,Kala,Saumya,Komala,Shitala,Karaladamshtra,Chandramukhi,Pravina,Kalagni,Dandayudha,Nirmala,Saumya,Krura,Atishitala,Amrita,Payodhi,Bhramana,Chandrarekha'.split(',');
const HARSH=new Set([1,2,7,8,9,10,11,12,15,30,31,32,33,34,35,36,40,41,42,43,44,48,51,55,59]),DISPUTED=new Set([5,6,13,16,27,52,56]);
/** The half-degree part of a sign: its number, name and nature (1 kind, -1 harsh, 0 where the lists disagree). */
export function sixtieth(sign:number,degrees:number){
 const step=Math.min(59,Math.floor(degrees*2+1e-9))+1,number=sign%2?step:61-step;
 return {number,name:{uk:UK[number-1],en:EN[number-1]},nature:HARSH.has(number)?-1:DISPUTED.has(number)?0:1};
}
/** How the deepest layer relates to the visible one. */
export const DEEP_LEAD=(([both,deeper,doubt,even,hard])=>({both,deeper,doubt,even,hard}))(rows(`
Зовнішнє й глибинне у вас згодні. Те, що люди бачать у вас, має міцне коріння. | The outer and the deep in you agree. What people see in you has firm roots.
Коріння у вас міцніше, ніж здається з подій. Після невдач ви підводитеся, навіть коли самі в це не вірите. | Your roots are stronger than events suggest. You get up after failures even when you do not believe you will.
Можливостей у вас багато, а всередині сидить старий сумнів. Він і вирішує, скільки з них ви візьмете. | You have many opportunities, and an old doubt sits inside. It decides how many of them you will take.
Глибинний шар нічого не вирішує за вас. Звички, які ви виробите самі, важитимуть більше за початкові дані. | The deepest layer decides nothing for you. Habits you build yourself will weigh more than what you started with.
І ззовні, і в глибині вам дісталося непросте. Усе, що ви збудуєте, буде зароблене вами. | Both outside and deep down you were given something difficult. Everything you build will be earned by you.`,5));
/** What moves you from the depth: by the rising sign of D60. */
export const DEEP_ROOT=rows(`
У глибині ви боєць. Ви оживаєте, коли треба почати першим, і сумуєте, коли все вирішили без вас. | Deep down you are a fighter. You come alive when someone must start first and feel low when everything was decided without you.
У глибині вам потрібна твердь: свій дім, запас, люди, які не зникають. Без цього ви не ризикуєте, хоч би що казали вголос. | Deep down you need firm ground: your own home, reserves, people who do not disappear. Without it you take no risks, whatever you say aloud.
У глибині вас веде цікавість. Ви лишаєтеся там, де є про що говорити, і йдете, коли запитання скінчилися. | Deep down curiosity leads you. You stay where there is something to talk about and leave when the questions run out.
У глибині ви бережете своїх. Більшість ваших великих рішень про те, щоб комусь було безпечно. | Deep down you protect your own. Most of your big decisions are about someone being safe.
У глибині вам треба, щоб вас бачили. Непомічена праця гасить вас швидше, ніж важка. | Deep down you need to be seen. Unnoticed work puts you out faster than hard work.
У глибині ви лагодите світ. Спокій приходить, коли після вас щось запрацювало краще. | Deep down you repair the world. Calm comes when something works better after you.
У глибині ви шукаєте свою людину. Наодинці ви багато вмієте, але радіти любите вдвох. | Deep down you look for your person. You can do much alone, but you like to be glad together.
У глибині ви не вірите першому поясненню. Вам треба дійти до дна, навіть коли там неприємно. | Deep down you do not trust the first explanation. You must reach the bottom even when it is unpleasant there.
У глибині вам потрібен сенс. Вигідна справа без нього для вас довша за важку. | Deep down you need meaning. A profitable task without it feels longer to you than a hard one.
У глибині ви будуєте надовго. Вам важливо лишити те, що стоятиме й без вас. | Deep down you build for the long term. It matters to you to leave something that will stand without you.
У глибині ви не вписуєтеся в ряд і не хочете. Думати по-своєму вам дорожче, ніж бути як усі. | Deep down you do not fit the row and do not want to. Thinking your own way is dearer to you than being like everyone.
У глибині ви відчуваєте чуже як своє. Звідси ваша доброта, звідси ж і втома від людей. | Deep down you feel what is others’ as your own. Your kindness comes from here, and so does your tiredness of people.`,12);
/** The theme life returns to: the house of D60 where the lord of the birth lagna stands. */
export const DEEP_THREAD=rows(`
Життя знову й знову повертає вас до себе. Чужі відповіді вам не підходять, доводиться шукати власні. | Life returns you to yourself again and again. Other people’s answers do not suit you, so you look for your own.
Життя знову й знову повертає вас до грошей і слова. Тут ви вчитеся тримати: обіцянку, запас, думку при собі. | Life returns you to money and to your word again and again. Here you learn to keep: a promise, a reserve, a thought to yourself.
Життя знову й знову повертає вас до сміливості. Воно ставить вас туди, де треба заговорити першим. | Life returns you to courage again and again. It puts you where someone must speak first.
Життя знову й знову повертає вас додому. Де б ви не були, запитання «де моє місце» лишається головним. | Life returns you home again and again. Wherever you are, the question “where is my place” stays the main one.
Життя знову й знову повертає вас до творіння. Вам треба щось створити або когось навчити, інакше успіх здається чужим. | Life returns you to creating again and again. You need to make something or teach someone, or success feels like someone else’s.
Життя знову й знову повертає вас до подолання. Легкий шлях дістається вам рідко, зате ви знаєте ціну кожній перемозі. | Life returns you to overcoming again and again. The easy road is rarely yours, but you know the price of every victory.
Життя знову й знову повертає вас до стосунків. Найважливіше про себе ви дізнаєтеся від того, хто поруч. | Life returns you to relationships again and again. You learn the most important things about yourself from the one beside you.
Життя знову й знову повертає вас до перемін. Ви не раз починаєте спочатку, і щоразу з глибшого місця. | Life returns you to change again and again. You start over more than once, each time from a deeper place.
Життя знову й знову повертає вас до віри й навчання. Без учителя або великої мети ви кружляєте на місці. | Life returns you to faith and learning again and again. Without a teacher or a large aim you go in circles.
Життя знову й знову повертає вас до справи. Ви відчуваєте обов’язок перед чимось більшим за зарплату. | Life returns you to your work again and again. You feel a duty to something larger than a salary.
Життя знову й знову повертає вас до людей. Ваші бажання збуваються через спільноту. | Life returns you to people again and again. Your wishes come true through a community.
Життя знову й знову повертає вас до самоти. Найчесніші рішення ви ухвалюєте, коли навколо тихо. | Life returns you to solitude again and again. You make your most honest decisions when it is quiet around.`,12);
const pair=(x:string)=>{const [gift,debt]=rows(x,2);return {gift,debt};};
/** gift: comes as if you had always known it. debt: has to be learned anew. */
export const DEEP_FORCE:Record<Planet,{gift:T;debt:T}>={
 Sun:pair(`Вам не треба нікому доводити, що ви чогось варті. | You do not need to prove to anyone that you are worth something.
Ви міряєте себе чужою оцінкою. Відвикати доводиться роками. | You measure yourself by other people’s opinion. Unlearning it takes years.`),
 Moon:pair(`Ви розумієте людей без слів, і цьому вас ніхто не вчив. | You understand people without words, and nobody taught you this.
Стара тривога приходить без причини. Навчіться її впізнавати, і вона слабшатиме. | An old worry comes without a reason. Learn to recognise it, and it will weaken.`),
 Mars:pair(`Коли інші завмирають, ви дієте. | When others freeze, you act.
Гнів у вас старший за привід. Спершу пауза, потім відповідь. | Your anger is older than its cause. First a pause, then an answer.`),
 Mercury:pair(`Ви швидко схоплюєте суть і знаходите потрібне слово. | You quickly catch the point and find the right word.
Думки ходять по колу. Запишіть рішення, і коло розірветься. | Your thoughts go in circles. Write the decision down, and the circle breaks.`),
 Jupiter:pair(`У скруті поруч з’являється порада або людина, яка допомагає. | In trouble, advice or a helping person appears beside you.
Вам важко довіряти вчителям і власному досвіду. Перевіряйте, але не відкидайте все одразу. | You find it hard to trust teachers and your own experience. Check, but do not reject everything at once.`),
 Venus:pair(`Вас легко любити, і ви вмієте любити у відповідь. | You are easy to love, and you know how to love back.
Вас тягне до тих, чию прихильність треба заслужити. Шукайте людей, із якими просто. | You are drawn to those whose affection must be earned. Look for people with whom it is simple.`),
 Saturn:pair(`Терпіння вам дано від початку. Довга дорога вас не лякає. | Patience was given to you from the start. A long road does not frighten you.
Ви несете чужі обов’язки, ніби борг. Частину можна віддати. | You carry other people’s duties like a debt. Some of them can be given back.`),
 Rahu:pair(`Нове й чуже вас не лякає. Там ви швидко знаходите своє місце. | The new and the foreign do not frighten you. You quickly find your place there.
Бажання не вщухає й після перемоги. Вирішіть наперед, скільки вам досить. | The desire does not settle even after a victory. Decide in advance how much is enough.`),
 Ketu:pair(`Ви вмієте відпустити вчасно й без жалю. | You know how to let go in time and without regret.
Ви йдете раніше, ніж справа дає плід. Лишіться ще на крок. | You leave before the work bears fruit. Stay one step longer.`)};
