/** Birth book, client layer: twelve areas of life. The heart is `join`: what happens when the main chart and
 * the topical chart agree or argue. No astrological terms here; the evidence is written separately. */
type T={uk:string;en:string};
const p=(s:string):T=>{const [uk,en]=s.split(' | ');if(!uk||!en)throw Error('Birth book text: '+s);return {uk:uk.trim(),en:en.trim()};};
/** agree: both good. grow: the topical chart is better. fade: it is weaker. even: it adds little. hard: both weak. */
export type Join='agree'|'grow'|'fade'|'even'|'hard';
export type BookArea={house:number;chart:number;support:readonly number[];karaka:'Sun'|'Moon'|'Mars'|'Mercury'|'Jupiter'|'Venus'|'Saturn';
 title:T;about:T;name:T;lead:{strong:T;mixed:T;hard:T};join:Record<Join,T>;advice:{strong:T;weak:T};plus:T;minus:T};
const area=(house:number,chart:number,support:number[],karaka:BookArea['karaka'],x:string):BookArea=>{
 const r=x.trim().split('\n').map(p);if(r.length!==15)throw Error('Birth book area '+house+': '+r.length);
 return {house,chart,support,karaka,title:r[0],about:r[1],name:r[2],lead:{strong:r[3],mixed:r[4],hard:r[5]},join:{agree:r[6],grow:r[7],fade:r[8],even:r[9],hard:r[10]},
  advice:{strong:r[11],weak:r[12]},plus:r[13],minus:r[14]};};
