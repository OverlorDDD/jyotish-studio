/** Birth book, client layer: planets in a house and the lord of a house by placement, in everyday words.
 * Houses 2, 4, 7, 9 and 10 reuse the tables of the website reading. One line = one entry, "uk | en".
 * Boundaries: no claims about death, illness, fertility or guaranteed events. */
type T={uk:string;en:string};
const lines=(text:string,n:number):readonly T[]=>{const rows=text.trim().split('\n').map(r=>{const [uk,en]=r.split(' | ');return {uk:uk.trim(),en:en?.trim()};});if(rows.length!==n||rows.some(r=>!r.uk||!r.en))throw Error('Birth book table: '+rows.length+' of '+n);return rows;};
/** Order: Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu, Ketu. */
export const OCCUPANT:Record<number,readonly T[]>={
1:lines(`
Вас помічають, щойно ви заходите. Ви звикли вирішувати самі й погано терпите, коли вами керують. | People notice you as soon as you walk in. You are used to deciding for yourself and dislike being managed.
Усе, що ви відчуваєте, видно на обличчі. Настрій змінюється за день кілька разів, зате люди швидко вам довіряють. | Everything you feel shows on your face. Your mood changes several times a day, but people trust you quickly.
Ви швидкі, прямі й легко спалахуєте. Діяти для вас простіше, ніж чекати. | You are quick, direct and easily fired up. Acting is simpler for you than waiting.
Ви швидко схоплюєте, багато говорите й виглядаєте молодшими за свій вік. | You grasp things fast, talk a lot and look younger than your age.
До вас ідуть по пораду. Ви щедрі й схильні обіцяти більше, ніж встигаєте. | People come to you for advice. You are generous and tend to promise more than you can manage.
Ви приємні в спілкуванні, стежите за собою й не любите грубості. Заради миру можете поступитися тим, чим не варто. | You are pleasant company, care about how you look and dislike rudeness. To keep the peace you may give up what you should keep.
Ви серйозні, стримані й рано подорослішали. Люди спершу вважають вас холодними, а потім найнадійнішими. | You are serious, reserved and grew up early. People first find you cold and later find you the most reliable.
Ви не схожі на свою родину чи середовище. Вам потрібне визнання, і заради нього ви здатні на різкі повороти. | You are unlike your family or surroundings. You need recognition and can turn your life sharply to get it.
Вам важко пояснити, хто ви, навіть собі. Ви легко відмовляєтеся від того, за що інші тримаються. | It is hard for you to explain who you are, even to yourself. You easily let go of what others cling to.`,9),
3:lines(`
Ви говорите впевнено й не боїтеся публіки. У колі братів, сестер чи друзів хочете бути головними. | You speak with confidence and do not fear an audience. Among siblings or friends you want to lead.
Ви відважуєтеся на крок, коли є настрій. Без нього навіть просте листування лежить тижнями. | You dare when you are in the mood. Without it even a simple reply waits for weeks.
Сміливості вам не позичати. Ви починаєте там, де інші ще радяться, і часом сперечаєтеся з близькими через дрібниці. | You have courage to spare. You start while others are still discussing, and at times argue with those close to you over trifles.
Слово у вас робочий інструмент: тексти, продажі, викладання, перемовини йдуть легко. | Words are your working tool: texts, sales, teaching and negotiations come easily.
Ви радите охоче й багато, а от самі дієте рідше, ніж говорите. | You advise gladly and often, but act less than you speak.
У вас гарний голос, стиль або рука. Близькі для вас радше друзі, ніж родичі. | You have a good voice, style or hand. Your siblings and cousins are friends more than relatives.
Ви довго збираєтеся, зате не кидаєте. З братами чи сестрами стосунки стримані або на вас лежить відповідальність за них. | You take long to start but do not quit. With brothers or sisters things are reserved, or you carry responsibility for them.
Ви берете нахабністю в доброму сенсі: пишете незнайомим, пробуєте нове, ризикуєте. | You win by healthy audacity: you write to strangers, try new things, take risks.
Ви не любите переконувати й доводити. Краще зробите мовчки, і про це ніхто не дізнається. | You dislike persuading and proving. You would rather do it quietly, and then no one finds out.`,9),
5:lines(`
Ви хочете створити щось під власним іменем. Похвала вас окриляє, а байдужість ранить більше, ніж критика. | You want to create something under your own name. Praise lifts you, and indifference hurts more than criticism.
Уява у вас жива, до дітей і творчості ви ставитеся серцем. Закохуєтеся швидко. | Your imagination is alive, and you treat children and creative work with your heart. You fall in love quickly.
Ви вирішуєте миттєво й любите азарт. Саме тому ставки, ігри та ризиковані вкладення не для вас. | You decide in an instant and love excitement. That is exactly why bets, games and risky investments are not for you.
Розум у вас гострий і грайливий: добре вчите інших, жартуєте, вигадуєте. | Your mind is sharp and playful: you teach, joke and invent well.
У вас добре судження. Люди питають вашої думки, і вона часто виявляється слушною. | Your judgement is good. People ask what you think, and you often prove right.
У вас є смак і романтика. Творчість здатна приносити гроші, якщо ви доводите її до кінця. | You have taste and romance. Creative work can bring money if you finish it.
Ви рідко дозволяєте собі гратися. Творчість і тема дітей для вас передусім відповідальність, радість приходить згодом. | You rarely let yourself play. Creativity and children mean responsibility first, and joy comes later.
Ви мислите не так, як вас учили. Ідеї сміливі, але половину з них варто перевірити цифрами. | You do not think the way you were taught. Your ideas are bold, but half of them need checking with figures.
Ви знаєте відповідь раніше, ніж можете її пояснити. Власні творіння легко знецінюєте. | You know the answer before you can explain it. You easily devalue what you have made.`,9),
6:lines(`
На роботі ви перемагаєте впертістю. Конкуренти вас злять і водночас роблять сильнішими. | At work you win by persistence. Rivals annoy you and also make you stronger.
Чужі прохання ви берете близько до серця, тому часто працюєте за двох. Напруга одразу псує сон або апетит. | You take other people’s requests to heart, so you often work for two. Tension quickly spoils your sleep or appetite.
У суперечці з вами краще не змагатися. Ви берете складну роботу й закриваєте її швидше за всіх. | It is better not to compete with you in a dispute. You take hard work and close it faster than anyone.
Ви бачите помилки, яких не помічають інші. Через це вас цінують і через це ви багато хвилюєтеся. | You see mistakes others miss. That is why you are valued and also why you worry a lot.
Ви допомагаєте охоче, і цим користуються. Перевіряйте, кому даєте в борг. | You help gladly, and people make use of it. Check whom you lend to.
Стосунки й робота у вас змішуються. Доводиться миритися з тими, хто вам неприємний. | Relationships and work get mixed up for you. You have to get along with people you do not like.
Ви витримуєте роботу, від якої інші тікають. Режим і порядок для вас важливіші за натхнення. | You endure work that others run from. Routine and order matter more to you than inspiration.
Вас важко обіграти: ви знаходите нестандартний хід. Старі правила й чужі інструкції вас дратують. | You are hard to beat: you find an unusual move. Old rules and other people’s instructions irritate you.
Ворогів ви не тримаєте в голові, і вони відступають. Зате дрібні борги й папери легко забуваєте. | You do not keep enemies in mind, and they give up. But you easily forget small debts and paperwork.`,9),
8:lines(`
Впевненість у собі ви будували через втрати й перерви. Зате чужа криза вас не лякає. | You built your confidence through losses and breaks. In return, another person’s crisis does not scare you.
Ви відчуваєте приховане й довго носите в собі те, про що мовчать інші. Переживання варто проговорювати вголос. | You sense what is hidden and carry for long what others keep silent about. Say your worries out loud.
Ви кидаєтеся в небезпечне, не рахуючи ризику. З чужими грошима й різкими рішеннями будьте повільнішими. | You rush into danger without counting the risk. Be slower with other people’s money and with sharp decisions.
Ви вмієте докопатися до суті. Дослідження, аналіз, розслідування дають вам більше, ніж рутина. | You know how to get to the bottom of things. Research, analysis and investigation give you more than routine.
У скрутну мить вас щось підстраховує: людина, порада або заощадження, про які забули. | In a hard moment something backs you up: a person, advice or savings you had forgotten.
Близькість для вас глибока й непроста. Партнер може впливати на ваші гроші більше, ніж ви думаєте. | Intimacy for you is deep and not simple. A partner may affect your money more than you think.
Зміни приходять повільно й вимагають терпіння. Ви витримуєте довгі важкі періоди краще за інших. | Changes come slowly and demand patience. You endure long hard periods better than others.
Життя кілька разів різко міняє вам маршрут. Те, що здавалося провалом, часто виявлялося дверима. | Life sharply changes your route several times. What looked like failure often proved to be a door.
Вас тягне до таємного й незрозумілого. Раптові розриви ви переживаєте мовчки. | You are drawn to the hidden and unexplained. You live through sudden breaks in silence.`,9),
11:lines(`
Серед ваших знайомих є люди з владою або іменем, і вони готові вам допомогти. | Among your acquaintances are people with power or a name, and they are ready to help you.
Знайомих у вас багато, а друзі змінюються разом із вашими періодами. Прибуток теж іде хвилями. | You have many acquaintances, and friends change with your periods of life. Income also moves in waves.
Ви досягаєте мети натиском. Друзі у вас активні, і з ними ж ви найчастіше сваритеся. | You reach goals by pressure. Your friends are active, and they are the ones you quarrel with most.
Корисні знайомства ви заводите легко, і вони приносять гроші. | You make useful contacts easily, and they bring money.
Друзі відкривають вам двері. Великі бажання збуваються частіше, ніж дрібні. | Friends open doors for you. Big wishes come true more often than small ones.
Вас люблять у компаніях. Приємні люди й приємні речі приходять до вас разом. | You are liked in company. Pleasant people and pleasant things reach you together.
Друзів мало, зате на все життя. Великі прибутки приходять у другій половині шляху й тримаються. | You have few friends, but for life. Large gains come in the second half of the road and stay.
Ви вмієте отримувати більше, ніж просили. Питання лише в тому, коли зупинитися. | You know how to get more than you asked for. The only question is when to stop.
Прибуток вас не гріє. Ви можете відійти від компанії чи проєкту якраз тоді, коли він став вигідним. | Profit does not warm you. You may leave a company or project just when it becomes profitable.`,9),
12:lines(`
Ви віддаєте багато сил тому, чого ніхто не бачить. Визнання може прийти далеко від місця, де ви виросли. | You give much strength to what no one sees. Recognition may come far from where you grew up.
Вам потрібна самота, щоб відновитися. Без неї ви стаєте тривожними й погано спите. | You need solitude to recover. Without it you become anxious and sleep badly.
Злість ви ховаєте, і вона виходить втомою або різкими витратами. Давайте їй вихід у русі. | You hide anger, and it comes out as fatigue or sudden spending. Give it a way out through movement.
Найкращі думки приходять наодинці або вночі. Угоди й папери перевіряйте двічі. | Your best thoughts come alone or at night. Check deals and paperwork twice.
Ви щедрі до слабших, і щось вас береже в чужих місцях. Рахувати витрати вам нудно. | You are generous to the weak, and something protects you in foreign places. Counting expenses bores you.
Ви любите затишок, подорожі й приємні витрати. Почуття часто показуєте лише наодинці. | You love comfort, travel and pleasant spending. You often show feelings only in private.
Ви погано відпочиваєте: навіть у відпустці думаєте про справи. Довгі самотні періоди вас загартовують. | You rest badly: even on holiday you think about work. Long lonely periods temper you.
Вас манить чуже: інші країни, культури, світи. Легко втратити міру у витратах або мріях. | You are drawn to what is foreign: other countries, cultures, worlds. It is easy to lose measure in spending or dreams.
Ви легко обходитеся без зайвого. Тиша для вас природний стан, а не покарання. | You easily live without extras. Silence is a natural state for you, not a punishment.`,9)};
/** Twelve entries: the lord of the house stands in house 1…12. */
export const LORD:Record<number,readonly T[]>={
3:lines(`
Ви берете все ініціативою. Двері відчиняються, коли ви стукаєте самі. | You win everything by initiative. Doors open when you knock yourself.
Ви вмієте перетворити слово на гроші, хоча після ривка довго відпочиваєте. | You can turn words into money, though you rest long after each push.
Сміливість у вас своя, а не позичена. На близьких можна спертися, але вирішуєте ви. | Your courage is your own, not borrowed. You can lean on those close to you, but you decide.
Ви сміливі заради свого дому. Щоб ризикнути, вам треба знати, куди повертатися. | You are brave for the sake of your home. To take a risk you need to know where to return.
Сміливість виходить у творчості: ви показуєте себе через те, що робите руками, голосом або текстом. | Your courage comes out in creative work: you show yourself through what you do with hands, voice or text.
Ви найсильніші в боротьбі. Без суперника або складного завдання запал зникає. | You are strongest in a contest. Without a rival or a hard task the drive disappears.
Сміливості вам додає партнер. Наодинці ви вагаєтеся довше, ніж удвох. | A partner gives you courage. Alone you hesitate longer than together.
Ініціатива приходить після потрясінь. Поки все спокійно, ви відкладаєте. | Initiative comes after a shock. While all is calm, you postpone.
Ви відважні там, де вірите. За чужу ідею не поворухнете й пальцем. | You are bold where you believe. For someone else’s idea you will not lift a finger.
Ваші слова й ініціативу помічають на роботі. Пропонуйте першими. | Your words and initiative are noticed at work. Be the first to offer.
Ваші зусилля окупаються. Кожне нове знайомство може стати вигодою. | Your efforts pay off. Every new acquaintance may turn into a gain.
Сили йдуть на починання, про які ніхто не знає. Розповідайте про зроблене. | Your strength goes into undertakings no one knows about. Tell people what you have done.`,12),
5:lines(`
Ваш розум і є вашим талантом. Те, що ви вигадали самі, працює краще за готові поради. | Your mind is your talent. What you invent yourself works better than ready advice.
Творчість і знання здатні вас годувати. Просіть за них гроші. | Creativity and knowledge can feed you. Ask money for them.
Ви думаєте в русі: пишете, говорите, пробуєте. Ідея без дії у вас псується. | You think in motion: writing, talking, trying. An idea without action goes stale.
Радість ви знаходите вдома. Творити найлегше у своєму просторі, серед своїх. | You find joy at home. It is easiest to create in your own space, among your own people.
У вас ясний розум і природна творча жилка. Довіряйте першій думці. | You have a clear mind and a natural creative streak. Trust your first thought.
Талант приходить через роботу, а не через натхнення. Перші спроби вас розчаровують, десята вдається. | Talent comes through work, not inspiration. First attempts disappoint you, the tenth succeeds.
Закоханість у вас переростає у щось серйозне. Найкращі ідеї народжуються в розмові з партнером. | Falling in love turns into something serious for you. Your best ideas are born in talk with a partner.
Творчість приходить через сумніви й перерви. Радість доводиться дозволяти собі свідомо. | Creativity comes through doubts and breaks. You have to allow yourself joy on purpose.
Вам щастить у навчанні й з учителями. Ваші ідеї більші за побут. | You are lucky in study and with teachers. Your ideas are larger than everyday life.
Ви створені робити ім’я на власних ідеях. Посада без творчості вас душить. | You are made to build a name on your own ideas. A position without creativity stifles you.
Ваші задуми приносять прибуток, а друзі стають першими глядачами й клієнтами. | Your ideas bring profit, and friends become your first audience and clients.
Уява у вас багата, але далека від грошей. Щоб задум ожив, комусь треба стежити за строками. | Your imagination is rich but far from money. For an idea to live, someone has to watch the deadlines.`,12),
6:lines(`
Ви самі собі найсуворіший начальник. Берете на себе зайве й потім злитеся. | You are your own strictest boss. You take on too much and then get angry.
Борги й сімейні суперечки ходять у вас поруч. Записуйте домовленості навіть із рідними. | Debts and family disputes walk side by side for you. Write down agreements even with relatives.
Суперечки ви виграєте словом. Частину з них можна було й не починати. | You win disputes with words. Some of them need not have been started.
Робочі клопоти ви приносите додому. Відокремте хоча б один вечір. | You bring work troubles home. Keep at least one evening apart.
Ви хвилюєтеся через дрібниці й плутаєте змагання з радістю. | You worry over details and confuse competition with joy.
З конкурентами й труднощами ви справляєтеся краще за більшість. Криза вас збирає. | You cope with rivals and difficulties better than most. A crisis pulls you together.
Напруга з роботи б’є по стосунках. Партнер не повинен бути вашим суперником. | Tension from work hits your relationships. A partner should not be your rival.
Проблеми, яких ви боялися, часто розчиняються самі. Не поспішайте платити за чужі помилки. | The problems you feared often dissolve by themselves. Do not hurry to pay for other people’s mistakes.
Ви сперечаєтеся з авторитетами й через це вчитеся довшим шляхом. | You argue with authorities and so learn by the longer road.
Ваша кар’єра росте на складних завданнях. Там, де всім легко, вас не помітять. | Your career grows on hard tasks. Where everyone finds it easy, you will not be noticed.
Гроші приходять через чужі проблеми, які ви вмієте вирішувати. З друзями боргів краще не мати. | Money comes through other people’s problems that you can solve. Better have no debts with friends.
Супротивники втрачають до вас інтерес. Головне, самі не витрачайте сили на старі образи. | Opponents lose interest in you. Just do not spend strength on old grievances yourself.`,12),
8:lines(`
Ви змінюєтеся разом із кожною кризою і щоразу стаєте іншою людиною. | You change with every crisis and each time become a different person.
Гроші можуть зникати й приходити раптово. Запас на пів року заспокоїть вас більше, ніж більший дохід. | Money may vanish and arrive suddenly. Six months of savings will calm you more than a higher income.
Перерви в планах ви сприймаєте як знак зупинитися. Часто це лише пауза. | You take interruptions as a sign to stop. Often it is only a pause.
Дім і рідні пов’язані з важкими змінами. Спокій приходить, коли ви дозволяєте старому піти. | Home and family are tied to hard changes. Peace comes when you let the old go.
Ви думаєте глибоко й часом похмуро. Перевіряйте страх фактами. | You think deeply and at times darkly. Check fear against facts.
Труднощі з’їдають одна одну: з поганої ситуації ви виходите з вигодою. | Difficulties consume each other: you leave a bad situation with a gain.
Стосунки проходять через справжні випробування. Таємниці у вашій парі коштують дорого. | Relationships go through real trials. Secrets in your couple cost a lot.
Ви витривалі й умієте берегти таємниці. У кризу на вас можна спертися. | You are enduring and can keep secrets. People can lean on you in a crisis.
Віру й погляди ви змінюєте через втрати. Те, що лишається, справді ваше. | You change your beliefs through losses. What remains is truly yours.
У роботі бувають різкі повороти: зміна професії чи керівника. Тримайте запасний план. | Work brings sharp turns: a change of profession or of boss. Keep a plan in reserve.
Прибуток приходить із затримкою або через чужі кошти. Не рахуйте гроші, яких ще немає. | Gains come late or through other people’s funds. Do not count money you do not have yet.
Втрати вас звільняють. Після них ви живете легше, ніж до них. | Losses free you. After them you live more lightly than before.`,12),
11:lines(`
Ви досягаєте того, чого справді хочете. Складніше вирішити, чого саме. | You get what you truly want. Deciding what it is proves harder.
Прибуток осідає у вас, а не протікає крізь пальці. | Gains settle with you and do not slip through your fingers.
Бажання збуваються, коли ви про них говорите й просите. | Wishes come true when you speak of them and ask.
Прибуток ви вкладаєте в дім і рідних. Друзі для вас майже родина. | You put gains into home and family. Friends are almost relatives to you.
Радість і прибуток у вас ходять разом: заробляєте тим, що любите. | Joy and profit go together for you: you earn by what you love.
Кожен прибуток доводиться відпрацювати. Легкі гроші у вас не затримуються. | Every gain has to be earned. Easy money does not stay with you.
Вигода приходить через партнера або клієнтів. Працювати вдвох вам вигідніше. | Benefit comes through a partner or clients. Working in a pair pays off better for you.
Прибуток приходить ривками, після довгих пауз. Друзі можуть підвести саме в грошах. | Gains come in bursts after long pauses. Friends may let you down precisely over money.
Вам допомагають старші й досвідчені. Удача приходить через тих, кого ви поважаєте. | Older and experienced people help you. Luck comes through those you respect.
Кар’єра прямо веде до прибутку. Ваші найкращі зв’язки з роботи. | Your career leads straight to profit. Your best contacts come from work.
У вас широке коло корисних людей і добрий нюх на вигоду. | You have a wide circle of useful people and a good nose for benefit.
Зароблене ви легко віддаєте: на подорожі, на допомогу, на мрії. | You easily give away what you earn: on travel, on helping, on dreams.`,12),
12:lines(`
Ви віддаєте більше, ніж берете, і помічаєте це, коли сил уже немає. | You give more than you take and notice it when your strength is gone.
Гроші витікають непомітно. Один тиждень записів покаже куди. | Money leaks unnoticed. One week of notes will show where.
Ви витрачаєте сили на чужі прохання й поїздки. Вмійте сказати «ні» одразу. | You spend strength on other people’s requests and errands. Learn to say no at once.
Дім коштує вам дорого, а відпочити в ньому виходить не завжди. | Your home costs you a lot, and you do not always manage to rest in it.
Ви витрачаєте на радощі, творчість і дітей і не шкодуєте про це. | You spend on pleasures, creativity and children and do not regret it.
Зайві витрати ви врешті обертаєте на користь. Стара втрата стає корисним досвідом. | You finally turn extra expenses to advantage. An old loss becomes useful experience.
Стосунки вимагають вкладень і часом відстані. Залишайте собі власний простір. | Relationships demand investment and at times distance. Keep a space of your own.
Те, що ви втратили, рідко було вам потрібне. Відпускати ви вмієте. | What you lost was rarely needed. You know how to let go.
Ви охоче витрачаєте на подорожі, навчання й добрі справи. | You gladly spend on travel, study and good causes.
Робота може бути далеко, за кордоном або за лаштунками. Вона забирає більше сил, ніж здається. | Work may be far away, abroad or behind the scenes. It takes more strength than it seems.
Вкладене колись повертається прибутком, хоч і не скоро. | What you once invested returns as a gain, though not soon.
Ви вмієте відновлюватися в тиші. Далекі місця вам на користь. | You know how to recover in silence. Distant places do you good.`,12)};
/** Jupiter, Saturn and Mars look at the house. Other areas use the table of the website reading. */
export const LOOK:Record<number,readonly T[]>={
1:lines(`
Поруч часто опиняється людина, яка вчасно підкаже. | Someone who gives timely advice is often near you.
Ви до себе суворіші, ніж треба. | You are stricter with yourself than necessary.
Вас легко розпалити, і відповідаєте ви різко. | You are easily provoked and answer sharply.`,3),
3:lines(`
Добра порада додає вам сміливості. | Good advice gives you courage.
Перед першим кроком ви надто довго зважуєте. | You weigh things too long before the first step.
Ви пишете й говорите гостріше, ніж хотіли. | You write and speak more sharply than you meant to.`,3),
5:lines(`
Ваші ідеї хтось завжди готовий підтримати. | Someone is always ready to support your ideas.
Ви не дозволяєте собі радості, поки не зроблено всі справи. | You do not allow yourself joy until every task is done.
Ви вирішуєте швидко, а обдумуєте потім. | You decide fast and think later.`,3),
6:lines(`
У складній роботі знаходиться той, хто допоможе. | In hard work someone turns up to help.
Навантаження росте поволі, і ви помічаєте його запізно. | The load grows slowly, and you notice it too late.
Ви не поступаєтеся навіть там, де це нічого не коштує. | You do not yield even where it costs nothing.`,3),
8:lines(`
У кризу вам щастить на порядних людей. | In a crisis you are lucky to meet decent people.
Зміни ви відтягуєте до останнього. | You put changes off to the last moment.
Ви робите різкі рухи тоді, коли треба завмерти. | You make sharp moves when you should stand still.`,3),
11:lines(`
Впливові знайомі до вас прихильні. | Influential acquaintances are well disposed to you.
Результат приходить пізніше, зате лишається. | The result comes later but stays.
Ви досягаєте цілі, але можете дорогою втратити друга. | You reach the goal but may lose a friend on the way.`,3),
12:lines(`
Навіть витрати вчать вас чогось корисного. | Even expenses teach you something useful.
Відпочинок ви вважаєте лінощами й тому втомлюєтеся. | You take rest for laziness and so grow tired.
Під настрій ви витрачаєте більше, ніж планували. | In the mood of the moment you spend more than planned.`,3)};
