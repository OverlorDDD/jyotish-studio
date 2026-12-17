# GA7 · Timing & Predictive Techniques

See [the course brief](https://github.com/OverlorDDD/jyotish-studio/issues/281). Five English lessons cover Vimshottari balance, nested periods, reading the rulers, Gochar and integrated timing. The Ukrainian and English catalogs use one English edition. This change leaves Level V closed.

The server selects course `timing-iv` and enrollment revision `jyotish-timing-iv-en-v1`. Existing Academy tables already scope enrollments, attempts, challenges and credentials by enrollment and revision. Keep previous revisions and their private files in place. No database migration or payment change is required.

## Level IV narration

The five private players use the owner’s OpenMAIC recordings in lesson order (31, 30, 30, 30 and 30 clips). In lesson five, scene seven, the D9 and D10 comparison remains on the slide and in the reading notes. Captions and transcripts follow the supplied recording. The existing practice items, guide, exam, course revision and credential policy stay unchanged.

Stage all five players together in a new private directory with the approved guide and exam. Verify their hashes, all 151 audio references, the sandboxed player and access checks before activating the matching API registry. Keep the previous API and its matching private directory together for rollback.

## Access and assessment

* The default is closed. Use the existing Academy gates, plus API-only `ACADEMY_LEVEL_IV_ENABLED=1` and `ACADEMY_LEVEL_IV_DIR` pointing to a fresh absolute directory beneath `/srv/galaxiora-academy/private/` in production. Serve the five approved lesson HTML files, guide and exam only through the existing authenticated API. Never place private assets in the Next application, a public media directory, CI, a Git checkout or a public log.
* The API checks the current role on every private request. The seven pins in the course registry and private profile cover all five lessons, the PDF guide and the server-only bank. The catalog remains locked for guests and non-admins. Private study events stay out of public Academy metrics.
* Complete all five lessons to start. There are five cases with five independently scored single-choice items each. The server shuffles cases and choices per attempt and preserves the five steps within a case. It returns no keys, explanations or objective metadata. Twenty correct responses out of 25 pass. An open attempt expires after one hour. The existing policy allows five starts per UTC day. Only submitted scores persist. Refreshing clears selections.
* Passing and confirming the delivery address allow one Academy Diploma of Completion per enrollment. The PDF carries the GA-JY-IV prefix, a verification link and a QR code. Public verification hides names until explicit opt-in and never reveals email or score. This is a Galaxiora course credential.
* In the administrator account, use the Level IV progress card or open `/en/academy?course=timing-iv`. Review the interactive content and instructor matrix privately before authorizing release.

## Acceptance

Public CI uses synthetic data. For private acceptance use a disposable PostgreSQL database, loopback Next and Nest services, isolated mock mail and the exact four course revisions. Run the existing Academy policy, learning progress, HTTP and browser route suites. Run the Level II and III browser commands and repeat `tools/academy-level-iii-browser-acceptance.mjs` with `--level-iv`. The same route lifecycle drains requests before closing each browser context. Check the desktop and mobile players, progress and reload, assessment widths down to 320 px, failed and successful attempts, email attachment equality, account link, verification privacy and access loss on demotion. A green GitHub check alone cannot establish private asset acceptance.

Stage on Oracle first. Keep the owner archive off the public site. Release requires separate approval, matching accepted source and assets, verified backup, rollback and live service and HTTPS checks. To withdraw IV independently, disable its API flag while retaining records and signed-off assets.