export const BOOK_AREAS:readonly BookArea[]=[
area(1,9,[],'Sun',`
Ви самі | You yourself
Характер, воля, те, яким вас бачать люди і яким ви є наодинці | Character, will, how people see you and who you are alone
характер | character
У вас міцний стрижень. Вас важко зламати й легко впізнати. | You have a firm core. You are hard to break and easy to recognise.
Характер у вас складається з досвіду, а не з готової впевненості. | Your character is built from experience, not from ready confidence.
Ви довго шукаєте опору в собі. Те, що іншим дано одразу, ви здобуваєте. | You look for support within yourself for a long time. What others are given at once, you earn.
Зовні й усередині ви та сама людина. Чим ближче вас знають, тим більше поважають. | You are the same person outside and inside. The better people know you, the more they respect you.
Перше враження від вас слабше за правду. З роками ви стаєте сильнішими, і люди, які лишилися поруч, це бачать. | The first impression of you is weaker than the truth. You grow stronger with the years, and those who stayed near can see it.
Зовні ви впевнені, а всередині сумніваєтеся більше, ніж показуєте. Близькі знають вас іншим, ніж колеги. | You look sure of yourself and doubt inside more than you show. Those close to you know a different person than your colleagues do.
Ким ви станете, залежить від оточення: сильні люди поруч роблять сильнішими й вас. | Who you become depends on your surroundings: strong people nearby make you stronger too.
Сумнів у собі повертається в кожному великому рішенні. Це втомлює, але саме він робить вас уважними до людей. | Self-doubt returns with every big decision. It is tiring, but it is also what makes you attentive to people.
Не ховайте силу за жартами й скромністю. Кажіть прямо, що вмієте. | Do not hide your strength behind jokes and modesty. Say plainly what you can do.
Ведіть список того, що вже зробили. У хвилину сумніву факти працюють краще за підбадьорювання. | Keep a list of what you have already done. In a moment of doubt facts work better than encouragement.
міцний характер, на який можна спертися | a firm character you can lean on
сумнів у собі, який гальмує великі рішення | self-doubt that slows your big decisions`),
area(2,2,[16],'Jupiter',`
Гроші | Money
Заробіток, заощадження, цінності, вага вашого слова | Earnings, savings, values and the weight of your word
гроші | money
Гроші у вас тримаються. Ви здатні жити краще, ніж ваші батьки у вашому віці. | Money stays with you. You are able to live better than your parents did at your age.
Дохід залежить від вашої праці. Стане зусиль, стане й грошей. | Your income depends on your work. Where there is effort, there is money.
Гроші даються нелегко й часто йдуть раніше, ніж ви встигли порадіти. | Money comes hard and often leaves before you have had time to enjoy it.
Ви і заробляєте, і вмієте втримати. Це рідкісна пара, користуйтеся нею. | You both earn and know how to keep. It is a rare pair, so use it.
Заробляти вам важче, ніж зберігати. Навіть із невеликого доходу ви здатні скласти помітну суму. | Earning is harder for you than keeping. Even from a small income you can put together a noticeable sum.
Заробити ви вмієте, а втримати важче. Гроші приходять і розходяться на те, чого за місяць уже не згадати. | You know how to earn, but keeping is harder. Money comes and goes on things you will not remember in a month.
Скільки лишиться, вирішують звички, а не розмір доходу. | Habits decide how much remains, not the size of your income.
Слабке і джерело, і збереження. Великий ризик, кредит на бажання чи порука за друга для вас дорожчі, ніж для інших. | Both the source and the savings are weak. A big risk, a loan for a wish or vouching for a friend costs you more than others.
Відкладайте частину доходу в день, коли він прийшов, і вкладайте в те, що розумієте. | Put part of your income aside on the day it arrives and invest in what you understand.
Поставте автоматичний переказ на окремий рахунок. Це сильніше за силу волі. | Set up an automatic transfer to a separate account. It is stronger than willpower.
уміння заробляти й тримати гроші | the ability to earn and keep money
гроші, які важко втримати | money that is hard to hold on to`),
area(3,3,[],'Mars',`
Сміливість і слово | Courage and words
Ініціатива, розмови, тексти, брати, сестри й близьке коло | Initiative, conversations, texts, siblings and your near circle
ініціатива | initiative
Ви вмієте почати першими й переконати інших. | You know how to start first and convince others.
Ви дієте сміливо, коли розумієте, навіщо. | You act boldly when you understand why.
Перший крок для вас найважчий. Ви знаєте, що робити, і все одно чекаєте. | The first step is the hardest for you. You know what to do and still wait.
Запалу вистачає і почати, і довести до кінця. На вас тримаються спільні справи. | You have enough fire both to start and to finish. Joint projects rest on you.
Починаєте ви неохоче, зате потім вас не зупинити. Перший поштовх вирішує все. | You start unwillingly, but then there is no stopping you. The first push decides everything.
Старт у вас блискучий, а середина провисає. Половина задумів лишається на стадії захвату. | Your start is brilliant and the middle sags. Half of your plans remain at the stage of delight.
Сміливість приходить разом із людьми, які у вас вірять. | Courage comes together with people who believe in you.
Ви відмовляєтеся раніше, ніж вам відмовили. Через це про ваші здібності знає мало людей. | You refuse before anyone has refused you. Because of that few people know what you can do.
Беріть на себе перемовини й виступи: це ваша найдешевша реклама. | Take on negotiations and public speaking: it is your cheapest advertising.
Домовтеся з кимось про строк. Чужий погляд зрушить вас краще за власний план. | Agree on a deadline with someone. Another person’s eyes will move you better than your own plan.
сміливість почати й сказати | the courage to begin and to speak
перший крок, який ви відкладаєте | the first step that you keep putting off`),
area(4,4,[12],'Moon',`
Дім і спокій | Home and peace
Житло, мати, коріння, відчуття безпеки | Housing, mother, roots and a sense of safety
дім | home
Дім для вас джерело сил. Своє місце у вас є або буде. | Home is a source of strength for you. You have a place of your own, or you will have it.
Затишок у вас є, коли ви самі про нього дбаєте. | You have comfort when you take care of it yourself.
Спокій удома для вас не даність. Ви рано зрозуміли, що його доведеться будувати. | Peace at home is not a given for you. You understood early that you would have to build it.
І стіни, і настрій у них на вашому боці. Удома ви швидко повертаєте сили. | Both the walls and the mood inside them are on your side. At home you quickly regain your strength.
Дитинство могло дати мало тепла, а власний дім виходить теплішим. Ви робите краще, ніж було. | Childhood may have given little warmth, but your own home turns out warmer. You make it better than it was.
Дім зовні добрий, а спокою в ньому менше, ніж бачать гості. Ремонт цього не виправить, розмова може. | Your home looks good, but there is less peace in it than guests can see. Repairs will not fix that; a conversation may.
Важить не адреса, а те, з ким ви за столом. | What matters is not the address but who sits at your table.
Переїзди, клопіт із житлом або холод між рідними забирають багато сил. Це не ваша провина, але ваша робота. | Moves, housing trouble or coldness among relatives take much strength. It is not your fault, but it is your work.
Вкладайте у власне житло: воно вам віддячує. | Invest in a home of your own: it pays you back.
Зробіть спокійним бодай один куток, де ніхто нічого від вас не хоче. | Make at least one corner calm, where no one wants anything from you.
дім, який повертає сили | a home that gives strength back
спокій удома, який доводиться будувати самотужки | peace at home that you have to build yourself`),
area(5,7,[],'Jupiter',`
Творчість, діти, радість | Creativity, children, joy
Таланти, закоханість, діти, задоволення від життя | Talents, falling in love, children and enjoyment of life
творчість і радість | creativity and joy
Ви маєте що сказати світові, і це приносить радість. | You have something to say to the world, and it brings joy.
Талант у вас є, він любить практику більше за похвалу. | You have talent, and it likes practice more than praise.
Радіти вам важче, ніж працювати. Свої здібності ви оцінюєте занадто низько. | Joy is harder for you than work. You rate your abilities too low.
Те, що ви створюєте або виховуєте, живе довго й дає вам привід для гордості. | What you create or raise lives long and gives you reason for pride.
Починається зі сумнівів, а результат перевершує очікування. Не судіть про задум за першою спробою. | It begins with doubts, and the result exceeds expectations. Do not judge an idea by the first attempt.
Ідей багато, завершених мало. З дітьми й учнями терпіння закінчується швидше, ніж любов. | Many ideas, few finished. With children and pupils your patience runs out sooner than your love.
Радість приходить тоді, коли ви виділяєте на неї час, як на роботу. | Joy comes when you set aside time for it, as you do for work.
Ця сфера просить багато терпіння. Стосунки з дітьми або власна творчість не даються легко, і порівняння з іншими тут шкодить. | This area asks for much patience. Relations with children or your own creative work do not come easily, and comparing yourself with others does harm here.
Покажіть свою роботу людям цього місяця, а не колись. | Show your work to people this month, not someday.
Робіть одну річ лише для себе й не показуйте нікому, поки не сподобається вам. | Make one thing only for yourself and show it to no one until you like it.
талант, який приносить радість | a talent that brings joy
радість, якої ви собі не дозволяєте | joy that you do not allow yourself`),
area(6,27,[],'Mars',`
Щоденна праця і суперечки | Daily work and disputes
Навантаження, режим, конкуренти, борги | Workload, routine, rivals and debts
щоденна праця | daily work
Ви витривалі в роботі й незручні для суперників. | You are enduring at work and inconvenient for rivals.
Навантаження ви тримаєте, поки воно зрозуміле й має кінець. | You carry a load as long as it is clear and has an end.
Дрібні клопоти висотують вас більше, ніж великі справи. | Small troubles drain you more than big tasks.
Сил вистачає надовго. Там, де інші здаються, ви тільки розігрілися. | Your strength lasts long. Where others give up, you have only warmed up.
Клопотів багато, але запас сил у вас більший, ніж ви гадаєте. Ви вистоюєте. | There are many troubles, but your reserve of strength is larger than you think. You hold out.
Ви беретеся за важке охоче, а сили закінчуються раніше, ніж завдання. Помічаєте це останніми. | You take on hard things willingly, and strength ends before the task does. You are the last to notice.
Режим дає вам більше, ніж натхнення. | Routine gives you more than inspiration.
Дві великі справи одночасно для вас забагато. Перевтома накопичується тихо, і тоді сиплеться все одразу. | Two big tasks at once are too much for you. Overwork builds up quietly, and then everything falls apart at once.
Беріть складні завдання, але домовляйтеся про ціну наперед. | Take on hard tasks, but agree on the price in advance.
Плануйте відпочинок першим рядком, а роботу навколо нього. | Put rest on the first line of the plan and work around it.
витривалість у роботі й суперечках | endurance in work and disputes
перевтома, яку ви помічаєте запізно | overwork that you notice too late`),
area(7,9,[],'Venus',`
Кохання і шлюб | Love and marriage
Партнер, вірність, спільне життя, угоди | A partner, loyalty, shared life and agreements
стосунки | relationships
У парі вам краще, ніж наодинці. Партнер стає вашою опорою. | You are better in a couple than alone. A partner becomes your support.
Близькість у вас можлива й тепла, але вона не тримається сама. | Closeness is possible and warm for you, but it does not hold by itself.
Стосунки для вас найважчий учитель. Легкої історії тут небагато. | Relationships are your hardest teacher. There is not much of an easy story here.
Закоханість у вас переходить у міцний зв’язок. Після весілля стає краще, ніж було до нього. | Falling in love turns into a firm bond. Things are better after the wedding than before it.
Початок буває незграбний або пізній, а сам зв’язок міцнішає з роками. Не поспішайте закривати цю тему. | The beginning may be awkward or late, but the bond itself grows stronger with the years. Do not hurry to close this subject.
Початок яскравий, а побут швидко показує різницю у звичках. Ви обоє чекаєте, що першим зміниться інший. | The beginning is bright, and daily life soon shows the difference in habits. Each of you waits for the other to change first.
Пара буде такою, якою ви її зробите. Про важливе домовляйтеся вголос. | The couple will be what you make it. Agree on important things out loud.
Вас тягне до людей, з якими складно. Відстань, різні темпи або суперечка про владу повертаються, доки ви не назвете, чого хочете. | You are drawn to people who are difficult. Distance, different pace or a contest for power returns until you name what you want.
Не сприймайте добрі стосунки як належне: скажіть про це партнерові сьогодні. | Do not take good relationships for granted: tell your partner so today.
Обирайте за тим, як людина поводиться у сварці, а не на побаченні. | Choose by how a person behaves in a quarrel, not on a date.
стосунки, які дають опору | relationships that support you
стосунки, у яких повторюється той самий урок | relationships that repeat the same lesson`),
area(8,30,[],'Saturn',`
Кризи і зміни | Crises and change
Різкі повороти, чужі гроші, таємниці, уміння відновлюватися | Sharp turns, other people’s money, secrets and recovery
здатність відновлюватися | recovery
Криза вас збирає. Ви виходите з неї сильнішими, ніж зайшли. | A crisis pulls you together. You come out of it stronger than you went in.
Зміни вас лякають, але ви з ними справляєтеся. | Change frightens you, but you cope with it.
Різкі зміни даються вам тяжко, і відновлюєтеся ви довго. | Sharp changes are hard on you, and you recover slowly.
Ви бачите суть там, де інші панікують. До вас прийдуть по допомогу в найгірший день. | You see the point where others panic. People will come to you for help on their worst day.
Удар ви відчуваєте сильно, зате робите висновки. Двічі та сама яма вам не трапляється. | You feel the blow strongly, but you draw conclusions. You do not fall into the same pit twice.
Перший удар ви тримаєте добре, а втома накриває через місяць. Саме тоді потрібна допомога. | You take the first blow well, and exhaustion comes a month later. That is when you need help.
Вам допомагає ясність: що саме сталося і що з цього залежить від вас. | Clarity helps you: what exactly happened and what in it depends on you.
Одна й та сама проблема повертається під різними іменами. Доки не зміниться ваша реакція, зміниться лише декорація. | The same problem returns under different names. Until your reaction changes, only the scenery will.
Допомагайте іншим у кризу, але не живіть у ній постійно. | Help others in a crisis, but do not live in it all the time.
Майте гроші на пів року, лікаря, якому довіряєте, і людину, якій можна подзвонити вночі. | Have money for six months, a doctor you trust and someone you can call at night.
здатність підніматися після ударів | the ability to rise after blows
важке відновлення після різких змін | slow recovery after sharp changes`),
area(9,24,[45],'Jupiter',`
Удача і знання | Luck and knowledge
Навчання, вчителі, батько, переконання, далекі дороги | Study, teachers, father, beliefs and long journeys
удача і знання | luck and knowledge
Вам щастить у вирішальні моменти, і поруч є в кого вчитися. | You are lucky at decisive moments, and there is someone near to learn from.
Удача приходить до вас після зробленої роботи, а не замість неї. | Luck comes to you after the work is done, not instead of it.
На везіння ви не розраховуєте. Усе, що маєте, взяли самі. | You do not count on luck. Everything you have, you took yourself.
Навчання повертається вам удачею. Кожен новий навик відчиняє двері. | Study returns to you as luck. Each new skill opens a door.
Дипломи чи вчителі могли розчарувати, а справжнє знання ви добираєте самі, і воно працює. | Diplomas or teachers may have disappointed you, but you gather real knowledge yourself, and it works.
Двері відчиняються, а ви не завжди до них готові. Бракує навчання, доведеного до кінця. | Doors open, and you are not always ready for them. What is missing is study carried to the end.
Вчитеся ви добре тоді, коли знання одразу потрібне. | You learn well when you need the knowledge at once.
Віра в себе й у людей не раз похитнулася. Ви перевіряєте все на власному досвіді, і це довша, але чесна дорога. | Your faith in yourself and in people has been shaken more than once. You test everything by experience: a longer but honest road.
Їдьте, вчіться, погоджуйтеся на незвичні пропозиції. | Travel, study, accept unusual offers.
Знайдіть одного наставника й тримайтеся його рік, замість десяти коротких курсів. | Find one mentor and stay with them for a year instead of ten short courses.
везіння у вирішальні моменти | luck at decisive moments
брак везіння, який ви надолужуєте працею | a lack of luck that you make up for with work`),
area(10,10,[],'Sun',`
Покликання і кар’єра | Calling and career
Професія, ім’я, влада, відповідальність | Profession, name, authority and responsibility
кар’єра | career
Ви здатні піднятися високо й утриматися там. | You are able to rise high and stay there.
Кар’єра росте сходинками. Стрибків мало, відкатів теж. | Your career grows step by step. There are few leaps and few setbacks.
Своє місце в роботі ви знаходите не одразу. Чужі посади на вас погано сидять. | You do not find your place in work at once. Other people’s positions fit you badly.
Те, що ви обіцяєте на співбесіді, ви й робите. Керівники це помічають. | What you promise at the interview is what you do. Managers notice it.
Стартова посада нижча за ваші здібності. Зростання приходить, коли вам дають справжню відповідальність. | Your starting position is below your ability. Growth comes when you are given real responsibility.
Пропозиції ви отримуєте добрі, а щоденна робота швидко набридає. Перш ніж погодитися, спитайте, що робитимете у вівторок об 11 ранку. | You get good offers, but the daily work soon bores you. Before you agree, ask what you will be doing on a Tuesday at 11 in the morning.
Важить не посада, а люди, з якими ви працюєте. | It is not the position that matters but the people you work with.
Робота може кілька разів змінитися повністю. Це не провал, а пошук справи, де від вас залежить результат. | Your work may change completely several times. This is not failure but a search for work where the result depends on you.
Просіть більшої відповідальності раніше, ніж почуватиметеся готовими. | Ask for more responsibility before you feel ready.
Випишіть, за що вас хвалили на кожній роботі. Повторюване слово і є вашою професією. | Write down what you were praised for in every job. The word that repeats is your profession.
здатність зробити ім’я в роботі | the ability to make a name in your work
довгий пошук свого місця в роботі | a long search for your place in work`),
area(11,16,[],'Jupiter',`
Друзі, прибутки, бажання | Friends, gains, wishes
Корисні люди, великі цілі, задоволення від досягнутого | Useful people, big goals and satisfaction with what you achieve
друзі й цілі | friends and goals
Люди й обставини працюють на ваші цілі. | People and circumstances work for your goals.
Цілі збуваються, коли їх небагато. | Your goals come true when there are few of them.
До великих цілей ви йдете довше, ніж друзі, і часто без їхньої допомоги. | You go toward big goals longer than your friends do, and often without their help.
Ви не лише досягаєте, а й умієте тішитися здобутим. | You not only achieve but also know how to enjoy what you have gained.
Прибуток скромніший, ніж хотілося, зате життям ви задоволені більше за багатших. | Your gains are smaller than you wished, but you are more content with life than those who are richer.
Мета досягнута, а радості на тиждень. Ви одразу ставите наступну планку. | The goal is reached, and the joy lasts a week. You set the next bar at once.
Коло спілкування визначає ваш дохід більше, ніж ви визнаєте. | Your circle determines your income more than you admit.
Чужі очікування ви часто приймаєте за власні цілі. Через це здобуте не гріє. | You often take other people’s expectations for your own goals. That is why what you gain does not warm you.
Просіть про допомогу прямо. Вам відмовляють рідше, ніж ви гадаєте. | Ask for help directly. People refuse you less often than you think.
Викресліть половину цілей. Лишіть ті, заради яких устали б о п’ятій ранку. | Cross out half of your goals. Keep those for which you would get up at five in the morning.
люди й нагоди, що ведуть до цілі | people and chances that lead to your goal
цілі, які не приносять радості | goals that bring no joy`),
area(12,20,[],'Saturn',`
Відпочинок, самота, далекі краї | Rest, solitude, distant places
Сон, витрати, закордон, внутрішня тиша | Sleep, expenses, life abroad and inner quiet
відпочинок | rest
Ви вмієте відпускати й відновлюватися на самоті. | You know how to let go and recover alone.
Відпочинок діє, якщо ви справді вимикаєте телефон. | Rest works if you really switch off your phone.
Відпочивати ви не вмієте. Сили йдуть непомітно, а повертаються повільно. | You do not know how to rest. Strength leaves unnoticed and returns slowly.
Тиша, молитва, медитація чи далека дорога справді вас лікують від утоми. | Silence, prayer, meditation or a long road truly relieve your tiredness.
Розслабитися важко, але тривала практика вас тримає. Двадцять хвилин щодня дадуть більше, ніж відпустка. | It is hard to relax, but a long practice holds you. Twenty minutes a day give more than a holiday.
Наодинці вам добре лише спочатку, потім думки ходять по колу. Самота має бути зі справою в руках. | Being alone is good only at first, then thoughts go in circles. Solitude needs something to do with your hands.
Ваш спокій залежить від режиму сну більше, ніж від подій. | Your peace depends on your sleep more than on events.
Витрати, неспокійний сон або відчуття самотності приходять разом. Перше, що варто полагодити, сон. | Expenses, restless sleep or loneliness come together. The first thing to repair is sleep.
Плануйте поїздки: далеке місце повертає вам ясність. | Plan journeys: a distant place gives you clarity back.
Назвіть годину, після якої ви нікому не відповідаєте. | Name the hour after which you answer no one.
уміння відновлюватися в тиші | the ability to recover in silence
невміння зупинитися й відпочити | the inability to stop and rest`)
];
