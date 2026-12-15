# NEWS5-R Semantic V3 RC1 — owner taxonomy and same-cohort recovery

Scope: candidate research, not public activation. Owner accepts occasional category errors to improve recall. Keep eight umbrellas. Spirituality -> Yoga; philosophy/psychology -> Self-development; Ayurveda -> Vedic tradition; numerology -> Vedic or Self-development. Specific discipline may override generic publisher labels. Esotericism needs actual subject context.

Frozen production audit SHA256 5adf73d1e2ebac8e690412939e5c046f4a89a69b82dd2563c9d396211d7a0095; snapshot 2026-12-15T09:53:35.06038Z; 635/635 distinct URL rows, no truncation. Raw audit and stored descriptions stay outside Git. Same-hash legacy 117 (15 fresh); V2.3 223 (11 fresh, 93 missing, 4 fresh missing); RC1 363 (23 fresh, 215 missing, 15 fresh missing), 142 gains and 2 prior accepts held. 103 non-rejects need paragraph or taxonomy clarification. All 8 categories represented. Local Node 22 run six test groups PASS. These are diagnostic candidate counts, not independent labels, unique events or daily publication predictions.

First paragraph: only private bounded processing for explicitly permitted sources. Require current source authorization and exact host/alias, HTTPS, pinned public DNS, robots, no redirect bypass. Article canonical must match. Read first meaningful paragraph transiently; use derived topic evidence only, never store body/paragraph. Article:published_time and article:modified_time distinct, ambiguous/missing publication evidence not silently treated as fresh. Reader primitives and mocked tests implemented; live-source integration and persisted date reconciliation remain separate acceptance work.

Identity: verified selected registry and exact publisher alias science.nasa.gov -> nasa.gov, not arbitrary feed links. NASA has administrative, personal and unrelated Earth pages; those need exclusion rather than automatic astronomy. WDR linked from Yoga.de is not an approved alias. No rights grants by identity. Universe Today declares CC BY articles (https://www.universetoday.com/contact-us); third-party images need separate rights.

Recovery preview only; no database insert, Azure calls, schema modification or service restart. Independent holdout, paragraph live probe, temporal/regression review, versioned Shadow and explicit activation remain blockers. Existing V2.3 remains frozen. PR 293 handles preview separately; no merge/deploy authorization from this evidence.

Reproduce: node --test tools/news5r-semantic.test.mjs
node tools/news5r-semantic-replay.mjs <owner-audit.txt> <report.json>
