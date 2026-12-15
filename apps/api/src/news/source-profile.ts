import type {Topic} from '../news-domain.ts';
export type EditorialProfile={topic:Topic;trust:'dedicated'|'mixed'|'unqualified';library:boolean};
// Initial research hypotheses, not production source approvals. Only the
// separately checked active source registry can authorize network collection.
const profiles:Record<string,EditorialProfile>={
 'tiny-buddha':{topic:'self-development',trust:'dedicated',library:true},
 mindful:{topic:'meditation',trust:'dedicated',library:true},
 'lions-roar':{topic:'meditation',trust:'dedicated',library:true},
 'integral-yoga':{topic:'yoga',trust:'dedicated',library:true},
 'yoga-basics':{topic:'yoga',trust:'dedicated',library:true},
 // Verified editorial scope; commercial class/course announcements still gated.
 'renaissance-yoga':{topic:'yoga',trust:'mixed',library:true},
 'yoga-calm':{topic:'yoga',trust:'mixed',library:true},
 'good-stars-jyotish':{topic:'jyotish',trust:'dedicated',library:true},
 astrosage:{topic:'jyotish',trust:'dedicated',library:false},
 astrotwins:{topic:'astrology',trust:'dedicated',library:true},
 'tarot-lady':{topic:'tarot',trust:'mixed',library:true},
 'biddy-tarot':{topic:'tarot',trust:'mixed',library:true},
 earthsky:{topic:'astronomy',trust:'dedicated',library:false},
 'hindu-press':{topic:'vedic',trust:'dedicated',library:false},
 'hinduism-today':{topic:'vedic',trust:'dedicated',library:true},
 'farnam-street':{topic:'self-development',trust:'unqualified',library:false}
};
export const baseSourceKey=(key:string)=>key.replace(/^scd-archive:/,'').replace(/:\d+$/,'');
export function editorialProfile(key:string,hint:Topic):EditorialProfile{
 const p=profiles[baseSourceKey(key)];return p?.topic===hint?p:{topic:hint,trust:'unqualified',library:false};
}
