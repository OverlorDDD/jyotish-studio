# Oracle web releases

The Windows entry point is [Release-Web.ps1](../../tools/oracle/Release-Web.ps1). Its Bash worker and manifest helper are fetched from the same immutable commit as the feature. Use the owner’s `D:\Downloads` directory from any working directory. For each release the engineer supplies the final full merge SHA and the profile name, runs the release tests, checks the exact main CI and provides the exact command. Add a profile in `releases/` for each independently deployable feature.

```powershell
& {
  $ErrorActionPreference = 'Stop'
  $commit = '<full verified main merge SHA>'
  $release = '<reviewed profile name>'
  $dir = 'D:\Downloads'
  $file = Join-Path $dir 'Galaxiora_Release_Web.ps1'
  if (-not (Test-Path -LiteralPath $dir)) { $null = New-Item -ItemType Directory -Path $dir }
  Invoke-WebRequest -UseBasicParsing "https://raw.githubusercontent.com/OverlorDDD/jyotish-studio/$commit/tools/oracle/Release-Web.ps1" -OutFile $file
  Unblock-File -LiteralPath $file
  Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force
  & $file -Commit $commit -Release $release
}
```

`-Mode Verify` checks the active local website and public HTTPS by behavior, including when another release later carries the same feature. `-Mode Rollback` restores the recorded previous web service only when this particular deployment still owns the switch. Rollback uses the saved server-side worker. `-KeyFile` and `-OracleHost` override the existing owner SSH settings. Production runs Next.js, NestJS, Caddy and PostgreSQL on Oracle. This procedure switches only `galaxiora-web.service`.

## Feature profile

`version: 1` identifies the manifest format. `base` is the reviewed parent Git commit. Each `files` entry names a web, shared-core or workspace dependency path and its Git blob IDs `before`/`after` (`null` for an addition/removal). Check them with `git rev-parse <revision>:<path>` and `git hash-object <file>`. Only these paths are applied to a staged copy of the live sources. Clean three-way merges preserve independent live edits. A conflicting modification, creation or deletion stops before cutover. Dependency changes install in the candidate using the repository’s npm install convention. A reviewed root lockfile enables npm ci. Core changes rebuild core there. API, database changes and migrations have their own release process.

`checks` accepts public paths, expected `status`, `text` for visible copy, `html` markers, `headers` (exact value, or null for absence), and `bundle` strings which must be in a loaded chunk with identical served and built bytes. `preserve` captures existing pages' status, H1, canonical and robots, including a 404 where a feature is disabled. Prefer stable headings for this baseline. Test each modified feature through its normal browser entry point as well. `python3 tools/oracle/web_release.py check-repo deploy/oracle/releases/NAME.json COMMIT .` checks pinned sources against Git. A full Git checkout is needed for this CI check; the live Oracle tree need not be a Git checkout.

The runner uses a shared release lock, resolves the active systemd workspace, builds in an isolated directory, probes port 3114, then checks port 3000, Caddy and public HTTPS. The receipt records the previous working directory and owned override. A failed postcheck attempts guarded rollback. `PASS ORACLE_WEB_RELEASE_VERIFIED <profile> <sha>` proves a completed switch. `PASS ORACLE_WEB_FEATURE_VERIFIED` confirms current behavior without performing a switch. Logs and receipts stay under the SSH user's private `.galaxiora-release-backups` directory. The owner never has to send a key or configuration values to the engineer.

The worker reads the effective systemd drop-in paths with `busctl` and includes files waiting for daemon-reload. It checks the order before the build and again at cutover, and prints the previous and selected basenames. If the active web service uses the absolute Node launcher installed by an SCD release, the override points that launcher to the new workspace. Relative launch commands are inherited.

A removal can pin one additional reviewed file version with `removeAlso` containing its ancestor `revision` and exact Git `blob`. An unrecognized live edit still stops the overlay.

## Editorial 2.0 paired release

