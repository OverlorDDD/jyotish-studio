# SCD 2.2 — supply recovery and acceptance evidence (2026-12-04)

Base: 96220629756b9e7d5d0ad8d515c039e45f48bee8, confirmed live by owner report Galaxiora_Combined_Deploy_20261204_192318.txt. 4 fresh bilingual visible category stories per rolling 24h vs aspirational 40; 3 archive imports; 897 published records; last scan 13 sources, 0 accepted, 2 errors (pre-cutover). No post-release full-day evidence yet. Do not call this SCD22 production acceptance.

## Work in this PR
- Preserve all existing approved sources, scheduler, monthly cap, no-LLM policy, database and admin contract. No production write.
- Add documented rights holds for Daily Galaxy and Fitsri in addition to AskAstrology. No new source activation.
- Technical audit distinguishes the original description-assisted A/B probe from the exact title-only same-publisher metadata admission. Offline CLI checks one explicitly named local XML file; no network or Azure. Historical potential remains a lower bound within returned feed and not live yield.
- Post-release audit from owner machine is read-only: error categories, current retry state inferred from DB, 24h and 7d source attempts, current visible bilingual source-dated stories, reservations and accrued budget. Existing SCD21 coverage policy stays authoritative. No raw error strings, secrets, private data, force scan, migration or restart.

## Shortlist disposition
These are the **43** existing technical candidates, not approved sources. Potential7d and archive are original probe hints (not verified publication rights or metadata-only yield). HOLD is a code-enforced veto; REVIEW is a targeted source-specific search with no clearance; UNRESOLVED is not reviewed/cleared. All remain inactive.

| Key | Priority topic | A/B potential7d | A/B archive | Rights state | Evidence | Decision note |
|---|---|---:|---:|---|---|---|
| scd21-thespiritualparrot-com | astrology | 10 | 0 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-askastrology-com | astrology | 6 | 0 | HOLD | https://askastrology.com/terms-and-conditions/ | Prior SCD21 review: automated disruption and protected reuse/translation restrictions. |
| scd21-elsaelsa-com | astrology | 1 | 0 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-happierhuman-com | self-development | 2 | 0 | REVIEW | https://www.happierhuman.com/contact/ | Contact route verified; no permission established. |
| scd21-astronomy-com | astronomy | 2 | 0 | REVIEW | https://www.astronomy.com/rss-feeds/ | RSS reader instructions, not permission for translated stored feed. |
| scd21-blog-galaxyzoo-org | astronomy | 1 | 0 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-todaysjourneytarot-com | tarot | 7 | 0 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-angelorum-co | tarot | 1 | 2 | REVIEW | https://angelorum.co/terms-and-conditions/ | Service terms available; no explicit RSS translation and database grant found. |
| scd21-tarotcake-com | tarot | 1 | 1 | REVIEW | https://tarotcake.com/ | Site reachable in search; no license established. |
| scd21-mitabhan-wordpress-com | tarot | 1 | 0 | REVIEW | https://mitabhan.wordpress.com/category/dosomethingforearth/ | Author reserves rights; no bilingual permission. |
| scd21-tabi-org-uk | tarot | 1 | 0 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-newagehipster-co | tarot | 0 | 27 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-ethony-com | tarot | 0 | 10 | REVIEW | https://shop.ethony.com/policies/terms-of-service | Store terms restrict duplication; applicability to separate blog feed not confirmed. |
| scd21-jamesricklef-wordpress-com | tarot | 0 | 8 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-asanaathome-com | yoga | 1 | 4 | REVIEW | https://asanaathome.com/author/admin-asana-at-home/ | All rights reserved notice, no syndication approval. |
| scd21-aerialyogazone-com | yoga | 0 | 4 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-fitsri-com | yoga | 0 | 2 | HOLD | https://www.fitsri.com/terms | Personal use; prohibits republication/copy/redistribution. |
| scd21-theyoganomads-com | yoga | 0 | 2 | REVIEW | https://theyoganomads.com/contact-us | Contact route verified; no permission established. |
| scd21-yogabycandace-com | yoga | 0 | 2 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-jbrownyoga-com | yoga | 0 | 1 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-appliedvedicastrology-com | astrology | 1 | 0 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-ravindergrover-com | jyotish | 1 | 0 | REVIEW | https://ravindergrover.com/tc/ | Copyright notice indexed; full terms fetch unavailable. |
| scd21-ashevillevedicastrology-wordpress-com | jyotish | 0 | 4 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-positively-mindful-com | self-development | 1 | 1 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-peaceinside-me | meditation | 0 | 6 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-instituteformindfulleadership-org | meditation | 0 | 3 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-mindfulness-for-life-org | meditation | 0 | 2 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-embracemindfulness-org | meditation | 0 | 1 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-anandmehrotra-in | vedic | 0 | 6 | REVIEW | https://anandmehrotra.in/ | Official site, no permission established; course promotion is not automatically eligible news. |
| scd21-sallykirkman-com | astrology | 10 | 0 | REVIEW | https://sallykirkman.com/terms-conditions/ | Search result confirms copyright; full policy fetch blocked, no clearance. |
| scd21-traceylrogers-substack-com | astrology | 2 | 0 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-bigskyastrology-com | astrology | 1 | 0 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-lunar-returns-com | astrology | 0 | 11 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-community-thriveglobal-com | self-development | 1 | 4 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-liveboldandbloom-com | self-development | 1 | 1 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-forwardstepsblog-com | self-development | 0 | 6 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-deanbokhari-com | self-development | 0 | 4 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-tim-blog | self-development | 0 | 2 | REVIEW | https://tim.blog/about/terms-of-service/ | No general rights grant; podcast-specific reuse limits do not prove permission for blog feeds. |
| scd21-dailygalaxy-com | astronomy | 2 | 0 | HOLD | https://dailygalaxy.com/term-of-use/ | Automated collection requires prior permission. |
| scd21-planetary-org | astronomy | 1 | 1 | REVIEW | https://www.planetary.org/articles/05291606-daily-mail-plagiarizes | Publisher notes guest authors may retain rights; no blanket clearance. |
| scd21-armaghplanet-com | astronomy | 1 | 0 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-public-nrao-edu | astronomy | 1 | 0 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |
| scd21-sciencenews-org | astronomy | 1 | 0 | UNRESOLVED | — | No source-specific rights evidence reviewed in this pass; disabled. |

