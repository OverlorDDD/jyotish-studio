// Concise bilingual editorial adaptations of the seven Aura Reader report templates.
// Explicitly limited to color symbolism, chakra associations and selected spiritual practices.
import type {AuraColor} from './core.ts';
type Pair=[string,string];
type Entry={color:AuraColor;source:string;name:Pair;chakra:Pair;analysis:Pair;practices:{title:Pair;description:Pair}[]};
const entries:Entry[]=[
 {
  "color": "#a855f7",
  "source": "violeta.json",
  "name": [
   "Фіолетовий містичний",
   "Mystic violet"
  ],
  "chakra": [
   "Аджна та Сахасрара",
   "Ajna and Sahasrara"
  ],
  "analysis": [
   "Фіолетовий колір у духовній символіці пов’язують з інтуїцією, спогляданням і внутрішнім оновленням. Його традиційні теми — прощення, свобода та пошук сенсу.",
   "Violet is associated in spiritual symbolism with intuition, contemplation and inner renewal. Its traditional themes are forgiveness, freedom and the search for meaning."
  ],
  "practices": [
   {
    "title": [
     "Аметист і фіолетовий флюорит",
     "Amethyst and violet fluorite"
    ],
    "description": [
     "Використовуйте аметист або фіолетовий флюорит як предмет споглядання під час медитації.",
     "Use amethyst or violet fluorite as an object of contemplation during meditation."
    ]
   },
   {
    "title": [
     "Візуалізація фіолетового світла",
     "Violet-light visualization"
    ],
    "description": [
     "Під час споглядання уявіть м’яке фіолетове світло.",
     "During contemplation, imagine a gentle violet light."
    ]
   },
   {
    "title": [
     "Медитація перетворення та прощення",
     "Transformation and forgiveness meditation"
    ],
    "description": [
     "Присвятіть 10 хвилин на день медитації прощення та відпускання минулих образ.",
     "Spend ten minutes a day meditating on forgiveness and letting go of past grievances."
    ]
   },
   {
    "title": [
     "Пахощі",
     "Incense"
    ],
    "description": [
     "Лаванда або пахощі семи променів як частина духовного ритуалу в провітрюваному приміщенні.",
     "Lavender or Seven Rays incense as part of a spiritual ritual in a ventilated room."
    ]
   }
  ]
 },
 {
  "color": "#ec4899",
  "source": "rosa.json",
  "name": [
   "Рожевий сяючий",
   "Radiant pink"
  ],
  "chakra": [
   "Анахата — серцевий центр",
   "Anahata — heart center"
  ],
  "analysis": [
   "Рожевий колір символізує любов, ніжність, емпатію та гармонію у взаєминах. У традиції чакр ці теми пов’язують з Анахатою, серцевим центром.",
   "Pink symbolizes love, tenderness, empathy and harmony in relationships. In chakra traditions these themes are associated with Anahata, the heart center."
  ],
  "practices": [
   {
    "title": [
     "Рожевий кварц і родохрозит",
     "Rose quartz and rhodochrosite"
    ],
    "description": [
     "Тримайте рожевий кварц біля серця під час 15-хвилинної медитації.",
     "Hold rose quartz near your heart during a fifteen-minute meditation."
    ]
   },
   {
    "title": [
     "Рейкі та гармонізація Анахати",
     "Reiki and Anahata harmonization"
    ],
    "description": [
     "Практика рейкі або медитація із зосередженням на серцевій чакрі.",
     "Explore Reiki practice or meditation focused on the heart chakra."
    ]
   },
   {
    "title": [
     "Аромати троянди та жасмину",
     "Rose and jasmine aromas"
    ],
    "description": [
     "Використовуйте аромат троянди або жасмину під час духовної практики, якщо добре його переносите.",
     "Use a rose or jasmine fragrance during spiritual practice if you tolerate it well."
    ]
   },
   {
    "title": [
     "Пахощі для медитації",
     "for meditation incense"
    ],
    "description": [
     "Додайте пахощі до ритуалу спокою та споглядання у провітрюваному приміщенні.",
     "Include incense in a ritual of calm contemplation in a ventilated room."
    ]
   }
  ]
 },
 {
  "color": "#34d399",
  "source": "verde.json",
  "name": [
   "Зелений смарагдовий",
   "Emerald green"
  ],
  "chakra": [
   "Анахата — серцевий центр",
   "Anahata — heart center"
  ],
  "analysis": [
   "Зелений колір уособлює рівновагу, оновлення та зв’язок із природою. Його символіка пов’язана із серцевим центром, спокоєм та уважністю.",
   "Green symbolizes balance, renewal and connection with nature. Its imagery is associated with the heart center, calm and mindfulness."
  ],
  "practices": [
   {
    "title": [
     "Зелений авантюрин, нефрит і малахіт",
     "Green aventurine, jade and malachite"
    ],
    "description": [
     "Оберіть один із цих кристалів для духовного споглядання.",
     "Choose one of these crystals for spiritual contemplation."
    ]
   },
   {
    "title": [
     "Рейкі та зосередження",
     "Reiki and contemplation"
    ],
    "description": [
     "Практика рейкі або споглядання зеленого світла.",
     "Explore Reiki or green-light contemplation."
    ]
   },
   {
    "title": [
     "Усвідомлені прогулянки на природі",
     "Mindful walks in nature"
    ],
    "description": [
     "Прогуляйтеся серед дерев і рослин, зосереджуючи увагу на природі.",
     "Walk among trees and plants, paying attention to nature."
    ]
   },
   {
    "title": [
     "Ритуальні пахощі",
     "Ritual incense"
    ],
    "description": [
     "Використовуйте пахощі як частину духовного ритуалу у провітрюваному приміщенні.",
     "Use incense as part of a spiritual ritual in a ventilated room."
    ]
   }
  ]
 },
 {
  "color": "#fef08a",
  "source": "amarillo.json",
  "name": [
   "Золотий сонячний",
   "Solar gold"
  ],
  "chakra": [
   "Маніпура — сонячне сплетіння",
   "Manipura — solar plexus"
  ],
  "analysis": [
   "Золотий колір асоціюється з мудрістю, ясністю думки, оптимізмом і творчістю. У традиції чакр його пов’язують із Маніпурою, центром особистої волі.",
   "Gold is associated with wisdom, clarity of thought, optimism and creativity. In chakra traditions it is associated with Manipura, the center of personal will."
  ],
  "practices": [
   {
    "title": [
     "Цитрин і тигрове око",
     "Citrine and tiger’s eye"
    ],
    "description": [
     "Оберіть цитрин або тигрове око для споглядання символіки золотого променя.",
     "Choose citrine or tiger’s eye for contemplation of the golden ray."
    ]
   },
   {
    "title": [
     "Гармонізація Маніпури та сонячне рейкі",
     "Manipura harmonization and solar Reiki"
    ],
    "description": [
     "Практикуйте духовне зосередження на чакрі сонячного сплетіння або сонячне рейкі.",
     "Explore spiritual concentration on the solar plexus chakra or solar Reiki."
    ]
   },
   {
    "title": [
     "Пранаяма на світанку",
     "Pranayama at dawn"
    ],
    "description": [
     "Присвятіть час усвідомленому, комфортному диханню на світанку.",
     "Make time for gentle, conscious breathing at dawn."
    ]
   },
   {
    "title": [
     "Пахощі семи променів або чакр",
     "Seven Rays or Seven Chakras incense"
    ],
    "description": [
     "Використовуйте пахощі під час ритуалу споглядання у провітрюваному просторі.",
     "Use incense during a contemplative ritual in a ventilated space."
    ]
   }
  ]
 },
 {
  "color": "#3b82f6",
  "source": "azul.json",
  "name": [
   "Синій сапфіровий",
   "Sapphire blue"
  ],
  "chakra": [
   "Вішуддха — горловий центр",
   "Vishuddha — throat center"
  ],
  "analysis": [
   "Синій колір символізує спокій, щирість, внутрішню рівновагу та силу слова. Його традиційний зв’язок із Вішуддхою підкреслює тему усвідомленого спілкування.",
   "Blue symbolizes calm, sincerity, inner balance and the power of speech. Its traditional association with Vishuddha emphasizes mindful communication."
  ],
  "practices": [
   {
    "title": [
     "Лазурит, содаліт і синій агат",
     "Lapis lazuli, sodalite and blue agate"
    ],
    "description": [
     "Оберіть один із кристалів для споглядання символіки синього променя.",
     "Choose one of these crystals for contemplation of the blue ray."
    ]
   },
   {
    "title": [
     "Гармонізація Вішуддхи та захисне рейкі",
     "Vishuddha harmonization and protective Reiki"
    ],
    "description": [
     "Духовна практика рейкі або зосередження на горловій чакрі.",
     "Explore Reiki as a spiritual practice or focus on the throat chakra."
    ]
   },
   {
    "title": [
     "Спів мантр та афірмації",
     "Mantra chanting and affirmations"
    ],
    "description": [
     "Повторюйте мантру або духовну афірмацію вголос.",
     "Repeat a mantra or spiritual affirmation aloud."
    ]
   },
   {
    "title": [
     "Ритуальні пахощі",
     "Ritual incense"
    ],
    "description": [
     "Додайте пахощі до домашнього духовного ритуалу у провітрюваному приміщенні.",
     "Include incense in a home spiritual ritual in a ventilated room."
    ]
   }
  ]
 },
 {
  "color": "#ef4444",
  "source": "rojo.json",
  "name": [
   "Червоний рубіновий",
   "Ruby red"
  ],
  "chakra": [
   "Муладхара — кореневий центр",
   "Muladhara — root center"
  ],
  "analysis": [
   "Червоний колір пов’язують із життєвістю, рішучістю, творчою дією та заземленням. Муладхара символізує опору й зв’язок із повсякденним життям.",
   "Red is associated with vitality, determination, creative action and grounding. Muladhara symbolizes rootedness and connection with everyday life."
  ],
  "practices": [
   {
    "title": [
     "Червона яшма, чорний турмалін і гематит",
     "Red jasper, black tourmaline and hematite"
    ],
    "description": [
     "Використовуйте ці кристали як символи заземлення під час споглядання.",
     "Use these crystals as grounding symbols during contemplation."
    ]
   },
   {
    "title": [
     "Рейкі та медитація Муладхари",
     "Reiki and Muladhara meditation"
    ],
    "description": [
     "Практика рейкі або медитація із зосередженням на кореневій чакрі.",
     "Explore Reiki or meditation focused on the root chakra."
    ]
   },
   {
    "title": [
     "Медитація заземлення",
     "Grounding meditation"
    ],
    "description": [
     "Уявіть коріння, яке простягається від основи хребта до центру Землі.",
     "Visualize roots extending from the base of the spine toward the center of the Earth."
    ]
   },
   {
    "title": [
     "Кедр, розмарин або пало санто",
     "Cedar, rosemary or palo santo"
    ],
    "description": [
     "Використовуйте ці пахощі як частину ритуалу заземлення в провітрюваному приміщенні.",
     "Use these aromas as part of a grounding ritual in a ventilated room."
    ]
   }
  ]
 },
 {
  "color": "#451a03",
  "source": "marron.json",
  "name": [
   "Коричневий земний",
   "Earth copper"
  ],
  "chakra": [
   "Нижні центри — символ заземлення",
   "Lower centers — grounding symbolism"
  ],
  "analysis": [
   "Коричневі відтінки символізують заземлення, спокій, стабільність та зв’язок із природою. Їхня духовна тема — повернення до простих життєвих ритмів і внутрішньої опори.",
   "Brown tones symbolize grounding, calm, stability and connection with nature. Their spiritual theme is returning to simple rhythms and inner support."
  ],
  "practices": [
   {
    "title": [
     "Ванна з морською сіллю",
     "Sea salt bath"
    ],
    "description": [
     "Влаштуйте ванну або ванночку для ніг із морською сіллю; у духовній традиції також використовують розмарин.",
     "Enjoy a sea salt bath or foot bath; rosemary is also used in this spiritual tradition."
    ]
   },
   {
    "title": [
     "Чорний турмалін та онікс",
     "Black tourmaline and onyx"
    ],
    "description": [
     "Покладіть чорний турмалін біля стоп під час 15-хвилинного розслаблення.",
     "Place black tourmaline near your feet during fifteen minutes of relaxation."
    ]
   },
   {
    "title": [
     "Рейкі та ритуал очищення",
     "Reiki and cleansing ritual"
    ],
    "description": [
     "Духовна практика рейкі або традиційний ритуал очищення з пахощами.",
     "Explore Reiki as a spiritual practice or a traditional incense cleansing ritual."
    ]
   },
   {
    "title": [
     "Пахощі для медитації",
     "for meditation incense"
    ],
    "description": [
     "Використовуйте пахощі для домашнього духовного ритуалу у провітрюваному приміщенні.",
     "Use incense for a home spiritual ritual in a ventilated room."
    ]
   }
  ]
 }
];
export function auraReport(color:AuraColor,locale:'uk'|'en'){
 const row=entries.find(e=>e.color===color);if(!row)throw Error('Unknown aura color');
 const i=locale==='uk'?0:1;
 return {name:row.name[i],chakra:row.chakra[i],analysis:row.analysis[i],source:row.source,practices:row.practices.map(p=>({title:p.title[i],description:p.description[i]}))};
}
