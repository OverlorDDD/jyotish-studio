/** Oracle 2026-12-04 source qualification shortlist, no publication approval.
 * Scores are lower-bound within one observed feed, not future production yield.
 * Keep the classifier hint from the audited registry; scheduler priority may
 * use the actual dominant topic. No beehiiv host-only attribution. */
import type {Topic} from './news-domain.ts';
import type {RssSource} from './news-sources.ts';
export type QualifiedSource=RssSource&{priorityTopic:Topic;potential7d:number;archive:number};
export const SCD21_PROBED_AT='2026-12-04T10:21:34.032Z';
export const SCD21_QUALIFIED:readonly QualifiedSource[]=[
 {
  "key": "scd21-thespiritualparrot-com",
  "name": "thespiritualparrot.com",
  "url": "https://thespiritualparrot.com/feed/",
  "hint": "vedic",
  "priorityTopic": "astrology",
  "potential7d": 10,
  "archive": 0,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-askastrology-com",
  "name": "askastrology.com",
  "url": "https://askastrology.com/feed/",
  "hint": "astrology",
  "priorityTopic": "astrology",
  "potential7d": 6,
  "archive": 0,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-elsaelsa-com",
  "name": "elsaelsa.com",
  "url": "https://elsaelsa.com/feed/?x=1",
  "hint": "astrology",
  "priorityTopic": "astrology",
  "potential7d": 1,
  "archive": 0,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-happierhuman-com",
  "name": "happierhuman.com",
  "url": "https://www.happierhuman.com/feed/",
  "hint": "self-development",
  "priorityTopic": "self-development",
  "potential7d": 2,
  "archive": 0,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-astronomy-com",
  "name": "astronomy.com",
  "url": "https://www.astronomy.com/feed/",
  "hint": "astronomy",
  "priorityTopic": "astronomy",
  "potential7d": 2,
  "archive": 0,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-blog-galaxyzoo-org",
  "name": "blog.galaxyzoo.org",
  "url": "https://blog.galaxyzoo.org/feed/",
  "hint": "astronomy",
  "priorityTopic": "astronomy",
  "potential7d": 1,
  "archive": 0,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-todaysjourneytarot-com",
  "name": "todaysjourneytarot.com",
  "url": "https://todaysjourneytarot.com/feed/",
  "hint": "tarot",
  "priorityTopic": "tarot",
  "potential7d": 7,
  "archive": 0,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-angelorum-co",
  "name": "angelorum.co",
  "url": "https://angelorum.co/feed/",
  "hint": "tarot",
  "priorityTopic": "tarot",
  "potential7d": 1,
  "archive": 2,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-tarotcake-com",
  "name": "tarotcake.com",
  "url": "https://tarotcake.com/feed/",
  "hint": "tarot",
  "priorityTopic": "tarot",
  "potential7d": 1,
  "archive": 1,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-mitabhan-wordpress-com",
  "name": "mitabhan.wordpress.com",
  "url": "https://mitabhan.wordpress.com/feed/",
  "hint": "tarot",
  "priorityTopic": "tarot",
  "potential7d": 1,
  "archive": 0,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-tabi-org-uk",
  "name": "tabi.org.uk",
  "url": "https://tabi.org.uk/feed/",
  "hint": "tarot",
  "priorityTopic": "tarot",
  "potential7d": 1,
  "archive": 0,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-newagehipster-co",
  "name": "newagehipster.co",
  "url": "https://www.newagehipster.co/blog?format=RSS",
  "hint": "tarot",
  "priorityTopic": "tarot",
  "potential7d": 0,
  "archive": 27,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-ethony-com",
  "name": "ethony.com",
  "url": "https://ethony.com/feed/",
  "hint": "tarot",
  "priorityTopic": "tarot",
  "potential7d": 0,
  "archive": 10,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-jamesricklef-wordpress-com",
  "name": "jamesricklef.wordpress.com",
  "url": "https://jamesricklef.wordpress.com/feed/",
  "hint": "tarot",
  "priorityTopic": "tarot",
  "potential7d": 0,
  "archive": 8,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-asanaathome-com",
  "name": "asanaathome.com",
  "url": "https://asanaathome.com/feed/",
  "hint": "yoga",
  "priorityTopic": "yoga",
  "potential7d": 1,
  "archive": 4,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-aerialyogazone-com",
  "name": "aerialyogazone.com",
  "url": "https://www.aerialyogazone.com/blog/feed/",
  "hint": "yoga",
  "priorityTopic": "yoga",
  "potential7d": 0,
  "archive": 4,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-fitsri-com",
  "name": "fitsri.com",
  "url": "https://www.fitsri.com/feed",
  "hint": "yoga",
  "priorityTopic": "yoga",
  "potential7d": 0,
  "archive": 2,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-theyoganomads-com",
  "name": "theyoganomads.com",
  "url": "https://theyoganomads.com/feed/",
  "hint": "yoga",
  "priorityTopic": "yoga",
  "potential7d": 0,
  "archive": 2,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-yogabycandace-com",
  "name": "yogabycandace.com",
  "url": "https://www.yogabycandace.com/blog?format=RSS",
  "hint": "yoga",
  "priorityTopic": "yoga",
  "potential7d": 0,
  "archive": 2,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-jbrownyoga-com",
  "name": "jbrownyoga.com",
  "url": "https://www.jbrownyoga.com/blog?format=RSS",
  "hint": "yoga",
  "priorityTopic": "yoga",
  "potential7d": 0,
  "archive": 1,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-appliedvedicastrology-com",
  "name": "appliedvedicastrology.com",
  "url": "https://www.appliedvedicastrology.com/category/astro-blog/feed/",
  "hint": "jyotish",
  "priorityTopic": "astrology",
  "potential7d": 1,
  "archive": 0,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-ravindergrover-com",
  "name": "ravindergrover.com",
  "url": "https://ravindergrover.com/category/vedic-astrology/feed/",
  "hint": "jyotish",
  "priorityTopic": "jyotish",
  "potential7d": 1,
  "archive": 0,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-ashevillevedicastrology-wordpress-com",
  "name": "ashevillevedicastrology.wordpress.com",
  "url": "https://ashevillevedicastrology.wordpress.com/feed/",
  "hint": "jyotish",
  "priorityTopic": "jyotish",
  "potential7d": 0,
  "archive": 4,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-positively-mindful-com",
  "name": "positively-mindful.com",
  "url": "https://www.positively-mindful.com/blog/feed",
  "hint": "meditation",
  "priorityTopic": "self-development",
  "potential7d": 1,
  "archive": 1,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-peaceinside-me",
  "name": "peaceinside.me",
  "url": "https://peaceinside.me/rss.xml",
  "hint": "meditation",
  "priorityTopic": "meditation",
  "potential7d": 0,
  "archive": 6,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-instituteformindfulleadership-org",
  "name": "instituteformindfulleadership.org",
  "url": "https://instituteformindfulleadership.org/blog/feed/",
  "hint": "meditation",
  "priorityTopic": "meditation",
  "potential7d": 0,
  "archive": 3,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-mindfulness-for-life-org",
  "name": "mindfulness-for-life.org",
  "url": "https://mindfulness-for-life.org/blog?format=rss",
  "hint": "meditation",
  "priorityTopic": "meditation",
  "potential7d": 0,
  "archive": 2,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-embracemindfulness-org",
  "name": "embracemindfulness.org",
  "url": "https://embracemindfulness.org/feed/",
  "hint": "meditation",
  "priorityTopic": "meditation",
  "potential7d": 0,
  "archive": 1,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-anandmehrotra-in",
  "name": "anandmehrotra.in",
  "url": "https://anandmehrotra.in/feed/",
  "hint": "vedic",
  "priorityTopic": "vedic",
  "potential7d": 0,
  "archive": 6,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-sallykirkman-com",
  "name": "sallykirkman.com",
  "url": "https://sallykirkman.com/feed/",
  "hint": "astrology",
  "priorityTopic": "astrology",
  "potential7d": 10,
  "archive": 0,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-traceylrogers-substack-com",
  "name": "traceylrogers.substack.com",
  "url": "https://traceylrogers.substack.com/feed",
  "hint": "astrology",
  "priorityTopic": "astrology",
  "potential7d": 2,
  "archive": 0,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-bigskyastrology-com",
  "name": "bigskyastrology.com",
  "url": "https://www.bigskyastrology.com/blog/feed/",
  "hint": "astrology",
  "priorityTopic": "astrology",
  "potential7d": 1,
  "archive": 0,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-lunar-returns-com",
  "name": "lunar-returns.com",
  "url": "https://lunar-returns.com/feed/",
  "hint": "astrology",
  "priorityTopic": "astrology",
  "potential7d": 0,
  "archive": 11,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-community-thriveglobal-com",
  "name": "community.thriveglobal.com",
  "url": "https://community.thriveglobal.com/feed/",
  "hint": "self-development",
  "priorityTopic": "self-development",
  "potential7d": 1,
  "archive": 4,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-liveboldandbloom-com",
  "name": "liveboldandbloom.com",
  "url": "https://liveboldandbloom.com/feed.xml",
  "hint": "self-development",
  "priorityTopic": "self-development",
  "potential7d": 1,
  "archive": 1,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-forwardstepsblog-com",
  "name": "forwardstepsblog.com",
  "url": "https://www.forwardstepsblog.com/feed/",
  "hint": "self-development",
  "priorityTopic": "self-development",
  "potential7d": 0,
  "archive": 6,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-deanbokhari-com",
  "name": "deanbokhari.com",
  "url": "https://www.deanbokhari.com/feed/",
  "hint": "self-development",
  "priorityTopic": "self-development",
  "potential7d": 0,
  "archive": 4,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-tim-blog",
  "name": "tim.blog",
  "url": "https://tim.blog/feed/",
  "hint": "self-development",
  "priorityTopic": "self-development",
  "potential7d": 0,
  "archive": 2,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-dailygalaxy-com",
  "name": "dailygalaxy.com",
  "url": "https://dailygalaxy.com/category/astronomy/feed/",
  "hint": "astronomy",
  "priorityTopic": "astronomy",
  "potential7d": 2,
  "archive": 0,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-planetary-org",
  "name": "planetary.org",
  "url": "https://www.planetary.org/rss/articles",
  "hint": "astronomy",
  "priorityTopic": "astronomy",
  "potential7d": 1,
  "archive": 1,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-armaghplanet-com",
  "name": "armaghplanet.com",
  "url": "https://armaghplanet.com/feed",
  "hint": "astronomy",
  "priorityTopic": "astronomy",
  "potential7d": 1,
  "archive": 0,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-public-nrao-edu",
  "name": "public.nrao.edu",
  "url": "https://public.nrao.edu/feed/",
  "hint": "astronomy",
  "priorityTopic": "astronomy",
  "potential7d": 1,
  "archive": 0,
  "allowSnippet": false,
  "kind": "brand"
 },
 {
  "key": "scd21-sciencenews-org",
  "name": "sciencenews.org",
  "url": "https://www.sciencenews.org/topic/astronomy/feed",
  "hint": "astronomy",
  "priorityTopic": "astronomy",
  "potential7d": 1,
  "archive": 0,
  "allowSnippet": false,
  "kind": "brand"
 }
];
