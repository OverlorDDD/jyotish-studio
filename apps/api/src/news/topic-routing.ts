/** Publisher taxonomies are editorial evidence, not arbitrary user tags.
 * Explicit subject-specific categories can route across all eight lanes.
 * Broad lifestyle categories and source priors never overrule clear titles. */
import {smartNewsTopic,type Candidate,type Topic} from '../news-domain.ts';
import {editorialProfile} from './source-profile.ts';
const mapping:readonly [Topic,RegExp][]=[
 ['jyotish',/\b(?:vedic astrology|jyotish|nakshatra|panchang\w*|kundali|vimshottari|dasha|sidereal astrology|muhurta)\b|ज्योतिष|джйотіш/iu],
 ['tarot',/\b(?:tarot|cartomancy|major arcana|minor arcana)\b|таро/iu],
 ['yoga',/\b(?:yoga|yogic|asana|pranayama|hatha|vinyasa|restorative poses?|yoga therapy)\b|йога|пранаям/iu],
 ['meditation',/\b(?:meditation|mindfulness|mindful living|loving.kindness|vipassana|zazen|contemplative practice)\b|медитац|усвідомлен/iu],
 ['vedic',/\b(?:vedanta|vedantic|vedic tradition|hinduism|hindu tradition|bhagavad gita|upanishads?|sanatana dharma|sanskrit scriptures?)\b|ведант|упанішад/iu],
 ['astrology',/\b(?:astrology|astrological|horoscopes?|zodiac|birth charts?|planetary transits?)\b|астролог|гороскоп/iu],
 ['astronomy',/\b(?:astronomy|astrophysics|space science|night sky|astronomy essentials|constellations|exoplanets?|telescopes?|cosmology)\b|астроном|телескоп/iu],
 ['self-development',/\b(?:self.development|personal growth|personal essays|relationships?|self.compassion|self.awareness|self.worth|difficult emotions|emotional resilience|healthy habits|mental models|decision making|wellness|mindful living|grief|loneliness|stress management)\b|саморозвит|стосунк/iu]
];
const normalize=(s:string)=>s.normalize('NFKC').replace(/[-_/]+/g,' ').trim();
function categoriesFor(labels:readonly string[]){
 const found=new Map<Topic,number>();
 for(const raw of labels.slice(0,12)){
  const label=normalize(raw);if(!label)continue;
  const matches=mapping.filter(([,rx])=>rx.test(label)).map(([t])=>t);
  // "Vedic astrology" is specifically Jyotish, not generic Western astrology.
  if(matches.includes('jyotish')&&matches.includes('astrology'))matches.splice(matches.indexOf('astrology'),1);
  for(const t of matches)found.set(t,(found.get(t)??0)+1);
 }
 return found;
}
export function routeEditorialTopic(c:Candidate&{sourceKey:string;identityConfirmed:boolean}){
 const p=editorialProfile(c.sourceKey,c.hint??'self-development');
 const title=smartNewsTopic({...c,description:undefined,curatedSource:c.identityConfirmed});
 const contextual=smartNewsTopic({...c,curatedSource:c.identityConfirmed});
 // A publisher's own brand/favourites label is not subject evidence.
 const categories=(c.categories??[]).filter(label=>!(c.sourceKey==='tarot-lady'&&/^tarot lady (?:favorites|hit list)$/i.test(normalize(label))));
 const counts=categoriesFor(categories);
 const ranked=[...counts].sort((a,b)=>b[1]-a[1]||Number(b[0]===p.topic)-Number(a[0]===p.topic));
 const top=ranked[0]?.[0];
 const other=ranked[1];
 const category=top&&(!other||ranked[0][1]>other[1]||top===p.topic)?top:null;
 const matched=[...new Set([...(title?.matched??[]),...counts.keys(),...(contextual?.matched??[])])];
 if(title){
  // A publisher's specifically Vedic-astrology taxonomy disambiguates generic
  // astrology vocabulary, but does not override a different explicit subject.
  const primary=title.primary==='astrology'&&category==='jyotish'&&p.topic==='jyotish'?'jyotish':title.primary;
  return {topic:primary,matched:[...new Set([primary,...matched])],evidence:'explicit',score:6};
 }
 if(category&&c.identityConfirmed)return {topic:category,matched,evidence:'publisher_category',score:5};
 if(contextual)return {topic:contextual.primary,matched,evidence:'description',score:4};
 if(c.identityConfirmed&&p.trust==='dedicated')return {topic:p.topic,matched:[...new Set([...matched,p.topic])],evidence:'dedicated_source',score:4};
 return {topic:null,matched,evidence:'insufficient',score:0};
}
