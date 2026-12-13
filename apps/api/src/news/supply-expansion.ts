import type {RssSource} from '../news-sources.ts';
/** Qualification-only catalog, never imported by the production scheduler.
 * No implicit permission from RSS availability. Explicit API/publisher origin
 * pairs are for measurement only and may not be copied into runtime approval. */
export type ExpansionLead=RssSource&{provenance:string;endpointEvidence:'publisher-listed'|'directory-listed'|'endpoint-hypothesis';permission:'probe-only';note:string;documentedArticleOrigins?:readonly string[]};
export const NEWS4_EXPANSION_LEADS:readonly ExpansionLead[]=[
 {
  "key": "news4-exp-ttd-press",
  "name": "TTD News",
  "url": "https://news.tirumala.org/feed/",
  "hint": "vedic",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://news.tirumala.org/",
  "endpointEvidence": "endpoint-hypothesis",
  "permission": "probe-only",
  "note": "Official daily temple announcements; confirm feed and rights."
 },
 {
  "key": "news4-exp-hindustan-panchang",
  "name": "Live Hindustan",
  "url": "https://api.livehindustan.com/feeds/rss/astrology/shubh-panchang/rssfeed.xml",
  "hint": "jyotish",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://www.livehindustan.com/rss",
  "endpointEvidence": "publisher-listed",
  "permission": "probe-only",
  "note": "Publisher-listed API feed; translation/syndication permission unverified.",
  "documentedArticleOrigins": [
   "https://www.livehindustan.com",
   "https://livehindustan.com"
  ]
 },
 {
  "key": "news4-exp-hindustan-kundali",
  "name": "Live Hindustan",
  "url": "https://api.livehindustan.com/feeds/rss/astrology/kundali/rssfeed.xml",
  "hint": "jyotish",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://www.livehindustan.com/rss",
  "endpointEvidence": "publisher-listed",
  "permission": "probe-only",
  "note": "Publisher-listed API feed; permission unverified.",
  "documentedArticleOrigins": [
   "https://www.livehindustan.com",
   "https://livehindustan.com"
  ]
 },
 {
  "key": "news4-exp-hindustan-rashifal",
  "name": "Live Hindustan",
  "url": "https://api.livehindustan.com/feeds/rss/astrology/rashifal/rssfeed.xml",
  "hint": "jyotish",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://www.livehindustan.com/rss",
  "endpointEvidence": "publisher-listed",
  "permission": "probe-only",
  "note": "Avoid repeated sign-by-sign predictions as independent events.",
  "documentedArticleOrigins": [
   "https://www.livehindustan.com",
   "https://livehindustan.com"
  ]
 },
 {
  "key": "news4-exp-hindustan-spiritual",
  "name": "Live Hindustan",
  "url": "https://api.livehindustan.com/feeds/rss/astrology/spiritual/rssfeed.xml",
  "hint": "vedic",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://www.livehindustan.com/rss",
  "endpointEvidence": "publisher-listed",
  "permission": "probe-only",
  "note": "Publisher-listed API feed; permission unverified.",
  "documentedArticleOrigins": [
   "https://www.livehindustan.com",
   "https://livehindustan.com"
  ]
 },
 {
  "key": "news4-exp-hindustan-fitness",
  "name": "Live Hindustan",
  "url": "https://api.livehindustan.com/feeds/rss/lifestyle/fitness/rssfeed.xml",
  "hint": "yoga",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://www.livehindustan.com/rss",
  "endpointEvidence": "publisher-listed",
  "permission": "probe-only",
  "note": "Only explicitly relevant yoga; reject general fitness.",
  "documentedArticleOrigins": [
   "https://www.livehindustan.com",
   "https://livehindustan.com"
  ]
 },
 {
  "key": "news4-exp-hindustan-life",
  "name": "Live Hindustan",
  "url": "https://api.livehindustan.com/feeds/rss/lifestyle/jeene-ki-rah/rssfeed.xml",
  "hint": "self-development",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://www.livehindustan.com/rss",
  "endpointEvidence": "publisher-listed",
  "permission": "probe-only",
  "note": "Explicit relevance needed; permission unverified.",
  "documentedArticleOrigins": [
   "https://www.livehindustan.com",
   "https://livehindustan.com"
  ]
 },
 {
  "key": "news4-exp-science-spirituality",
  "name": "ScienceDaily",
  "url": "https://www.sciencedaily.com/rss/mind_brain/spirituality.xml",
  "hint": "meditation",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://www.sciencedaily.com/terms.htm",
  "endpointEvidence": "publisher-listed",
  "permission": "probe-only",
  "note": "RSS terms prohibit modification; discovery of original research only; no translated syndication."
 },
 {
  "key": "news4-exp-science-psychology",
  "name": "ScienceDaily",
  "url": "https://www.sciencedaily.com/rss/health_medicine/psychology.xml",
  "hint": "self-development",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://www.sciencedaily.com/terms.htm",
  "endpointEvidence": "publisher-listed",
  "permission": "probe-only",
  "note": "RSS terms prohibit modification; discovery of original research only."
 },
 {
  "key": "news4-exp-science-stress",
  "name": "ScienceDaily",
  "url": "https://www.sciencedaily.com/rss/mind_brain/stress.xml",
  "hint": "meditation",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://www.sciencedaily.com/terms.htm",
  "endpointEvidence": "publisher-listed",
  "permission": "probe-only",
  "note": "RSS terms prohibit modification; discovery of original research only."
 },
 {
  "key": "news4-exp-forever-conscious",
  "name": "Forever Conscious",
  "url": "https://foreverconscious.com/feed/",
  "hint": "tarot",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://rss.feedspot.com/consciousness_rss_feeds/",
  "endpointEvidence": "directory-listed",
  "permission": "probe-only",
  "note": "Recent Tarot editorial activity; approval required."
 },
 {
  "key": "news4-exp-owls-daughter",
  "name": "Beth Owl's Daughter",
  "url": "https://www.owlsdaughter.com/feed/",
  "hint": "tarot",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://rss.feedspot.com/tarot_rss_feeds/",
  "endpointEvidence": "directory-listed",
  "permission": "probe-only",
  "note": "Permission not established."
 },
 {
  "key": "news4-exp-fox-tarot",
  "name": "The Fox and the Tarot",
  "url": "https://www.thefoxandthetarot.com/feed/",
  "hint": "tarot",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://rss.feedspot.com/tarot_rss_feeds/",
  "endpointEvidence": "directory-listed",
  "permission": "probe-only",
  "note": "Permission not established."
 },
 {
  "key": "news4-exp-joy-vernon",
  "name": "Joy Vernon",
  "url": "https://joyvernon.com/feed/",
  "hint": "tarot",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://rss.feedspot.com/tarot_rss_feeds/",
  "endpointEvidence": "directory-listed",
  "permission": "probe-only",
  "note": "Permission not established."
 },
 {
  "key": "news4-exp-carrie-mallon",
  "name": "Carrie Mallon",
  "url": "https://carriemallon.com/feed/",
  "hint": "tarot",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://rss.feedspot.com/tarot_rss_feeds/",
  "endpointEvidence": "directory-listed",
  "permission": "probe-only",
  "note": "Permission not established."
 },
 {
  "key": "news4-exp-marthas-tarot",
  "name": "Martha's Tarot",
  "url": "https://www.marthastarot.com/blog-feed.xml",
  "hint": "tarot",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://rss.feedspot.com/tarot_rss_feeds/",
  "endpointEvidence": "directory-listed",
  "permission": "probe-only",
  "note": "Permission not established."
 },
 {
  "key": "news4-exp-chrysalis-tarot",
  "name": "Chrysalis Tarot",
  "url": "https://chrysalistarot.com/feed/",
  "hint": "tarot",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://rss.feedspot.com/tarot_rss_feeds/",
  "endpointEvidence": "directory-listed",
  "permission": "probe-only",
  "note": "Permission not established."
 },
 {
  "key": "news4-exp-astrologylover",
  "name": "Astrologylover",
  "url": "https://blog.astrologylover.com/feed/",
  "hint": "jyotish",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://rss.feedspot.com/vedic_astrology_rss_feeds/",
  "endpointEvidence": "directory-listed",
  "permission": "probe-only",
  "note": "Permission not established."
 },
 {
  "key": "news4-exp-shicuki",
  "name": "Shicuki",
  "url": "https://www.shicuki.com/blog-feed.xml",
  "hint": "jyotish",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://rss.feedspot.com/vedic_astrology_rss_feeds/",
  "endpointEvidence": "directory-listed",
  "permission": "probe-only",
  "note": "Permission not established."
 },
 {
  "key": "news4-exp-jason-yoga",
  "name": "Jason Crandell",
  "url": "https://jasonyoga.com/feed/",
  "hint": "yoga",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://rss.feedspot.com/yoga_rss_feeds/",
  "endpointEvidence": "directory-listed",
  "permission": "probe-only",
  "note": "Permission not established."
 },
 {
  "key": "news4-exp-brett-larkin",
  "name": "Brett Larkin",
  "url": "https://www.brettlarkin.com/feed/",
  "hint": "yoga",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://rss.feedspot.com/yoga_rss_feeds/",
  "endpointEvidence": "directory-listed",
  "permission": "probe-only",
  "note": "Permission not established."
 },
 {
  "key": "news4-exp-kino-yoga",
  "name": "Kino Yoga",
  "url": "https://kinoyoga.com/blog-media/feed",
  "hint": "yoga",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://rss.feedspot.com/yoga_rss_feeds/",
  "endpointEvidence": "directory-listed",
  "permission": "probe-only",
  "note": "Permission not established."
 },
 {
  "key": "news4-exp-yoga-de",
  "name": "German Yoga Association",
  "url": "https://www.yoga.de/feeds/news.rss",
  "hint": "yoga",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://www.yoga.de/aktuelles/",
  "endpointEvidence": "publisher-listed",
  "permission": "probe-only",
  "note": "German-language news; approval and classification evidence required."
 },
 {
  "key": "news4-exp-oxford-mindfulness",
  "name": "Oxford Mindfulness",
  "url": "https://oxfordmindfulness.org/feed",
  "hint": "meditation",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://rss.feedspot.com/mindfulness_rss_feeds/",
  "endpointEvidence": "directory-listed",
  "permission": "probe-only",
  "note": "Current publisher site exists; feed may have moved."
 },
 {
  "key": "news4-exp-mindfulness-association",
  "name": "Mindfulness Association",
  "url": "https://www.mindfulnessassociation.net/feed/",
  "hint": "meditation",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://rss.feedspot.com/mindfulness_rss_feeds/",
  "endpointEvidence": "directory-listed",
  "permission": "probe-only",
  "note": "Permission not established."
 },
 {
  "key": "news4-exp-insight-la",
  "name": "InsightLA",
  "url": "https://insightla.org/feed/",
  "hint": "meditation",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://rss.feedspot.com/mindfulness_rss_feeds/",
  "endpointEvidence": "directory-listed",
  "permission": "probe-only",
  "note": "Permission not established."
 },
 {
  "key": "news4-exp-embrace-mindfulness",
  "name": "Embrace Mindfulness",
  "url": "https://embracemindfulness.org/feed/",
  "hint": "meditation",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://rss.feedspot.com/mindfulness_rss_feeds/",
  "endpointEvidence": "directory-listed",
  "permission": "probe-only",
  "note": "Permission not established."
 },
 {
  "key": "news4-exp-mrs-mindfulness",
  "name": "Mrs Mindfulness",
  "url": "https://mrsmindfulness.com/feed/",
  "hint": "meditation",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://www.rsscatalog.com/Meditation",
  "endpointEvidence": "directory-listed",
  "permission": "probe-only",
  "note": "Permission not established."
 },
 {
  "key": "news4-exp-buddhistdoor-teahouse",
  "name": "Buddhistdoor Teahouse",
  "url": "https://teahouse.buddhistdoor.net/feed/",
  "hint": "meditation",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://rss.feedspot.com/buddhist_rss_feeds/",
  "endpointEvidence": "directory-listed",
  "permission": "probe-only",
  "note": "Only actual meditation practice and events; permission not established."
 },
 {
  "key": "news4-exp-arati-patel",
  "name": "Arati Patel",
  "url": "https://www.aratipatel.com/feed/",
  "hint": "self-development",
  "allowSnippet": false,
  "kind": "magazine",
  "provenance": "https://rss.feedspot.com/mindfulness_rss_feeds/",
  "endpointEvidence": "directory-listed",
  "permission": "probe-only",
  "note": "Permission not established."
 }
];