The `ed2-editorial` profile alone extends the same versioned worker to a paired Web/API release. The manifest separately pins its six API source/dependency files; the existing web overlay stays restricted to web paths. It stages a copy of the active API, checks its exact role-specific NEWS4 or GNR6 semantic API launcher, the listening process and systemd cgroup, production configuration reconstruction, installed Sharp, TypeScript and durable cover storage before staging Web. API launches only after the web preview passed; the old API works with the new Web public reads during preview. No Prisma migration, no reset, no replacement of private settings. Only the reviewed sources are overlaid, never a full checkout over live releases.

Both services' overrides are independently owned and rollback removes only those exact files, retaining prior drop-ins and release trees. A failed preflight never switches either. After switching, require API health and authorization, real bilingual partner anchors, canonical/hreflang/Article and sitemap on loopback and HTTPS. Existing `/uk/editorial` remains noindex; staff writes and media preview remain authenticated. Current API launcher must be the reviewed GNR6 semantic API (.news5r-semantic-active-launch.py) or NEWS4 API form (.news4-service-launch.py); the Web launcher remains NEWS4. Dry-run both the active and candidate API wrappers against the same live listener environment, preserve their complete effective settings and exact candidate TSX argv, and recheck before the switch. If different, stop and inspect its typed properties rather than guessing. Back up the service user's durable cover folder separately. Do not confuse a simulated release test with actual Oracle verification.

### ED2 operational recovery

Only ED2 may pass `-WorkerCommit <full SHA>` with its original already-green `-Commit`. The Windows entry point proves the worker is an exact descendant of the application commit with only the explicitly allowed operational worker, test and documentation modifications (no feature or manifest changes), and requires the exact worker main Oracle contract workflow. The original three application main workflows remain required; the feature manifest and source blobs still come from the original SHA. This avoids rerunning application CI as a deployment prerequisite for a worker-only fix. Any other changed path, non-descendant, failed CI or unrecognized launcher stops before the switch.

## GSR1 web recovery

Use the single `gsr1-recovery` manifest on the approved main revision after the application, integration and Oracle workflow checks succeed. This profile expects the ED2 web service using the NEWS4 web wrapper. An unexpected launcher or inactive service stops the release. No API switch, migration or proxy configuration change is part of GSR1.

The preview, active web and public probes require complete daily edition dates for all 100 forecast URLs, real links on the forecast hubs, the news archive and the natal guide without the old loading shell. Transient forecast outages can therefore stop this release even though the public sitemap can safely omit unverified dates. Compare the previous and current service invocations before and after the single web restart. An error after activation invokes receipt-guarded web rollback. Preserve the printed receipt and previous release. Use the same pinned revision and profile with Verify or Rollback.

## IQ1 index quality

Use the `iq1-index-quality` manifest on the approved main revision. It is a web-only release on top of GSR1 with the same NEWS4 web wrapper, live-environment build and service-stability checks. No API switch, migration or proxy change. The smoke test requires `noindex, follow` on the closed templated pages, `index` on the kept ones and a sitemap without the closed URLs. Rollback restores the previous web release, including its robots meta and sitemap.

## Horoscope v4

Use the `horoscope-v4` manifest on the approved main revision, after IQ1. It is web-only with the same guards. The Western hub and the sign pages for today, tomorrow and the week calculate the sky inside Next.js and no longer call the forecast API. The Vedic, month and year pages still do, so API health remains a precondition. No migration, API switch or dependency install. Rollback restores the v3 pages.

## Start passport

Profile `start-passport` is web-only: one birth date first on the natal page, shareable sign cards and the Ukrainian redirect of `/`. It is cut from the merged `horoscope-v4` web tree, so release `horoscope-v4` first.

## Account birth

Profile `account-birth` is web-only, after `start-passport`. Signed-in visitors can keep their chart in the account through the existing owner-only API, and the Western horoscope texts are corrected. No API or database change.

## Horoscopes: one release

