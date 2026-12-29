export type Currency='UAH'|'USD';
export type Offer={amountMinor:number;creditMinor:number}|null;
export type ShopProduct={code:string;grants:string[];price:Record<Currency,number>;owned:boolean;offer:Record<Currency,Offer>};
export type ShopCatalog={mode:'preview'|'live';checkout:boolean;signedIn:boolean;currencies:Currency[];termsVersion:string;missing?:string[];
 seller:{name:string;taxId:string;address:string;email:string};products:ShopProduct[]};
type Text={uk:string;en:string};
export type Level={code:string;slug:'beginner-ii'|'practitioner-iii'|'timing-iv'|'integrated-v';level:string;title:Text;result:Text;lessons:{uk:string[];en:string[]}};
export const LEVELS:readonly Level[]=[
 {code:'course-ii',slug:'beginner-ii',level:'II',title:{uk:'Сила планет та інтерпретація карти',en:'Planetary Strength & Chart Interpretation'},
  result:{uk:'Ви оціните стан кожної планети в карті D1 і зведете спостереження в одне читання.',en:'You will assess the condition of each planet in D1 and combine your notes into one reading.'},
  lessons:{uk:['Стан планет у знаках','Ролі будинків, диспозитори та відносини планет','Аспекти та з’єднання планет','Стан планет та інші чинники сили','Комплексне читання карти D1'],
   en:['Planetary dignity','House roles, dispositors and planetary relationships','Aspects and conjunctions','Planetary condition beyond sign dignity','An evidence-led D1 reading']}},
 {code:'course-iii',slug:'practitioner-iii',level:'III',title:{uk:'Планетарні йоги та практика дробових карт',en:'Planetary Yogas & Divisional Chart Practice'},
  result:{uk:'Ви перевірите, чи справді в карті є йога, і прочитаєте D9 та D10 разом із D1.',en:'You will test whether a yoga is really present and read D9 and D10 together with D1.'},
  lessons:{uk:['Від управителів будинків до йога-карак','Перевірка планетарних йог у D1','Навамша D9: від розрахунку до значення','Дашамша D10 та вибір відповідних варг','Комплексна практика D1–D9–D10'],
   en:['From house roles to yogakaraka','Testing planetary yogas in D1','Navamsa D9: from longitude to meaning','Dashamsa D10 and choosing vargas','Integrated D1–D9–D10 practice']}},
 {code:'course-iv',slug:'timing-iv',level:'IV',title:{uk:'Періоди та прогностичні методи',en:'Timing & Predictive Techniques'},
  result:{uk:'Ви розкладете життя на періоди Вімшоттарі й порівняєте їх із транзитами.',en:'You will map life into Vimshottari periods and compare them with transits.'},
  lessons:{uk:['Вімшоттарі та перший великий період','Махадаша й антардаша','Управителі періодів у натальній карті','Гочара від лагни й Місяця','Як поєднати періоди, натальну карту й транзити'],
   en:['Vimshottari and the first major period','Mahadasha and antardasha','Period rulers in the birth chart','Gochar from the ascendant and the Moon','Timing synthesis']}},
 {code:'course-v',slug:'integrated-v',level:'V',title:{uk:'Комплексна практика Джйотіш',en:'Integrated Jyotish Practice'},
  result:{uk:'Ви пройдете одну консультацію від запитання клієнта до відповіді. До курсу є методичка українською.',en:'You will take one consultation from the client’s question to your answer. The guide is in English and Ukrainian.'},
  lessons:{uk:['Чиє ім’я буде на стіні?','За ким останнє слово?','Чи встигне Мая зробити обидві справи?','Чому Юпітер знову в Раку?','Хто вибирає останній кадр?'],
   en:['Whose name goes on the wall?','Who gets the final say?','Can Maya do both?','Why is Jupiter back in Cancer?','Who chooses the last frame?']}}
];
export const BUNDLE_CODE='course-all';
export function productTitle(code:string,uk:boolean){const l=LEVELS.find(x=>x.code===code);return l?(uk?'Рівень ':'Level ')+l.level:code===BUNDLE_CODE?(uk?'Рівні II–V разом':'Levels II–V together'):code==='natal-report'?(uk?'PDF-звіт натальної карти':'PDF birth chart report'):code==='consultation'?(uk?'Консультація':'Consultation'):code;}
export function money(amountMinor:number,currency:string,uk:boolean){
 return new Intl.NumberFormat(uk?'uk-UA':'en-US',{style:'currency',currency,currencyDisplay:'narrowSymbol',maximumFractionDigits:amountMinor%100?2:0,minimumFractionDigits:0}).format(amountMinor/100);
}
/** Same rule as the API: small letters, digits and dashes. */
export function partnerCode(value:string|null|undefined){const s=(value||'').trim().toLowerCase();return /^[a-z0-9][a-z0-9-]{2,29}$/.test(s)?s:null;}
