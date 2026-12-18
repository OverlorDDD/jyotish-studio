# GNR7 indexing recovery — 2026-12-18

## Reference instructions
- https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl
- https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap
- https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
Use sitemap for bulk discovery, individual inspection requests for priority URLs; no repeated requests, artificial lastmod, or indexing guarantees.

## Execution
1. GNR6 owner PASS; incident journal closure 7910b2fa.
2. Live Firecrawl maxAge=0: sitemap HTTP200, 970 locs, 970 unique (previous observation 1004; exact set difference unresolved). Robots HTTP200 Googlebot allowed public pages, private paths disallowed. News sitemap HTTP200 2 locs.
3. UK news, EN horoscope, UK horoscope, UK tarot, EN news HTTP200 self canonical and index follow; last three verified en/uk/x-default alternates. UK news old video/discussion markers absent. Sample only, not full crawl.
4. GSC domain property sc-domain:galaxiora.com: 10/10 indexed, robots allowed, successful fetch and matching canonical for UK/EN horoscope, panchanga, tarot, astrology/jyotish, news. Last crawl UK horoscope Nov16, UK tarot Nov15, EN horoscope Nov29, UK panchanga Dec3, EN panchanga Dec1, EN tarot Dec8, UK jyotish Dec14, EN jyotish and both news Dec18. Historical inspection, not live post-release crawl.
5. GSC sitemap list: sitemap.xml last downloaded Dec17 20:06 UTC; news-sitemap.xml Dec18 00:40 UTC; both zero errors/warnings and not pending. Submission and individual request tools unavailable; owner UI action pending. Do not delete existing sitemaps.
6. Public Telegram sample latest returned UA/38 and EN/36 Dec17 09:00 UTC; completeness uncertain. Oracle scheduler and publication receipt verification pending. No outreach until stable.
7. GSC baseline Dec6–11 impressions 182,177,171,190,348,355 (1423 total, mean 237.17), clicks 11. Dec12–18 impressions 138,9,0,0,2,1,0; recent data incomplete. No causal claim about news rollback.
8. GNR8 checkpoints Dec21, Dec25, Jan1, Jan15; use finalized data and equal-duration windows, compare nonbranded queries, news/nonnews, locale, indexed counts and crawl health. Freeze discretionary changes. No production changes in this audit.

## Remaining gates
Full sitemap diff and crawl; live URL inspection and owner submission; Oracle news and Telegram sustained supply; post-release traffic. GNR7 partial, not closed. No new deployment justified by current evidence.