`horoscopes-full` applies everything since `horoscope-v4` (start passport, account birth, Vedic v4). `horoscopes-next` applies the same target on top of a live `start-passport`. Use exactly one, matching the live site. Both are web-only.

## Own news

Profile `own-news` is web-only, after `horoscopes-full` or `horoscopes-next`. The news pages show only Galaxiora's own events, notes and reports, stories of other publishers redirect to topics, the forum leaves the index, every page gets a course invitation, and today's horoscope follows the clock. The API scanner is untouched.

## Automatic news

Profile `auto-news` is web-only, after `own-news`. The site reads our articles from the `news-data` branch. Without that branch or without live articles the news page looks as before.

Profile `news-full` leads to the same web tree as `auto-news`, but starts from a live `horoscopes-full`. Use the one that matches the live site.

Profile `news-front` is web-only, after `auto-news` or `news-full`. It replaces the look of the news pages: covers, plain headlines, topic shelves. 76 pictures are added under `public/news/covers`.

Profile `visitor-stats` is web-only, after `news-front`. Visitors are asked once about statistics, the owner's browsers are not counted, Google Analytics learns the referring site.

Profile `first-screen` is web-only, after `visitor-stats`. One low header with a menu button on phones and one row on laptops, a plain first sentence and the author on the natal page, the statistics question waits while the visitor reads the result.

Profile `result-first` is web-only, after `first-screen`. A calculated chart opens with three thoughts about the person and the full reading; 16 charts and tables are folded; visitors without a birth time get the signs and Moon texts.

Profile `your-day` is web-only, after `result-first`. The natal page greets a remembered sign or an account chart with its day; a reading ends with next steps and the Telegram channel.

## Reading texts

Profile `reading-texts` follows `your-day` and is paired: it switches the API (five text files of the birth-chart reading) and then the web (a fourth short thought, «Your period»). It reuses the ED2 pair worker: an isolated API copy, typecheck, unchanged launcher and environment, health check, then the web switch; a failure restores both. The API check builds a reading for an invented birth and requires the new texts in both languages. No database, calculation or AI provider change.

## Page bottom

Profile `page-bottom` is web-only, after `reading-texts`. The lower part of the natal page keeps one guide, five main sections and a short list of links; its Ukrainian text says «ви», and Ukrainian readers are invited to the Ukrainian lessons. The API stays as `reading-texts` left it.

## Index focus

Profile `index-focus` is web-only, after `page-bottom`. Generated yearly sign pages and five city Panchanga pages become `noindex, follow` and leave the sitemap; `yoga/gentle-breath` names `/yoga` as canonical. Every page keeps working for visitors.

## Panchanga day

Profile `panchanga-day` is web-only, after `index-focus`. The first HTML of `/panchanga` already carries the day of the default city (Kyiv, New Delhi) with its tithi, nakshatra and Rahu Kalam; without the API the page calculates in the browser as before. The lower part is shorter.

## Disk space

Each release leaves a full copy of about 1.1 GB. `Clean-Releases.ps1` shows which old copies nothing uses and, after the owner types yes, removes only their `node_modules` and `.next`. The active web and API, the latest four web and two API copies, and every folder referenced by a service, a running program, Caddy, a schedule or a link stay whole. A check that does not finish stops the cleanup.

Profile `business-flow` is paired and is the first one with a database step. Order: isolated API copy → read-only database plan → `prisma generate` and typecheck → web build and preview → full `pg_dump` with read-back → three additive migrations in one transaction, recorded in `_prisma_migrations` → a read probe of the new tables by the new code → API switch → web switch. `tools/oracle/db_migrate.py` refuses anything except additions, a remote database, unfinished history or changed migration text. Rollback returns both services and leaves the new empty tables: the previous code does not use them. The backup is `database.dump` in the private receipt; it holds personal data and must not leave the server.

Settings live in `~/.galaxiora-business.env` (600), first start: experts, partners and shop `preview` (administrator only), consultations `requests` (no payment). `Business-Mode.ps1` shows or changes them, restarts the API once and returns the previous settings if the site does not start. It cannot open payments.