## Focused alternative leads, not activated
- Yoga/meditation: NCCIH https://www.nccih.nih.gov/syndication and https://www.nccih.nih.gov/tools/privacy: public-domain site text and syndication for educational pages. No verified current RSS of relevant news; never redate evergreen or turn clinical evidence into spiritual treatment claims.
- Meditation: https://buddhistuniversity.net/feed offers category feeds; collections contain third-party works, so only independently licensed original newsletter articles may be considered after date/rights checks. https://sujato.wordpress.com/about/ declares author's own blog material CC0, but endpoint/current yield not established.
- Tarot/Vedic/astrology: https://www.e-tarocchi.com/rss.html encourages online RSS use but requires unmodified format. Do not assume UA translation rights. https://llewellyn.com/journal/RSS_FEEDS.php has official category RSS; earlier production found Llewellyn stale, terms/yield need recheck, not re-add blindly.
- Astronomy: ESO https://elt.eso.org/public/copyright/ explicitly permits reuse and adaptation of named press release/announcement material, credit and modification disclosure required. No verified exact feed and UI license handling yet. JPL https://www.jpl.nasa.gov/rss/ and CNEOS https://cneos.jpl.nasa.gov/feed/ official feeds; NASA/JPL policy and overlap still need exact content checks.
- ScienceDaily https://www.sciencedaily.com/terms.htm requires original feed content, direct links, and written consent for database storage: incompatible with translated persisted portal model absent permission. Phys.org https://phys.org/feeds/ prohibits changing headlines/links. Do not use either to inflate coverage.
- No broad search-result scraping, no additional paid API, no fabricated freshness.

## Final gate
1. Capture same live baseline after at least 24h and 7d, compare public coverage and actual error buckets. Snapshot of current visible last-seven-day articles is not historic daily first-visibility.
2. Investigate persistent error class and current quota before any scheduler or translation change. Source attempts/candidates/rejections are not unique articles. A safe current DB query cannot prove successful Azure API calls; check actual existing logs or authorized Azure metrics.
3. Admit a small batch only with publisher-specific rights proof, real metadata-only yield, no duplicates, exact endpoint tests from Oracle and attribution/localization checks. A 40–80 daily fresh target cannot be certified from current evidence; do not buy supply or redate.
4. Review CI for exact head, coordinate concurrent #261 and main ancestry, deploy only when needed. Owner-admin browser acceptance and actual post-release measures remain required.
