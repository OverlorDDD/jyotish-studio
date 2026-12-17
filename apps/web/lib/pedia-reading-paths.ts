// Hand-picked examples for the lesson or guide. The renderer supplies the locale.
type Example={path:string; uk:string; en:string};
export const PEDIA_EXAMPLES:Partial<Record<string,readonly Example[]>>={
 'nakshatras':[
  {path:'nakshatra',uk:'Усі 27 накшатр, їхні межі й управителі',en:'All 27 nakshatras, their boundaries and rulers'},
  {path:'nakshatra/uttara-phalguni',uk:'Як Уттара Пхалгуні поєднує Лева й Діву',en:'How Uttara Phalguni spans Leo and Virgo'}
 ],
 'vimshottari-life-cycle':[
  {path:'pedia/vimshottari-dasha-start-calculation',uk:'Як обчислити залишок першої махадаші',en:'Calculate the balance of the first mahadasha'}
 ],
 'vimshottari-dasha-start-calculation':[
  {path:'nakshatra',uk:'Знайти управителя накшатри Місяця в таблиці',en:'Look up the ruler of the Moon’s nakshatra'}
 ],
 'divisional-charts':[
  {path:'astrology/divisional-charts',uk:'16 карт Шодашаварги від D1 до D60',en:'The 16 Shodashavarga charts from D1 to D60'},
  {path:'pedia/how-to-read-vedic-d1-chart',uk:'З чого почати читання карти D1',en:'Where to start when reading a D1 chart'}
 ],
 'how-to-read-vedic-d1-chart':[
  {path:'pedia/twelve-vedic-astrology-houses',uk:'Як визначити дім планети на прикладі карти з лагною в Терезах',en:'Find a planet’s house in a chart with Libra rising'}
 ],
 'tarot-questions':[
  {path:'pedia/three-card-tarot-spread-examples',uk:'Як запитання змінює значення трьох позицій у розкладі',en:'How the question shapes the three positions in a spread'}
 ],
 'tarot-reversals':[
  {path:'tarot/cards/death',uk:'Карта Смерть у прямому й перевернутому положеннях',en:'Death upright and reversed in a reading'},
  {path:'pedia/three-card-tarot-spread-examples',uk:'Як читати три карти разом',en:'How to read three cards together'}
 ],
 'three-card-tarot-spread-examples':[
  {path:'tarot/cards/eight-of-pentacles',uk:'Ситуація — Вісімка Пентаклів',en:'Situation — Eight of Pentacles'},
  {path:'tarot/cards/two-of-swords',uk:'Перешкода — Двійка Мечів',en:'Challenge — Two of Swords'},
  {path:'tarot/cards/magician',uk:'Наступний крок — Маг',en:'Next step — The Magician'}
 ],
 'panchanga-time-by-city':[
  {path:'panchanga/kyiv',uk:'Панчанга на сьогодні в Києві',en:'Today’s Panchanga in Kyiv'},
  {path:'panchanga/singapore',uk:'Панчанга на сьогодні в Сінгапурі',en:'Today’s Panchanga in Singapore'}
 ],
 'rahu-kalam-calculation':[
  {path:'panchanga/kyiv#pc-sun',uk:'Час Раху-кали сьогодні в Києві',en:'Today’s Rahu Kalam in Kyiv'},
  {path:'panchanga/singapore#pc-sun',uk:'Час Раху-кали сьогодні в Сінгапурі',en:'Today’s Rahu Kalam in Singapore'}
 ],
 'nakshatra-today-location-guide':[
  {path:'panchanga/kyiv#pc-five',uk:'Накшатра на сході Сонця сьогодні в Києві',en:'Nakshatra at sunrise today in Kyiv'},
  {path:'panchanga/delhi#pc-five',uk:'Накшатра на сході Сонця сьогодні в Делі',en:'Nakshatra at sunrise today in Delhi'},
  {path:'nakshatra',uk:'Місяць зараз і таблиця 27 накшатр',en:'The Moon now and the table of 27 nakshatras'}
 ],
 'what-is-tithi-lunar-day':[
  {path:'panchanga/kyiv#pc-five',uk:'Який тітхі був на сході Сонця сьогодні в Києві',en:'Today’s tithi at sunrise in Kyiv'},
  {path:'pedia/panchanga-sunrise-day-rule',uk:'Чому тітхі іноді повторюється два дні поспіль',en:'Why a tithi can appear on two consecutive days'}
 ],
 'panchanga-sunrise-day-rule':[
  {path:'panchanga/delhi#pc-five',uk:'Тітхі на сході Сонця сьогодні в Делі',en:'Today’s tithi at sunrise in Delhi'}
 ]
};
