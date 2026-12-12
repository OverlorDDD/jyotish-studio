import type {Topic} from '../news-domain.ts';
import type {RssSource} from '../news-sources.ts';
/** Exact configured RSS keys from 2026-12-12 owner admin/health. This is not
 * current production configuration or independent permission to republish. */
export const NEWS4_BASELINE_KEYS=["astrology-podcast","astrosage","astroved","astrotalk","hinduism-today","hindu-press","tricycle","lions-roar","mindful","astrology-hub","astrotwins","elephant-journal","yoga-basics","earthsky","nasa-science","universe-today","tiny-buddha","daily-tarot-girl","integral-yoga","good-stars-jyotish","vedic-wisdom","positivity-blog","mark-manson","steve-pavlina","develop-good-habits","farnam-street","tarot-lady","tarotically-speaking","mary-greer","renaissance-yoga","yoga-calm","anahita-rao","shubham-alock","yes-vedanta","param-vedanta","saptarishis","anthony-louis","biddy-tarot","positive-provocations","vedicfeed"] as const;
export type SupplyLead=RssSource&{termsUrl:string;permission:'probe-only';note:string};
const horizon='https://projects.research-and-innovation.ec.europa.eu/horizon-magazine/';
const horizonTerms='https://projects.research-and-innovation.ec.europa.eu/en/horizon-magazine/republish-our-stories';
export const NEWS4_OPEN_PROBE_LEADS:readonly SupplyLead[]=[
 {key:'news4-nasa-releases',name:'NASA',url:'https://www.nasa.gov/news-release/feed/',hint:'astronomy',allowSnippet:false,kind:'news',termsUrl:'https://www.nasa.gov/nasa-brand-center/images-and-media/',permission:'probe-only',note:'NASA first-party material only; check third-party exceptions and article relevance.'},
 {key:'news4-pib',name:'Press Information Bureau India',url:'https://pib.gov.in/RssMain.aspx',hint:'yoga',allowSnippet:false,kind:'news',termsUrl:'https://www.pib.gov.in/content/3604_2_CopyrightPolicy.aspx?lang=1&reg=3',permission:'probe-only',note:'Official material may be reproduced accurately with source attribution; third-party exceptions; confirm exact feed and reuse before activation.'},
 ...(['health','social-sciences','space'] as const).map((section,i):SupplyLead=>({key:'news4-horizon-'+section,name:'Horizon — EU Research and Innovation',url:horizon+section+'/articles.xml',hint:(['meditation','self-development','astronomy'] as Topic[])[i],allowSnippet:false,kind:'magazine',termsUrl:horizonTerms,permission:'probe-only',note:'Explicit CC BY 4.0 and translation; retain original byline, source link, credit, license and changes. Runtime attribution support still required.'}))
];
/** Research leads are not endpoints, not automatically fetched, and not a
 * runtime whitelist. Permission-required sources remain offline. */
export const NEWS4_EDITORIAL_LEADS=[
 {topic:'jyotish',url:'https://vedicsiddhanta.in/transit-articles',mode:'permission-required',reason:'Publisher transit articles; ask for metadata syndication'},
 {topic:'jyotish',url:'https://www.hindustantimes.com/rss',mode:'permission-required',reason:'Official feeds restricted to personal/noncommercial use'},
 {topic:'tarot',url:'https://rss.feedspot.com/tarot_rss_feeds/',mode:'manual-discovery',reason:'Find individual publishers; directory is not permission'},
 {topic:'tarot',url:'https://www.tarotassociation.net/',mode:'permission-required',reason:'Association events and practice; distinguish course advertising'},
 {topic:'yoga',url:'https://www.yogajournal.com/featured',mode:'permission-required',reason:'Active practice journalism, publisher access/terms gate'},
 {topic:'meditation',url:'https://www.buddhistdoor.net/news/meditation-and-buddhist-practice/',mode:'permission-required',reason:'Meditation and practice news, request approved feed'},
 {topic:'vedic',url:'https://hindutone.com/news/',mode:'permission-required',reason:'Explicit no bulk scraping/republication without written permission'},
 {topic:'vedic',url:'https://www.hinduismlive.com/',mode:'manual-discovery',reason:'Discover original publishers, not republish an aggregator'},
 {topic:'self-development',url:'https://www.psychologytoday.com/',mode:'permission-required',reason:'Current practitioner and research articles, check rights'},
 {topic:'all',url:'https://www.opennewswire.org/',mode:'manual-discovery',reason:'Open-license publisher directory; verify license on original item'},
 {topic:'vedic',url:'https://hinduism.stackexchange.com/help/licensing',mode:'community-review',reason:'CC BY-SA author attribution and API terms; Q&A is not news'},
 {topic:'meditation',url:'https://buddhism.stackexchange.com/',mode:'community-review',reason:'Q&A topics, not automatic factual news'},
 {topic:'tarot',url:'https://www.reddit.com/r/tarot/',mode:'permission-required',reason:'Manual editorial research only; Reddit approval for automated/commercial reuse'}
] as const;
