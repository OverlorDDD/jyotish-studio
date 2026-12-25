# News writer

Writes our own articles twice a day, in Ukrainian and English, at least two per topic. The owner approved the plan on 25 December 2026: readers see everything, Google sees only what he approves.

**Where it runs.** GitHub Actions, `News: write`, 03:23 and 12:23 UTC. It never touches main, Oracle, the API or the database. Articles are JSON files in the `news-data` branch; the site reads them (`apps/web/lib/auto-news.ts`), checks every field and keeps the last good copy for ten minutes and longer if GitHub is down.

**Steps.** World news index (GDELT, no key) and our existing source list → grouping by event → at least two publishers with their own text → opening paragraphs, only where robots.txt allows → one Gemini request for both languages → gate in plain code. If a topic has no such story, a column from our own library and calculations takes its place. Source text is never stored.

**Gate.** Structure and length, numbers and names present in the facts, no nine-word run from a source, Ukrainian without Russian letters, address «ви», no promises, medical claims or links, no repeated title. One retry; then the draft is dropped.

**Limits.** 40 requests a day. About 4,500 tokens per article, 72,000 a day (estimate; the real number is in each run's summary). After three rejected news drafts a topic uses only columns until the next day. A closed key or a spent quota stops the run.

**Settings on GitHub.** Secret `GEMINI_API_KEY`: only the owner enters it. Variable `NEWS_WRITER_MODE`: absent or `preview` means articles are visible only in the `news-data` branch; `live` puts new ones on the site. Variable `NEWS_WRITER_MODEL` is optional.

**Owner's decisions.** `News: review` with article codes: `google-yes`, `google-no`, `publish`, `hide`.

**Switching off.** Set `NEWS_WRITER_MODE` to `preview`, or disable the `News: write` workflow. GitHub itself disables schedules in public repositories after 60 days without activity.

**Not verified before the first real run.** Gemini's answers, the share of rejected drafts and GDELT access: the development environment has no key and no route there.
