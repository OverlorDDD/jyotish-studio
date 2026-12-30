# Galaxiora analytics upgrade (PR 248)

Extend the existing admin dashboard and VisitorAggregate table. No new infrastructure or schema migration.

## Measurement contract
- Server HTML candidates and 2xx tool HTTP operations remain separate; they are not unique people. Known redirect aliases are excluded, existing historical coverage cannot be backfilled.
- Browser events are coarse public section and allowlisted event type only. No raw IP storage, identity, fingerprint, URL/query, camera, birth details or content. No Google tag is required. Browser requests are best effort, not bot-proof; global rate limit, same-origin, DNT/GPC and opt-out, bounded request body and internal-secret guard. Client events can still be forged by sophisticated automation.
- Default NEXT_PUBLIC_FIRST_PARTY_MODE=consent. off disables browser events. anonymous permits non-identifying aggregate browser events without opt-in ONLY after jurisdictional/privacy review; separate opt-in always required for browser-day return counts. No cookies for this collector. Local last-day date and choice only. Web Locks reduce tab races, clearing storage/multiple devices and lost responses affect counts. Returning browser-days are not unique users or cohort D1 retention.
- No claims about private account visits or actual completion of a physical practice. Yoga breathing timer completion is a timer event. PDF is print intent only.
- UTC browser trends exclude today and compare only periods with observed daily views and after first observed day. A gap can indicate missing data or no traffic. Heuristic rules 50 views, 20 tool starts, 20 opt-in browser-days; no automated changes to site or paid campaigns.
- GSC uses finalized property Web data, latest observed date, prior period, sample landing pages (not exhaustive). GA4 data from existing consent-based reporting and separate dates/time zones. Source status and dates visible; missing numbers never fabricated.

## Production prerequisites
- Existing Oracle systemd web/API releases must both receive the reviewed patch; use isolated release copies, do not modify database/schema/Caddy. API and web health and rollback must be verified before acceptance. CI must be green for exact head; use current branch main baseline and preserve unrelated live files.
- Existing GA4 service account can be reused for GSC with read-only scope. In Google Cloud enable Search Console API, in GSC add the service account email as Restricted user to sc-domain:galaxiora.com (or separate GSC_SERVICE_ACCOUNT_KEY_FILE absolute path). Never upload key or print secrets. GSC missing permission must remain unavailable, not zero.
- After deploying, in Privacy choose independent first-party analytics for testing, open a public page, navigate to a second public page, verify browser metrics, tool outcomes and admin-only report. To avoid polluting real data, use a disposable DB for synthetic tests; live test clicks count as test traffic and must be acknowledged. Do not send synthetic events to production blindly.
- Confirm GSC and GA4 same date range against original Google report, not a sum of the two. Review the first full 7 days, then 30-day trend. A retention analysis needs opt-in sample and repeat visits.

## Recurrent keyboard release gate
Native skip-link markup plus fixed parser-time capture delegate (no React hydration dependency or hash mutations). Run early focus/history tests in CI including deferred hydration and JS-disabled fallback. Retain browser failure traces and screenshots as workflow artifacts. Do not bypass a failing check. Recheck complete exact-head CI before deploying.

CI evidence confirmed the original skip-navigation and delayed hydration tests pass with the parser-time delegate. JavaScript-disabled Chromium exposes Next's streamed loading boundary, not the hidden calculator. The loader now gives an explicit no-JS fallback and a keyboard-accessible methodology link; native skip-link behavior is exercised on the rendered methodology page. Dependency installation retries only explicit transport errors, with a maximum of two retries; install success remains mandatory.

## First-day display regression (2026-12-02)
Production showed 28 live browser views but historical cards read zero because the completed period predated activation. Keep live cards and live per-section/tool breakdown prominent, show unavailable historical values as dashes, report number of observed days, preserve completed-day comparisons and sample caveats. Never backfill missing events or infer a specific visitor from aggregates.

## Key metrics: entrances, internal navigation and Google freshness
First-party flow events use existing anonymous aggregates: an initial visible navigate with absent/external referrer is an entrance candidate; same-origin destination or visible public SPA route change is internal navigation; reload, BFCache and other views are separate. No identifier, raw referrer or path is submitted. Flows are best-effort and not sessions/unique people. Flow coverage is shown against existing browser views; no backfill. GA4 totalUsers remains consent-limited. Today Google Search uses dataState all, with missing rows shown unknown; preliminary values may change. GSC and GA4 dates are explicit and completed-period reports remain separate. No migrations, privacy mode changes, or new storage.

## Why the statistics showed only the owner (26 December 2026)

- Symptom: the owner knew of real visits, Google Analytics showed one user in seven days, usually with the owner's location.
- Confirmed cause: Google Analytics loads only after consent, and the only place to consent was the privacy page. First-party counters work without consent (`anonymous` mode on production) and showed 35 entrances and 60 views in the same week, without location or unique people.
- Also found: the referring site was sent with the configuration and then erased by an empty value in `page_view`; shared passport pages were not counted; the owner's browsers were counted like anyone else's.
- Change: `ConsentBar` asks once on public pages; `OwnerBrowser` excludes a browser after the admin panel is opened in it; the referring host is kept for the first page view.
- Limits: people who refuse, or whose browser sends DNT or GPC, stay out of the detailed statistics. Google's city comes from the network address and is often the provider's city.

## Reads of our own articles (30 December 2026)

- Symptom: Google Analytics showed zero for a week; nobody could say which article people read.
- Checked on the live site: the tag works. A test visitor pressed «Так, можна» and appeared in Realtime within a minute. Zero means that nobody agreed, not that nobody came. The first-party counter already runs in `anonymous` mode.
- Cause of the missing article numbers: the story counter accepted only rows of the `newsArticle` table, and our articles live in the `news-data` branch. Google Analytics received `/news` for every story.
- Change: `own-stories.ts` knows the published codes and titles; the admin panel, tab «Запити до сервера», lists article opens. The page view of a story carries its public address.
- Limits: opens are server document requests, so in-site navigation without a reload is missing and some unknown bots get in. The owner's own opens are counted here. History before the release cannot be restored.
