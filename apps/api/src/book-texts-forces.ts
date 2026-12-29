/** Birth book, client layer: nine inner forces, how two of them get along, and what each of the sixteen charts tells. */
import type {Planet} from './reader10-facts.ts';
import type {VargaNumber} from './sixteen-charts.ts';
type T={uk:string;en:string};
const p=(s:string):T=>{const [uk,en]=s.split(' | ');if(!uk||!en)throw Error('Birth book text: '+s);return {uk:uk.trim(),en:en.trim()};};
const rows=(x:string,n:number)=>{const r=x.trim().split('\n').map(p);if(r.length!==n)throw Error('Birth book rows '+r.length+' of '+n);return r;};
export type Force={name:T;lower:T;strong:T;mixed:T;hard:T};
const force=(x:string):Force=>{const r=rows(x,5);return {name:r[0],lower:r[1],strong:r[2],mixed:r[3],hard:r[4]};};
export const FORCES:Record<Planet,Force>={
Sun:force(`
Воля | Will
воля | will
Ви знаєте, чого хочете, і тримаєте курс. Люди довіряють вам керувати. | You know what you want and hold your course. People trust you to lead.
Воля вмикається, коли справа для вас важлива. В чужих цілях вона згасає. | Your will switches on when the matter is important to you. In other people’s goals it goes out.
Ви чекаєте дозволу там, де могли б вирішити самі. Чужа впевненість на вас тисне. | You wait for permission where you could decide yourself. Other people’s confidence presses on you.`),
Moon:force(`
Почуття | Feelings
почуття | feelings
Ви добре розумієте свій стан і вмієте заспокоїти інших. | You understand your own state well and can calm others.
Настрій залежить від сну, їжі й людей поруч. Подбайте про них, і він вирівняється. | Your mood depends on sleep, food and the people around you. Take care of these, and it evens out.
Переживання застрягають у вас надовго. Ви відчуваєте раніше, ніж устигаєте зрозуміти. | Worries stay with you for long. You feel before you have time to understand.`),
Mars:force(`
Дія | Action
рішучість | drive
Ви швидко переходите від слів до діла й не лякаєтеся перешкод. | You move quickly from words to deeds and do not fear obstacles.
Сила є, але їй потрібна ціль. Без неї вона йде в роздратування. | The strength is there, but it needs an aim. Without one it turns into irritation.
Злість у вас або вибухає, або ковтається. Обидва способи дорогі. | Your anger either explodes or is swallowed. Both ways are costly.`),
Mercury:force(`
Розум і мова | Mind and speech
розум | mind
Ви швидко вчитеся, точно говорите й бачите помилки в чужих розрахунках. | You learn fast, speak precisely and see mistakes in other people’s figures.
Думка у вас жива, але перескакує. Записане ви робите, незаписане забуваєте. | Your mind is lively but jumps. What is written down you do; what is not, you forget.
Ви сумніваєтеся у власних словах і перечитуєте повідомлення по кілька разів. Головне говоріть одним реченням. | You doubt your own words and reread messages several times. Say the main thing in one sentence.`),
Jupiter:force(`
Віра і мудрість | Faith and wisdom
віра в краще | trust in life
Ви вмієте бачити ширше й підтримати добрим словом. Вам довіряють. | You see the wider picture and support others with a good word. People trust you.
Оптимізм рятує вас, хоча часом підмінює план. | Optimism saves you, though at times it stands in for a plan.
Вам важко повірити, що все складеться. Обіцянки, свої й чужі, варто перевіряти. | It is hard for you to believe that things will work out. Promises, yours and others’, need checking.`),
Venus:force(`
Любов і смак | Love and taste
любов і смак | love and taste
Ви вмієте любити, створювати красу й домовлятися м’яко. | You know how to love, to create beauty and to agree gently.
Вам потрібні ніжність і краса, але просите ви про них натяками. | You need tenderness and beauty, but you ask for them in hints.
Ви погоджуєтеся на менше, ніж заслуговуєте, або вимагаєте більше, ніж даєте. | You settle for less than you deserve, or demand more than you give.`),
Saturn:force(`
Терпіння | Patience
терпіння | patience
Ви робите довгі справи до кінця. Час працює на вас. | You carry long tasks to the end. Time works for you.
Обов’язок ви тримаєте, хоча він важчий, ніж здається іншим. | You keep your duty, though it is heavier than others think.
Ви або берете забагато обов’язків, або втікаєте від них. Страх помилки сильніший за саму помилку. | You either take on too many duties or run from them. The fear of a mistake is stronger than the mistake itself.`),
Rahu:force(`
Жага нового | Hunger for the new
жага нового | hunger for the new
Тут ви хочете більше, ніж заведено, і здатні це взяти. | Here you want more than is customary and are able to take it.
Тут ви хочете більше, ніж заведено. Бажання жене вперед, але рідко каже «досить». | Here you want more than is customary. Desire drives you forward but rarely says “enough”.
Тут бажання легко стає одержимістю. Ставте межу наперед. | Here desire easily becomes obsession. Set the limit in advance.`),
Ketu:force(`
Уміння відпускати | Letting go
уміння відпускати | letting go
Тут вам усе вдається ніби само собою, і саме тому ви цього не цінуєте. | Here everything seems to work by itself, and that is why you do not value it.
Тут ви багато вмієте й мало цього хочете. Інші бачать талант, а ви байдужість. | Here you can do a lot and want little of it. Others see talent; you see indifference.
Тут ви відступаєте раніше, ніж треба. Перевірте, чи це мудрість, чи втома. | Here you step back earlier than needed. Check whether it is wisdom or tiredness.`)};
/** Key: two planets in the fixed order of PLANETS. First line is the gift, second the price. */
const PAIR_TEXT=`
Sun-Moon
Те, чого ви хочете, і те, що відчуваєте, рідко розходяться. | What you want and what you feel rarely part.
Свій настрій ви приймаєте за правду про світ. | You take your mood for the truth about the world.
Sun-Mars
Ви берете відповідальність і дієте одразу. У скруті за вами йдуть. | You take responsibility and act at once. In trouble people follow you.
Поступитися для вас майже те саме, що програти. | For you to yield is almost the same as to lose.
Sun-Mercury
Ви вмієте пояснити свою волю словами, і вас слухають. | You can put your will into words, and people listen.
Критику думки ви чуєте як критику себе. | You hear criticism of an idea as criticism of yourself.
Sun-Jupiter
Ви бачите велику мету й надихаєте нею інших. | You see a large goal and inspire others with it.
Ви повчаєте тоді, коли від вас чекали співчуття. | You lecture when people expected sympathy.
Sun-Venus
У вас є чарівність і смак, з вами хочеться бути поруч. | You have charm and taste, and people want to be near you.
Любов ви часом плутаєте з захопленням вами. | You sometimes confuse love with admiration of you.
Sun-Saturn
Ви витримуєте відповідальність, яка ламає інших. | You bear a responsibility that breaks others.
Усередині сидить суворий суддя, часто з голосом когось зі старших. | A strict judge sits inside you, often with the voice of an elder.
Sun-Rahu
Ви вмієте вирізнятися й не боїтеся слави. | You know how to stand out and do not fear fame.
Визнання потрібне вам так, що ви можете зрадити власний смак. | You need recognition so much that you may betray your own taste.
Sun-Ketu
Ви здатні робити справу без оплесків. | You can do your work without applause.
Ви применшуєте себе саме там, де маєте право на голос. | You belittle yourself exactly where you have a right to speak.
Moon-Mars
Почуття одразу стають дією: ви захищаєте своїх без вагань. | Feelings turn into action at once: you defend your own without hesitation.
Ображаєтеся ви швидше, ніж розбираєтеся, що сталося. | You take offence before you find out what happened.
Moon-Mercury
Ви вмієте назвати почуття словами й тонко чуєте співрозмовника. | You can name feelings in words and hear the other person finely.
Вночі ви прокручуєте розмови, які вже закінчилися. | At night you replay conversations that are already over.
Moon-Jupiter
У вас добре серце й дар підтримати. Люди це запам’ятовують. | You have a kind heart and a gift of support. People remember it.
Ви втішаєте себе їжею, покупками або надією, коли треба діяти. | You comfort yourself with food, shopping or hope when you need to act.
Moon-Venus
Ви ніжні, любите красу й створюєте затишок навколо. | You are tender, love beauty and create comfort around you.
Ви боїтеся засмутити когось і мовчите про своє. | You are afraid to upset someone and keep silent about your own needs.
Moon-Saturn
Ви зрілі в почуттях і не кидаєте людей у біді. | You are mature in feeling and do not leave people in trouble.
Смуток ви носите мовчки й соромитеся просити тепла. | You carry sadness in silence and are ashamed to ask for warmth.
Moon-Rahu
Ви тонко відчуваєте настрій натовпу й нові віяння. | You finely sense the mood of a crowd and new trends.
Тривога малює вам катастрофи, яких немає. | Anxiety paints you disasters that do not exist.
Moon-Ketu
Інтуїція у вас точна, особливо щодо людей. | Your intuition is precise, especially about people.
Ви раптом віддаляєтеся, і близькі не розуміють чому. | You suddenly withdraw, and those close to you do not understand why.
Mars-Mercury
Думка у вас гостра, а відповідь миттєва. Технічне й точне вам дається. | Your thought is sharp and your answer instant. Technical and precise things come to you.
Словом ви раните сильніше, ніж хотіли. | You wound with words more than you meant to.
Mars-Jupiter
Ви дієте з переконанням і беретеся за великі справи. | You act with conviction and take on big things.
Правота для вас часом дорожча за результат. | Being right is sometimes dearer to you than the result.
Mars-Venus
У вас багато пристрасті, і вона живить творчість. | You have much passion, and it feeds your creativity.
Кохання і сварка у вас ходять надто близько. | Love and quarrel walk too close together for you.
Mars-Saturn
Ви вмієте працювати важко, довго й точно. | You can work hard, long and precisely.
Ви тиснете на газ і гальма водночас, а потім дивуєтеся втомі. | You press the gas and the brake at once and then wonder at your tiredness.
Mars-Rahu
Ви смієте там, де інші навіть не думали пробувати. | You dare where others have not even thought of trying.
Азарт вимикає обережність. | Excitement switches off your caution.
Mars-Ketu
Ви дієте точно й без зайвих слів, майже хірургічно. | You act precisely and without extra words, almost surgically.
Злість накриває раптово, без видимої причини. | Anger covers you suddenly, with no visible cause.
Mercury-Jupiter
Ви вмієте пояснити складне просто. Викладання й поради у вас виходять. | You can explain the complex simply. Teaching and advising suit you.
Ви збираєте знання замість того, щоб їх застосувати. | You collect knowledge instead of applying it.
Mercury-Venus
Мова у вас приємна, а смак видно в дрібницях. | Your speech is pleasant, and your taste shows in details.
Незручну правду ви прикрашаєте, доки її не можна впізнати. | You decorate an awkward truth until it cannot be recognised.
Mercury-Saturn
Ви думаєте ґрунтовно, і вашим висновкам можна вірити. | You think thoroughly, and your conclusions can be trusted.
Перш ніж сказати, ви шукаєте помилку в собі, і час минає. | Before you speak you look for your own mistake, and the moment passes.
Mercury-Rahu
Ви швидко освоюєте нове: технології, мови, незвичні ринки. | You quickly master new things: technology, languages, unusual markets.
Думок забагато, і ви вірите найгучнішій. | There are too many thoughts, and you believe the loudest.
Mercury-Ketu
Ви бачите суть без довгих пояснень. | You see the point without long explanations.
Іншим важко йти за вашою думкою, бо ви пропускаєте сходинки. | Others find it hard to follow you because you skip steps.
Jupiter-Venus
У вас щедра натура, з вами легко й гарно. | You have a generous nature, and life near you is easy and beautiful.
Ви живете трохи краще, ніж дозволяє бюджет. | You live a little better than your budget allows.
Jupiter-Saturn
Ви поєднуєте надію з порядком і будуєте надовго. | You join hope with order and build for a long time.
Віра й сумнів сперечаються, і рішення затягуються. | Faith and doubt argue, and decisions drag on.
Jupiter-Rahu
Ви не боїтеся думати інакше, ніж вас учили. | You are not afraid to think differently from what you were taught.
Ви легко захоплюєтеся вчителем або ідеєю і пізно бачите ваду. | You are easily carried away by a teacher or an idea and see the flaw late.
Jupiter-Ketu
Вам доступна тиха, непоказна мудрість. | A quiet, unshowy wisdom is open to you.
Земні справи здаються вам дрібними, доки не прийде рахунок. | Earthly matters seem small to you until the bill arrives.
Venus-Saturn
Ви вірні й любите не словами, а вчинками. | You are loyal and love with deeds rather than words.
Ви боїтеся, що любов треба заслужити. | You are afraid that love has to be earned.
Venus-Rahu
Ваш смак сміливий, і вас важко забути. | Your taste is bold, and you are hard to forget.
Недоступне приваблює вас більше, ніж надійне. | The unavailable attracts you more than the reliable.
Venus-Ketu
Ви вмієте любити, не володіючи. | You know how to love without owning.
Близькість ви знецінюєте, щойно вона стає справжньою. | You devalue closeness as soon as it becomes real.
Saturn-Rahu
Ви вперто йдете до незвичної мети роками. | You go stubbornly toward an unusual goal for years.
Гонитва за результатом з’їдає радість від дороги. | The chase after the result eats the joy of the road.
Saturn-Ketu
Ви витримуєте самоту й обходитеся малим. | You can bear solitude and live on little.
Ви відмовляєте собі навіть у тому, що вам давно належить. | You deny yourself even what has long been yours.`;
export const PAIRS:ReadonlyMap<string,{gift:T;price:T}>=(()=>{const l=PAIR_TEXT.trim().split('\n'),m=new Map<string,{gift:T;price:T}>();for(let i=0;i<l.length;i+=3)m.set(l[i],{gift:p(l[i+1]),price:p(l[i+2])});if(m.size!==35)throw Error('Birth book pairs: '+m.size);return m;})();
export type ChartText={title:T;about:T;strong:T;mixed:T;hard:T};
const chart=(x:string):ChartText=>{const r=rows(x,5);return {title:r[0],about:r[1],strong:r[2],mixed:r[3],hard:r[4]};};
export const CHART_TEXT:Record<VargaNumber,ChartText>={
1:chart(`
Головна карта | The main chart
Уся ваша історія в загальних рисах. Решта карт її уточнює. | Your whole story in outline. The other charts refine it.
Основа міцна: більшість внутрішніх сил стоїть на своїх місцях. | The foundation is firm: most of your inner forces are in their place.
Основа рівна: сильні й слабкі місця приблизно врівноважені. | The foundation is even: strong and weak places roughly balance.
Основа вимоглива: багато чого ви здобуваєте працею, а не подарунком. | The foundation is demanding: much comes to you by work, not as a gift.`),
2:chart(`
Гроші | Money
Як ви поводитеся з тим, що заробили. | How you treat what you have earned.
Гроші слухаються вас, коли ви ними керуєте свідомо. | Money obeys you when you manage it consciously.
Дохід і витрати у вас змагаються, і перемагає то одне, то друге. | Income and expenses compete, and now one wins, now the other.
Гроші випереджають вашу увагу: ви дізнаєтеся про витрату, коли вона вже сталася. | Money outruns your attention: you learn about an expense when it has already happened.`),
3:chart(`
Сміливість | Courage
Як ви починаєте нове і що вас пов’язує з братами, сестрами, близьким колом. | How you begin new things and what ties you to siblings and your near circle.
Сміливості вам не бракує, і власні починання ви доводите до кінця. | You do not lack courage and you carry your own undertakings through.
Ви зважуєтеся на крок тоді, коли бачите підтримку. | You take the step when you see support.
Ініціатива у вас швидко остигає, тож найважливіше робіть першого ж дня. | Your initiative cools fast, so do the most important thing on the first day.`),
4:chart(`
Дім і майно | Home and property
Чи буде у вас своє місце і чи буде вам у ньому добре. | Whether you will have a place of your own and feel good in it.
Своє місце дає вам опору й спокій. | A place of your own gives you support and peace.
Житло складається поступово, через ремонти й домовленості. | Housing comes together gradually, through repairs and agreements.
З житлом більше клопоту, ніж радості. Перевіряйте документи двічі. | Housing brings more trouble than joy. Check the documents twice.`),
7:chart(`
Діти і творіння | Children and creations
Що ви лишаєте по собі: діти, учні, роботи. | What you leave behind: children, pupils, works.
Те, що ви створюєте або виховуєте, дає вам радість. | What you create or raise gives you joy.
Плоди приходять, коли ви вкладаєте час, а не гроші. | Fruit comes when you invest time, not money.
Ця тема просить багато терпіння, і воно не марне. | This subject asks for much patience, and it is not wasted.`),
9:chart(`
Близькість і внутрішня сила | Closeness and inner strength
Якою людиною ви стаєте з роками і яким буде ваш союз. | Who you become with the years and what your union will be like.
З роками ви стаєте сильнішими, і стосунки теж. | You grow stronger with the years, and so do your relationships.
Зрілість приходить рівно, без різких перемін. | Maturity comes evenly, without sharp changes.
Час перевіряє вас суворо. Те, що не підкріплене працею, відпадає. | Time tests you strictly. What is not backed by work falls away.`),
10:chart(`
Справа життя | Life’s work
Що ви робите найкраще і як вас бачать у професії. | What you do best and how you are seen in your profession.
У справі ви сильніші, ніж у розмовах про неї. | You are stronger in the work than in talk about it.
Професія росте з досвідом, а не з диплома. | Your profession grows from experience, not from a diploma.
Щоденна робота часто не збігається з вашими здібностями. Шукайте завдання, а не посаду. | Daily work often does not match your abilities. Look for tasks, not for a position.`),
12:chart(`
Батьки | Parents
Що ви взяли від батьків. | What you took from your parents.
Батьки дали вам більше, ніж здається на перший погляд. | Your parents gave you more than it seems at first sight.
Від батьків вам дісталося і корисне, і зайве. | You got both useful and needless things from your parents.
З батьками може бути непросто, і відстань часом допомагає краще за розмову. | It may be hard with your parents, and distance sometimes helps more than talk.`),
16:chart(`
Комфорт і задоволення | Comfort and enjoyment
Чи вмієте ви тішитися речами, дорогою, зручностями. | Whether you know how to enjoy things, travel and conveniences.
Ви вмієте жити зручно й радіти цьому. | You know how to live comfortably and enjoy it.
Зручності у вас є, але платите ви за них працею. | You have your conveniences, but you pay for them with work.
Радість від покупок швидко минає. Враження тішать вас довше, ніж речі. | The joy of purchases passes quickly. Impressions please you longer than things.`),
20:chart(`
Внутрішня практика | Inner practice
Що тримає вас зсередини: молитва, медитація, тиша. | What holds you from within: prayer, meditation, silence.
Практика дається вам природно й справді вас тримає. | Practice comes naturally to you and truly holds you.
Практика діє, коли вона регулярна. | Practice works when it is regular.
До внутрішньої дисципліни ви йдете через сумніви й перерви. | You come to inner discipline through doubts and breaks.`),
24:chart(`
Навчання | Study
Як ви вчитеся і чи доводите знання до майстерності. | How you learn and whether you bring knowledge to mastery.
Ви вчитеся швидко, особливо коли одразу пробуєте. | You learn fast, especially when you try things at once.
Найкраще ви вчитеся на практиці. | You learn best in practice.
Звичайне навчання вас утомлює. Шукайте наставника або короткий курс. | Ordinary study tires you. Look for a mentor or a short course.`),
27:chart(`
Запас сил | Reserves of strength
Скільки ви витримуєте і де тонко. | How much you can take and where it is thin.
Сил у вас багато, але вихідні все одно потрібні. | You have much strength, but you still need days off.
Сил вистачає, якщо їх не розпорошувати. | You have enough strength if you do not scatter it.
Сили закінчуються раніше, ніж плани. | Your strength runs out before your plans do.`),
30:chart(`
Випробування | Trials
Які труднощі повертаються і чого вони вчать. | Which difficulties return and what they teach.
Труднощі вас гартують: ви виходите з них із користю. | Difficulties temper you: you come out of them with something gained.
Випробування приходять хвилями, і ви вчитеся на кожній. | Trials come in waves, and you learn from each.
Та сама трудність повертається, доки ви не зміните підхід. | The same difficulty returns until you change your approach.`),
40:chart(`
Мамин рід | Mother’s family
Що дісталося вам від маминих предків. | What reached you from your mother’s ancestors.
Від маминого роду у вас тепло й витривалість. | From your mother’s side you have warmth and endurance.
Мамині звички живуть у вас дужче, ніж ви помічаєте. | Your mother’s habits live in you more strongly than you notice.
У маминому роду могли терпіти мовчки. Цю звичку можна не продовжувати. | Your mother’s family may have borne things in silence. You need not carry that on.`),
45:chart(`
Батьків рід | Father’s family
Що дісталося вам від батькових предків. | What reached you from your father’s ancestors.
Від батькового роду у вас відчуття честі й даного слова. | From your father’s side you have a sense of honour and of a given word.
Батькові правила ви то приймаєте, то оскаржуєте. | You now accept your father’s rules, now dispute them.
Батькова рідня могла чекати від вас іншого, ніж обрали ви. | Your father’s family may have expected something other than what you chose.`),
60:chart(`
Найглибший шар | The deepest layer
Тонкий підсумок усієї карти. Він залежить від хвилини народження. | A fine summary of the whole chart. It depends on the minute of birth.
Глибинний шар підтримує вас: добре коріння дає сили у важкі роки. | The deepest layer supports you: good roots give strength in hard years.
Глибинний шар рівний: усе вирішують ваші власні вчинки. | The deepest layer is even: your own deeds decide everything.
Глибинний шар вимогливий: деякі звички сильніші за рішення, тож міняйте їх поступово. | The deepest layer is demanding: some habits are stronger than decisions, so change them gradually.`)};
