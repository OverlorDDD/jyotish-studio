/** Galaxiora V3 candidate assessment, no publication authority. Same input
 * shape for the audit and parallel shadow. Metadata/first paragraph stay private. */
export const RULESET='news5r-semantic-v3.0-rc1';
export const TOPICS=['jyotish','astrology','tarot','yoga','meditation','vedic','self-development','astronomy'];
const DAY=86400000;
const groups={
 jyotish:'astrosage astroved astrotalk good-stars-jyotish saptarishis anahita-rao shubham-alock vedic-wisdom',
 astrology:'astrology-podcast astrology-hub astrotwins anthony-louis',
 tarot:'biddy-tarot daily-tarot-girl mary-greer tarot-lady tarotically-speaking news4-exp-carrie-mallon news4-exp-forever-conscious',
 yoga:'integral-yoga yoga-basics yoga-calm renaissance-yoga news4-exp-brett-larkin news4-exp-jason-yoga news4-exp-kino-yoga news4-exp-yoga-de',
 meditation:'mindful lions-roar tricycle news4-exp-embrace-mindfulness news4-exp-oxford-mindfulness',
 vedic:'hindu-press hinduism-today vedicfeed yes-vedanta param-vedanta news4-exp-ttd-press',
 'self-development':'tiny-buddha positivity-blog positive-provocations mark-manson steve-pavlina develop-good-habits farnam-street elephant-journal psyche',
 astronomy:'earthsky universe-today nasa-science'
};
const mixed=new Set('nasa-science news4-exp-yoga-de elephant-journal farnam-street steve-pavlina develop-good-habits tarot-lady news4-exp-forever-conscious yoga-calm renaissance-yoga astrotalk saptarishis vedic-wisdom'.split(' '));
const library=new Set('astrology-podcast astrology-hub anthony-louis good-stars-jyotish anahita-rao shubham-alock vedic-wisdom daily-tarot-girl mary-greer tarotically-speaking news4-exp-carrie-mallon biddy-tarot integral-yoga yoga-basics news4-exp-brett-larkin news4-exp-jason-yoga news4-exp-kino-yoga mindful lions-roar tricycle news4-exp-embrace-mindfulness news4-exp-oxford-mindfulness yes-vedanta param-vedanta vedicfeed hinduism-today tiny-buddha positivity-blog positive-provocations mark-manson psyche'.split(' '));
export const sourceKey=k=>String(k||'').replace(/^scd-archive:/,'').replace(/:\d+$/,'');
export function profile(key){key=sourceKey(key);const topic=TOPICS.find(t=>groups[t].split(' ').includes(key));return {topic:topic??null,dedicated:!!topic&&!mixed.has(key),library:library.has(key)};}
const norm=s=>String(s??'').normalize('NFKC').replace(/\p{Script=Latin}\p{M}*/gu,x=>x.normalize('NFD').replace(/\p{M}/gu,'')).replace(/[-_/]+/g,' ').toLowerCase();
const rules={
 jyotish:/\b(?:jyotish|jyotisha|vedic astrolog\w*|sidereal|nakshatras?|panchang\w*|kundal[il]i?|vimshottari|dashas?|muhur\w*|navam[sh]+a|varga|dashamsha|dasamsa|mahadasha|divisional charts?|graha|lagna|rahu|ketu|ashtakavarga)\b|джйотіш|ведичн.{0,8}астролог|ज्योतिष|पंचांग|राशिफल/iu,
 astrology:/\b(?:astrolog\w*|horoscopes?|zodiac|natal charts?|birth charts?|synastry|chaldean order|hellenistic|hermeticism|planetary (?:days|periods|transits?)|retrograde|rising signs?|conjunctions?|midpoints)\b|астролог|гороскоп/iu,
 tarot:/\b(?:tarot|cartomancy|oracle cards?|arcana|rider waite|card spreads?|court cards?|read reversals|reversed cards?|the hermit|the magician|the fool|(?:ace|two|three|four|five|six|seven|eight|nine|ten|page|knight|queen|king) of (?:cups|swords|wands|pentacles))\b|таро|टैरो/iu,
 yoga:/\b(?:yoga|yogic|yogi\w*|asanas?|pranayama|kundalini|chakras?|hatha|vinyasa|ashtanga|spirituality|spiritual (?:life|growth|path|practice|awakening|journey)|self realization|spiritualitat|yogalehr\w*|yogaschul\w*|weltyogatag|savasana|shavasana|mindful movement)\b|йог|духовн|чакр|योगासन/iu,
 meditation:/\b(?:meditat\w*|mindfulness|vipassana|zazen|zen|body scan|breath awareness|contemplative practice|loving kindness|buddhis[mt]|dharma|sutras?|buddha|nichiren|chanting|inner silence|concentration)\b|медитац|усвідомлен|віпасан|ध्यान साधना/iu,
 vedic:/\b(?:ayurved\w*|vedanta|vedic|vedas|upanishads?|bhagavad gita|hindu\w*|sanatana dharma|sanskrit|advaita|atman|brahman|bhakti|puja|pooja|vrat\w*|annadan\w*|brahmotsav\w*|tirumanjanam|theertham|vahanam|padmavathi|venkateswara|tukaram|abhang\w*|gurucharitra|temple|pilgrimage|devotees?|ekadashi|sankranti|katha|upadhi|self inquiry|indian culture|vedic numerology)\b|аюрвед|ведант|ведичн|індуїзм|भगवद्?\s*गीता/iu,
 'self-development':/\b(?:personal (?:development|growth|essays?)|self (?:development|improvement|awareness|compassion|esteem|worth|discovery|acceptance|care|love|regulation|inquiry)|psycholog\w*|philosophy|stoic\w*|relationships?|emotions?|emotional intelligence|mental health|social emotional learning|habits?|mindset|motivation|gratitude|thankfulness|resilience|boundaries|forgiveness|confidence|belonging|burnout|loneliness|decision making|mental models|logical fallac\w*|disappointment|creativity|communication|parenting|numerology|life lessons|meaningful life|personal values|compare your life|psychische|personlichkeitsentwicklung)\b|саморозвит|психолог|філософ|нумеролог/iu,
 astronomy:/\b(?:astronom\w*|astrophys\w*|cosmology|quasars?|exomoons?|exoplanets?|binary stars?|jwst|spacewalk|spacecraft|space mission|space station|starliner|lunar|moon base|moonlet|solar wind|solar system|heliosphere|nebula\w*|galax\w*|black holes?|asteroids?|comets?|meteors?|telescopes?|observatory|apod|planetary science|night sky|constellations?|gravitational waves|cosmic origins|space physics|space exploration|astrosociology|europa clipper)\b|астроном|телескоп|астрофіз/iu
};
function matches(text){const s=norm(text);const out=TOPICS.filter(t=>rules[t].test(s));if(out.includes('jyotish'))return out.filter(t=>t!=='astrology'&&!(t==='vedic'&&/\bvedic astrolog/.test(s)));if(out.includes('vedic')&&/\b(?:vedanta|vedic philosophy|teachings of vedas|vedic numerology|ayurved\w*)\b/.test(s))return out.filter(t=>t!=='self-development');if(out.includes('yoga')&&/\b(?:yoga philosophy|yogic philosophy)\b/.test(s))return out.filter(t=>t!=='self-development');return out;}
function cleanTitle(t){return String(t??'').replace(/^Yoga Calm Fundamentals:\s*/i,'').trim();}
const generic=/^(?:uncategorized|misc|english|episodes|blog|news|articles|premium|magazine|books|art|education|wellness|lifestyle|esoteric\w*)$/i;
const nasaNonArticle=/\/(?:people|ames|langley|directorates|sciact-team)\/|\/earth\/earth-observatory\//i;
function host(u){try{const x=new URL(u);return x.protocol==='https:'&&!x.username&&!x.password&&!x.port?x.hostname.replace(/^www\./,''):null;}catch{return null;}}
export function trustedIdentity(r){const a=host(r.feed_url),b=host(r.url);return !!a&&!!b&&(r.shadow_evidence?.identity==='verified'&&a===b||sourceKey(r.source_key)==='nasa-science'&&a==='science.nasa.gov'&&b==='nasa.gov');}
export function route(r,paragraph=''){
 const p=profile(r.source_key),title=cleanTitle(r.title),tm=matches(title),tags=(r.categories??[]).map(norm).filter(x=>!generic.test(x)),votes=new Map();
 for(const label of new Set(tags))for(const t of matches(label))votes.set(t,(votes.get(t)||0)+1);
 const cats=[...votes].sort((a,b)=>b[1]-a[1]||Number(b[0]===p.topic)-Number(a[0]===p.topic));
 const explicit=tm.find(t=>['jyotish','tarot'].includes(t))||(tm.includes('astrology')&&/\bastrolog\w*\b/i.test(title)?'astrology':null)||tm.find(t=>['vedic','astronomy'].includes(t));
 const special=/\bnumerology\b/i.test(title)?(p.topic==='jyotish'||tm.includes('vedic')?'vedic':'self-development'):null;
 let topic=special||explicit||cats[0]?.[0]||tm[0]||null,via=special?'numerology_context':explicit?'specific_title':cats.length?'publisher_category':tm.length?'title':'none';
 // A title with actual practice is stronger than a generic publisher tag.
 if(!special&&!explicit&&tm.length&&/\b(?:meditation|asana|pranayama|yoga philosophy|psychology)\b/i.test(title)){topic=tm[0];via='specific_title';}
 const context=matches(paragraph||r.description||'');
 if(context.length&&(!topic||(cats.length>1&&cats[0][1]===cats[1][1]&&!explicit&&!special))){topic=context.includes(p.topic)?p.topic:context[0];via=paragraph?'first_paragraph':'description';}
 if(!topic&&r.shadow_topic&&r.shadow_decision==='accept'){topic=r.shadow_topic;via='existing_topic';}
 if(!topic&&p.dedicated&&trustedIdentity(r)){topic=p.topic;via='publisher_prior';}
 return {topic,via,tags:[...new Set([topic,...tm,...cats.map(x=>x[0]),...context].filter(Boolean))],needsParagraph:!topic||via==='publisher_prior'||(cats.length>1&&cats[0][1]===cats[1][1]&&!explicit&&!special)};
}
const promotion=/\b(?:buy now|discount|coupon|book (?:your|a) (?:reading|consultation)|register now|enroll now|sponsored|affiliate|limited.time offer|certification program|teacher training (?:registration|starts|in)|gift guide|class passes|unlimited yoga passes|guaranteed cure|cures? cancer|shop now|sign up for|astrology courses with|your donation|donate now|lulu reads your cards)\b/i;
const admin=/\b(?:verification & validation|laboratory|center of excellence|technology insertion projects|research group|career exploration camps|partnership|membership|press credentials|invites media|job vacancies)\b/i;
const junk=/^(?:home|about us|contact us|newsletter|subscribe|read more|the hit list\b)|\b(?:casino|sports betting|coupon code|stock picks|celebrity gossip)\b/i;
const dated=/\b(?:horoscopes?|forecast|predictions?|rashifal|today|tomorrow|tonight|this week|next week|christmas|new year|webinar|workshop|retreat|registration|seminar|conference|eclipse|transit in|transit into|transit of|retrograde (?:in|begins|ends)|full moon|new moon|20\d{2})\b/i;
const education=/\b(?:how to|what is|what are|why|guide|meaning|symbolism|histor\w*|origins?|principles?|practice|philosophy|understand\w*|lessons|technique|interpretation|in birth charts|in natal charts|self inquiry|teachings|significance|read reversals|in history|life and legacy|the hermit|the magician)\b/i;
const reports=/\b(?:announc\w*|launch\w*|won|award|died|passing of|undergoes surgery|obituary|held|celebrat\w*|concludes?|performed|opening|closed|new board|pressemeldung|kooperation|vorstand|neuausgabe|forschungspreis)\b/i;
function day(ms){return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Kyiv',year:'numeric',month:'2-digit',day:'2-digit'}).format(ms);}
function date(s){return Date.parse(/(?:Z|[+-]\d\d:\d\d)$/.test(String(s))?s:String(s)+'Z');}
export function assess(r,now,paragraph=''){
 const e=r.shadow_evidence??{},p=profile(r.source_key),t=cleanTitle(r.title),routing=route(r,paragraph),age=now-date(r.published_at);
 const result=(decision,kind,reason,validUntil=null)=>({...routing,decision,kind,reason,validUntil});
 if(e.rights!=='allowed'||!trustedIdentity(r))return result('reject','unknown','rights_or_identity');
 if(r.published_accuracy!=='published'||!Number.isFinite(age)||age<0)return result('review','unknown','unverified_date');
 if(t.length<8||t.length>300||junk.test(t)||promotion.test(t)||e.format==='promotion')return result('reject','unknown','noneditorial');
 if(sourceKey(r.source_key)==='nasa-science'&&(nasaNonArticle.test(new URL(r.url).pathname)||admin.test(t)))return result('reject','unknown','nasa_nonarticle');
 if(r.legacy_reason_current==='editorial_exclusion'||r.editorial_veto==='REJECT')return result('reject','unknown','editorial_veto');
 if(e.format==='editorial_review'||r.editorial_veto==='REVIEW')return result('review','unknown','editorial_review');
 if(r.shadow_decision==='reject'&&e.identity==='verified'&&!['old_news','expired'].includes(e.temporal))return result('reject','unknown','preserved_v2_veto');
 if(!routing.topic)return result('review','unknown','topic_uncertain');
 if(e.temporal==='expired')return result('reject','event','expired',r.shadow_valid_until??null);
 // Preserve already resolved ranges; original publication date never changes.
 if(r.shadow_kind==='event'&&r.shadow_valid_until){return r.shadow_valid_until>=day(now)?result('accept','event','verified_range',r.shadow_valid_until):result('reject','event','expired',r.shadow_valid_until);}
 if(r.shadow_decision==='accept'&&r.shadow_kind==='evergreen'&&routing.topic==='tarot'&&/^(?:full|new) moon in [a-z]+ tarot spread$/i.test(t))return result('accept','evergreen','verified_recurring_practice');
 const apod=/^APOD\s*:/i.test(t)&&routing.topic==='astronomy';
 const reflective=/\b(?:today.s world|in birth charts|in natal charts|in history|historical origins|divisional horoscopes)\b/i.test(t)&&education.test(t)&&!/\b(?:forecast|predictions?|today.s horoscope|weekly horoscope|daily horoscope|registration|webinar)\b/i.test(t);
 if(apod)return age<=7*DAY?result('accept','news','dated_astronomy_report'):result('review','unknown','old_astronomy_report');
 if(dated.test(t)&&!reflective){
  const year=t.match(/\b(20\d{2})\s+year ahead\b|\byear ahead\s+(?:horoscopes?|forecast)?\s*(20\d{2})\b/i);
  if(year&&/\b(?:horoscopes?|forecast)\b/i.test(t)){const y=Number(year[1]||year[2]),py=new Date(date(r.published_at)).getUTCFullYear();if(Math.abs(y-py)<=1){const end=y+'-12-31';return end>=day(now)?result('accept','event','named_annual',end):result('reject','event','expired',end);}}
  if(!/\b(?:forecast|horoscopes?|predictions?|today|tomorrow|tonight|webinar|workshop|retreat|registration|seminar|conference|will|upcoming)\b/i.test(t)&&reports.test(t)&&age<=7*DAY)return result('accept','news','completed_report');
  return result('review','event','event_evidence_required');
 }
 if(age>7*DAY&&/\b(?:dates?,|date and|date, tithi|moonrise time|arghya timings|will be celebrated)\b/i.test(t))return result('review','event','event_evidence_required');
 if(age<=7*DAY)return result('accept',r.shadow_kind==='evergreen'?'evergreen':'news','recent_topic');
 if(r.shadow_decision==='accept'&&r.shadow_kind==='evergreen')return result('accept','evergreen','existing_timeless');
 if(!reports.test(t)&&!(/\b(?:funny .*quotes|hilarious|day planner|course enrollment|new membership|outbreaks?)\b/i.test(t))&&(education.test(t)||p.library&&routing.via!=='publisher_prior'))return result('accept','evergreen','reusable_education');
 return result('review','unknown','archive_context_required');
}