Profile `site-cleanup` is paired and has no database step; it follows `business-flow`. The API gains country rows from Google Search and Google Analytics, today's server counters for the admin panel and the PDF birth report (`/api/v1/natal-report/:chartId`, sold as `natal-report`). The web gets the new admin panel, one partners page with the programme inside, currency by site language and a Tarot page without live readers. Before the build the worker loads the report renderer with the Python that prints the diplomas. After the switch a guest must receive 401 from the report, and `/uk/report` stays 404 until the owner opens sales. Return: the same command with `-Mode Rollback`; both services go back, no data is touched.

Profile `natal-book` is paired, has no database step and follows `site-cleanup`. The API replaces the short PDF report with the birth book: all sixteen charts, twelve areas of life in plain words, an evidence block for an astrologer, periods and an honest balance. The web changes the report page and every public text that named only three charts. The renderer and guest checks are the same as in `site-cleanup`. Return: the same command with `-Mode Rollback`.

Profile `site-book` is paired, has no database step and follows `natal-book`. The birth book replaces the reading on the chart page: everyone gets the short version, the administrator and buyers get all of it with the PDF. A stated birth time is exact; only the visitor's own mark turns D60 off. After the switch the worker asks for an invented birth as a guest and stops if any paid part or a PDF comes back. Return: the same command with `-Mode Rollback`.

Profile `d60-chapter` is paired, has no database step and follows `site-book`. The birth book gains a chapter on D60 and a D60 row in every area; public pages no longer call D60 provisional. Guest checks are the same as in `site-book`. Return: the same command with `-Mode Rollback`.

Profile `article-reads` is paired, has no database step and needs `d60-chapter` before it; it shares no file with the web profiles around it. The API counts opens of our own articles from the `news-data` branch and gives the administrator a list by title. Google Analytics gets the address of a published story instead of the common `/news`. Return: the same command with `-Mode Rollback`.

Profile `varga-guide` is web-only, after `d60-chapter`. The public guide `/astrology/divisional-charts` is rewritten for readers: what each of the 16 charts shows, how to read it and a calculated example. Return: the same command with `-Mode Rollback`.

Profile `my-universe` is web-only, after `varga-guide`. The public page `/my-universe` replaces the private dashboard; `/personal` redirects to it. The journal is removed from the interface; its entries and API stay untouched. Return: the same command with `-Mode Rollback`.

Profile `share-cards` is web-only, after `my-universe`. A link to any page or article now shows its own picture and title in Telegram, X and messengers instead of two generic drawings. Messengers keep old previews for a while; Telegram's @WebpageBot refreshes a link. Return: the same command with `-Mode Rollback`.

Profile `blog-authors` is paired, has no database step and follows `my-universe` and `article-reads`. The administrator may let an account write for the blog (`/editorial`, `/blog`); an article may exist in one language. The right is a row in the existing table of granted rights. Guest checks: `/uk/blog`, the closed editorial API, and the unchanged birth book. If the API returns to the previous version while one-language articles exist, they are hidden, not lost. Return: the same command with `-Mode Rollback`.

Profile `horoscope-cards` is web-only, after `share-cards`. Links to the two horoscope hubs get a picture for the first time, and the sign pages take the look of the other share pictures: the sign's constellation, its name and dates. Return: the same command with `-Mode Rollback`.

Profile `brand-home` is web-only, after `horoscope-cards`. The site name and its spellings are explained on the birth chart page instead of `/about`; `/about` opens with a button to the chart. No address changes. Return: the same command with `-Mode Rollback`.

Profile `news-desk` is paired and has a database step: two new tables for news written on the site (`20270101180000_news_desk`), a full backup before them. It follows `blog-authors`, `share-cards`, `horoscope-cards` and `brand-home`. Guest checks: the public list of open news, and the closed desk. If the site returns to the previous version the new tables stay; stories written on the site are then not shown, and branch articles show as in the branch. Return: the same command with `-Mode Rollback`.
