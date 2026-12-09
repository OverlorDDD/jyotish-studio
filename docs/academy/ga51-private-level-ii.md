# GA5.1 — private Level II preview acceptance

Status: draft PR #269; not merged, not deployed. Refs #268.

Level I stays public and its existing API paths select its original revision by default. Only the explicit course=beginner-ii selector enables the second revision. All protected operations use current DB ADMIN authorization, an explicit server-side flag, and six pinned private source assets. Higher levels are not selectable. No schema changes, payments, runtime LLM or TTS.

## Private source package
Use the owner's private staging archive, not GitHub: lesson-01.html through lesson-05.html and beginner-ii-exam-private.json. Compare every byte against academy-courses.ts. Install only in a private release directory under /srv/galaxiora-academy/private/ (production), owned by the operator and read-only to the service; do not put any of these files in /srv/galaxiora-academy/media, Next public/, Git history, artifacts, logs or public CI. Keep flag unset by default. On isolated staging only set ACADEMY_LEVEL_II_ENABLED=1 and ACADEMY_LEVEL_II_DIR to the reviewed absolute directory. All existing Academy production gates still apply.

## Required acceptance before merge/release
1. Full GitHub PR CI. Review exact PR head and all changed files, no unreviewed main changes.
2. Run the existing GA4.3 HTTP suite against disposable localhost galaxiora_a1_test with ACADEMY_LEVEL_II_DIR containing the verified files and mock mail. The private positive subtest must not be skipped. Verify guest/non-admin denials, demotion, two accounts, two revisions, media and transcript headers, no key leakage, stable question order, 19/20 results, certificate PDF and email identity. No live recipient.
3. Complete browser flow on the real Next + Nest + PostgreSQL + Caddy topology with the exact private player files; verify cookies, actual CSP/XFO response through proxy, opaque origin, media playback, quiz score, resume, fullscreen return, next navigation, no network leak, desktop/mobile global CSS, final assessment, PDF title/QR, verification and consent. Actual positive private-browser acceptance is outstanding; public fixture tests do not substitute for it.
4. Recover or author and review the Level II reference guide, then pin its hash and provide only an authenticated download. A missing guide is an open release blocker under GATS. No Level I guide may be substituted.
5. Use the current Oracle shared release contract, actual production ancestry, immutable reviewed main, private asset hashes, disposable DB, backup/rollback receipts. No production migration is intended. Enable Level II only after all gates and owner release approval; verify actual production HTTPS, both locales and unchanged Level I. Never print or commit the private bank, transcript, user data or answers.

No exact deploy script yet: no direct Oracle session from this chat and CI/positive browser acceptance not complete.
