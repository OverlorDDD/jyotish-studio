import {RSS_SOURCES,NEWS4_TEXT_CANDIDATES,SCD23_CANDIDATE_FEEDS,SCD30_SITE_FEEDS,isScd21RightsHeld} from '../apps/api/src/news-sources.ts';
import {SCD21_QUALIFIED} from '../apps/api/src/news-scd21-qualified.ts';
import {NEWS4_BASELINE_KEYS,NEWS4_OPEN_PROBE_LEADS} from '../apps/api/src/news/supply-catalog.ts';
import {NEWS4_EXPANSION_LEADS} from '../apps/api/src/news/supply-expansion.ts';
import {SCD34_TEXT_LEADS} from '../apps/api/src/news-scd34-leads.ts';
const baseline=new Set(NEWS4_BASELINE_KEYS);
const deficit=new Set(['jyotish','tarot','yoga','meditation','vedic','self-development']);
export function supplyCatalog(){
 const rows=[
  ...RSS_SOURCES.map(s=>({...s,cohort:baseline.has(s.key)?'historical-configured':'registered-candidate'})),
  ...[...NEWS4_TEXT_CANDIDATES,...SCD23_CANDIDATE_FEEDS,...SCD30_SITE_FEEDS,...SCD21_QUALIFIED.filter(s=>s.potential7d>0)].map(s=>({...s,cohort:'registered-candidate'})),
  ...[...NEWS4_OPEN_PROBE_LEADS,...NEWS4_EXPANSION_LEADS,...SCD34_TEXT_LEADS].filter(s=>deficit.has(s.hint)).map(s=>({...s,cohort:'probe-only'}))
 ];
 const keys=new Set(),urls=new Set(),out=[];
 for(const s of rows){
  // Earlier rights holds and robots findings remain authoritative.
  if(isScd21RightsHeld(s.key)||s.key.startsWith('news4-exp-hindustan-'))continue;
  const url=new URL(s.url).href;
  if(keys.has(s.key)||urls.has(url))continue;
  keys.add(s.key);urls.add(url);out.push(s);
 }
 return out;
}
export function supplementPlan(catalog,observations){
 const attempted=new Set(observations.map(o=>o.key));
 const host=url=>new URL(url).hostname.replace(/^www\./i,'').toLowerCase();
 const cooldown=new Set(observations.filter(o=>/robots|HTTP (?:403|429|503)|retry.after/i.test(o.reason||'')).map(o=>host(o.endpoint)));
 return {pending:catalog.filter(s=>!attempted.has(s.key)&&!cooldown.has(host(s.url))),deferred:catalog.filter(s=>!attempted.has(s.key)&&cooldown.has(host(s.url)))};
}
