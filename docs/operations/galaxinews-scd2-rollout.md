# GalaxiNews SCD2 rollout gate

Status: draft implementation; do not deploy until CI, live preflight and owner acceptance are green.

## Editorial policy
- Confirmed source dates remain immutable (publishedAt); detected/updated timestamps are explicitly observed, not source freshness.
- Only explicitly eligible new evergreen records are tagged scd:evergreen-v2. Portal publication uses the initial PUBLISHED row insertion (discoveredAt); locale visibility may occur later when translation is ready. Do not re-date historical rows or duplicates.
- Current/daily predictions have a conservative Kyiv day/date gate; other time-sensitive records have a 48h publication window; unclassified material only within 24h. Explicit expired title dates are rejected. Evergreen bounded to five years for curated metadata-only RSS, not full article copying.
- Five confirmed external publications per category per rolling 24h is the initial target, independent of translation budget; actual supply is not guaranteed. Older evergreen cap three per category per rolling 24h. Existing Azure accrued cap, internal reservation accounting, retries and leases remain in place.
- Portal accepts topical non-promotional brand entries. Use the exact scope=portal in UA/EN acceptance and distinguish actual source freshness from portal date.
- Original licensed media where suitable, known generic paths and repeated unlicensed previews suppressed; original artwork as fallback. Thumbnail credit does not itself imply license.

## Release process
1. Capture current API/web process paths, active revision/content fingerprints, flag NEWS_SMART_DISCOVERY_ENABLED, public status and 16 portal feed samples. Compare active code content, not directory name. Verify latest main ancestry (analytics and all other changes).
2. Run npm ci, npm run db:generate, npm run test:news, npm run test:news-open-media, npm run build (plus project CI) on an isolated candidate. Never rerun the old SCD release script or replace active code with an older package.
3. Take backup and stage a fresh complete API/web release of exact approved main SHA; do not reset counters or change database schema. Confirm environment and health before switch, rollback both services on failure, preserve PostgreSQL/Caddy/analytics. No production action in this draft.
4. Verify all 8 topics UA/EN, exact portal scope, pagination, article source vs portal date, no old forecasts, duplicate stability, image fallback and visible actual UI. Confirm public status, scheduler and source scans; run read-only SCD report after 24h and 7d. Never call Azure or forced refresh just to measure health.
5. Review existing misclassified rows and old generic images via a read-only report before any bulk repair. Validate actual RSS frequency/availability on Oracle; add new publisher URLs only after verification. No blind activation. Assess calendar/rolling freshness, source diversity, translation debt and budget reservations; do not interpret reserved characters as Azure billing.

## Remaining gates
- CI and real Oracle read-back; live RSS discovery and additional qualified sources.
- Legacy taxonomy/image repair and reconciliation, story/RSS metadata parity and broader multilingual samples; validate precision before any backfill.
- End-to-end site comparison, confirmed by release candidate and live acceptance, including all 16 localized feeds.
