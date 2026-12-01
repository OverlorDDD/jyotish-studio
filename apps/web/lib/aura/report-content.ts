// Original editorial summaries of the seven report templates in the supplied Aura Reader archive.
// Not verbatim translations; spiritual associations are presented as tradition, not measured facts.
import type {AuraColor} from './core.ts';
type Pair=[string,string];
type Entry=[AuraColor,Pair,Pair,Pair,Pair,Pair,Pair,Pair,Pair];
const entries:Entry[]=[
 [
  "#a855f7",
  [
   "Фіолетовий містичний",
   "Mystic violet"
  ],
  [
   "Аджна та Сахасрара",
   "Ajna and Sahasrara"
  ],
  [
   "Сьомий промінь — перетворення, прощення і свобода",
   "Seventh ray — transformation, forgiveness and freedom"
  ],
  [
   "Сен-Жермен, архангел Задкіїл та Свята Аметист",
   "Saint Germain, Archangel Zadkiel and Holy Amethyst"
  ],
  [
   "Аметист, фіолетовий флюорит",
   "Amethyst, violet fluorite"
  ],
  [
   "Я відкриваюся перетворенню, прощенню та свободі.",
   "I welcome transformation, forgiveness and freedom."
  ],
  [
   "Фіолетовий промінь у традиції Хав’єра пов’язаний із духовним пошуком, інтуїцією та звільненням від старих звичок. Він нагадує про цінність тиші та споглядання.",
   "In Javier’s tradition, violet represents spiritual exploration, intuition and letting go of old habits. It invites stillness and contemplation."
  ],
  [
   "Візуалізуйте фіолетове світло під час медитації; присвятіть кілька хвилин прощенню та відпусканню образ.",
   "Visualize violet light in meditation; spend a few minutes reflecting on forgiveness and letting go."
  ]
 ],
 [
  "#ec4899",
  [
   "Рожевий сяючий",
   "Radiant pink"
  ],
  [
   "Анахата — серцевий центр",
   "Anahata — heart center"
  ],
  [
   "Третій промінь — божественна любов та активний розум",
   "Third ray — divine love and active intelligence"
  ],
  [
   "Архангел Хамуїл, Карітас і Леді Ровена",
   "Archangel Chamuel, Charity and Lady Rowena"
  ],
  [
   "Рожевий кварц, родохрозит",
   "Rose quartz, rhodochrosite"
  ],
  [
   "Я відкриваю серце любові та співчуттю.",
   "I open my heart to love and compassion."
  ],
  [
   "Рожевий промінь символізує безумовну любов, ніжність і здатність приймати та дарувати турботу. У цій традиції він є нагадуванням про примирення і повагу до себе та інших.",
   "The pink ray symbolizes unconditional love, tenderness and giving and receiving care. In this tradition it invites reconciliation and respect for oneself and others."
  ],
  [
   "Медитація на співчуття, споглядання рожевого світла, добра дія для близької людини; за бажанням — практика рейкі як духовний ритуал.",
   "Try compassion meditation, pink-light visualization or an act of kindness; optionally explore Reiki as a spiritual ritual."
  ]
 ],
 [
  "#34d399",
  [
   "Зелений смарагдовий",
   "Emerald green"
  ],
  [
   "Анахата — серцевий центр",
   "Anahata — heart center"
  ],
  [
   "П’ятий промінь — істина, зосередження та відновлення",
   "Fifth ray — truth, concentration and renewal"
  ],
  [
   "Архангел Рафаїл, Марія та Іларіон",
   "Archangel Raphael, Mother Mary and Hilarion"
  ],
  [
   "Зелений авантюрин, нефрит, малахіт",
   "Green aventurine, jade, malachite"
  ],
  [
   "Я обираю гармонію, правду та оновлення.",
   "I choose harmony, truth and renewal."
  ],
  [
   "Смарагдовий колір в авторській традиції уособлює рівновагу, зв’язок із природою та пошук істини. Це образ поступового оновлення та уважності до власного ритму.",
   "In the original tradition, emerald represents balance, connection with nature and the search for truth. It is an image of renewal and attention to one's own rhythm."
  ],
  [
   "Прогулянка на природі, спокійна медитація із зеленим світлом, час для відпочинку та споглядання.",
   "Take a mindful walk in nature, meditate with a green-light visualization, and make time for rest and contemplation."
  ]
 ],
 [
  "#fef08a",
  [
   "Золотий сонячний",
   "Solar gold"
  ],
  [
   "Маніпура — сонячне сплетіння",
   "Manipura — solar plexus"
  ],
  [
   "Другий промінь — мудрість, просвітлення та розрізнення",
   "Second ray — wisdom, illumination and discernment"
  ],
  [
   "Архангел Йофіїл, Крістіна, Ланто та Кутхумі",
   "Archangel Jophiel, Christine, Lord Lanto and Kuthumi"
  ],
  [
   "Цитрин, тигрове око",
   "Citrine, tiger’s eye"
  ],
  [
   "Я відкриваюся мудрості, що освітлює мій шлях.",
   "I welcome wisdom that illuminates my path."
  ],
  [
   "Золотий промінь асоціюється з ясністю, навчанням, оптимізмом та уважним вибором. У метафізичній традиції Хав’єра це образ світла, яке допомагає розрізняти важливе.",
   "The golden ray is associated with clarity, learning, optimism and thoughtful choices. In Javier’s metaphysical tradition it symbolizes light and discernment."
  ],
  [
   "Виділіть час для навчання, запишіть одну важливу думку, практикуйте спокійне усвідомлене дихання.",
   "Make time for learning, write down one important insight and practice gentle conscious breathing."
  ]
 ],
 [
  "#3b82f6",
  [
   "Синій індиго",
   "Indigo blue"
  ],
  [
   "Вішуддха — горловий центр",
   "Vishuddha — throat center"
  ],
  [
   "Перший промінь — воля, віра та захист",
   "First ray — will, faith and protection"
  ],
  [
   "Архангел Михаїл, Віра та Ель Морія",
   "Archangel Michael, Faith and El Morya"
  ],
  [
   "Лазурит, содаліт, синій агат",
   "Lapis lazuli, sodalite, blue agate"
  ],
  [
   "Я говорю правду спокійно та з повагою.",
   "I speak truth calmly and respectfully."
  ],
  [
   "Синій промінь уособлює внутрішню тишу, віру, щирість і силу слова. Він пропонує звернути увагу на ясне та доброзичливе спілкування.",
   "The blue ray symbolizes inner stillness, faith, sincerity and the power of speech. It invites clear and considerate communication."
  ],
  [
   "Тихе повторення мантри, медитація на синє світло, уважне слухання та спокійне висловлення власних думок.",
   "Repeat a mantra quietly, visualize blue light, listen attentively and express your thoughts calmly."
  ]
 ],
 [
  "#ef4444",
  [
   "Червоний рубіновий",
   "Ruby red"
  ],
  [
   "Муладхара — кореневий центр",
   "Muladhara — root center"
  ],
  [
   "Зв’язок із землею та первісною творчою енергією",
   "Connection with the earth and primordial creative energy"
  ],
  [
   "Архангел Михаїл та образ Геї",
   "Archangel Michael and the image of Gaia"
  ],
  [
   "Кристали для символічного заземлення",
   "Crystals for symbolic grounding"
  ],
  [
   "Я знаходжу опору, силу та мир у своєму житті.",
   "I find grounding, strength and peace in my life."
  ],
  [
   "Рубіновий колір пов’язують із життєвістю, рішучістю та відчуттям опори. У традиції Хав’єра червоний промінь нагадує про зв’язок із землею та повагу до власних меж.",
   "Ruby red is associated with vitality, determination and groundedness. In Javier’s tradition the red ray evokes connection with the earth and respect for personal boundaries."
  ],
  [
   "Медитація із відчуттям опори стоп, спокійна прогулянка, усвідомлене виконання однієї простої справи.",
   "Meditate with attention to the support under your feet, take a gentle walk and mindfully complete one simple task."
  ]
 ],
 [
  "#451a03",
  [
   "Коричневий земний",
   "Earth copper"
  ],
  [
   "Нижні центри — символ заземлення",
   "Lower centers — grounding symbolism"
  ],
  [
   "Земна символіка — сповільнення, очищення та опора",
   "Earth symbolism — slowing down, purification and grounding"
  ],
  [
   "Гея, стихійні духи землі та архангел Задкіїл",
   "Gaia, earth elementals and Archangel Zadkiel"
  ],
  [
   "Чорний турмалін, онікс",
   "Black tourmaline, onyx"
  ],
  [
   "Я відпускаю напруження та повертаюся до спокою.",
   "I release tension and return to stillness."
  ],
  [
   "Земний промінь у трактуваннях Хав’єра є образом сповільнення, заземлення та звільнення від надлишку вражень. Це запрошення зробити паузу й відновити зв’язок із повсякденністю, а не негативна оцінка людини.",
   "In Javier’s interpretation, the earth ray represents slowing down, grounding and releasing excess stimulation. It invites a pause and a return to everyday life, not a negative judgment."
  ],
  [
   "Побудьте на природі, упорядкуйте простір, виконайте коротку медитацію на заземлення або влаштуйте спокійний вечір.",
   "Spend time in nature, tidy your surroundings, try a short grounding meditation or enjoy a quiet evening."
  ]
 ]
];
export function auraReport(color:AuraColor,locale:'uk'|'en'){
 const row=entries.find(e=>e[0]===color);if(!row)throw Error('Unknown aura color');
 const i=locale==='uk'?0:1;
 return {name:row[1][i],chakra:row[2][i],ray:row[3][i],guides:row[4][i],stones:row[5][i],mantra:row[6][i],analysis:row[7][i],practice:row[8][i]};
}
