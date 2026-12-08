# GA4.7 — Academy learning experience

Owner-reported problem: the embedded quiz did not save account progress; previous actions were ambiguous and far from the player. This release changes learning UX and progress persistence only.

- Student workspace is shared by the catalog and all five lessons, with a server-backed progress bar, per-lesson completion and best formative score, scene counter, resume and one prominent save/continue action. EN/UK navigation; course, formative and final assessment content remains English.
- Versioned media bridge reads the pinned OpenMAIC standalone player's scene and submitted quiz DOM markers, sends only a bounded lesson ID, scene, score and optional return-to-course signal to the approved parent. The iframe remains opaque and script-only. The return signal focuses the nearby parent completion action; it is not an arbitrary navigation instruction.
- Practice is formative and advisory. An 80% practice result automatically records completion; manual learner-confirmed completion remains available. Existing completed IDs and certificates remain valid. Best submitted score and last saved scene persist in the account; unsent radio choices/audio playback position are not stored. Official final assessment remains the only graded certification gate (20/25), with the original private bank.
- Additive migration `20261208170000_academy_learning_progress` adds one JSONB column. Never replace existing production DB or invent older quiz scores.

## Release gates (no production writes during acceptance)

1. Exact integrated commit and full mandatory CI, including disposable PostgreSQL and the real React workspace/browser fixture.
2. From the accepted private originals, generate to a new private staging directory only:
   `node --experimental-strip-types tools/academy-progress-media.mjs "$PRIVATE_ASSETS" "$STAGED_MEDIA"`
3. Run the real-media acceptance on the actual generated five HTMLs with the installed Chromium:
   `ACADEMY_PROGRESS_PRIVATE_SOURCE="$PRIVATE_ASSETS" ACADEMY_PROGRESS_MEDIA_FIXTURE_DIR="$STAGED_MEDIA" node --experimental-strip-types --test tools/academy-progress-media-acceptance.test.mjs`
4. Require every lesson/viewport PASS, verify SHA256, original media unchanged, private paths still denied. Publish versioned files without overwriting originals; add only exact versioned allowlist to existing media virtual host, validate and guard Caddy reload. Preserve old URLs for rollback.
5. Stage exact integrated API/WEB with disposable DB and simulated mail; test actual lesson submission, refresh, account return, saved score, next action, low/retry, failure, final exam/certificate and isolation. No real mail until owner uses own account. Keep `ACADEMY_PROGRESS_MEDIA_ENABLED=1` only on staged web and later production web after versioned media HTTPS checks.
6. Reuse GA4.6 verified transport/backup/migration/rollback discipline, read actual separate service configuration and launchers before cutover. One coordinated release. No obsolete web-only profile, no blind release script, no new features.
