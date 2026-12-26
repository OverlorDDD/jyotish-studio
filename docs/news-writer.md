# News writer

Writes our own articles twice a day, in Ukrainian and English, at least two per topic. The owner approved the plan on 25 December 2026: readers see everything, Google sees only what he approves.

**Where it runs.** GitHub Actions, `News: write`, 03:23 and 12:23 UTC. It never touches main, Oracle, the API or the database. Articles are JSON files in the `news-data` branch; the site reads them (`apps/web/lib/auto-news.ts`), checks every field and keeps the last good copy for ten minutes and longer if GitHub is down.

**Steps.** World news index (GDELT, no key) and our existing source list → grouping by event → at least two publishers with their own text → opening paragraphs, only where robots.txt allows → one Gemini request for both languages → gate in plain code. If a topic has no such story, a column from our own library and calculations takes its place. Source text is never stored.

**Gate.** Structure and length, numbers and names present in the facts, no nine-word run from a source, Ukrainian without Russian letters, address «ви», no promises, medical claims or links, no repeated title. Up to two rewrites; a draft with a factual or safety problem is dropped.

**Style.** `style.mjs` sends back empty words, «today» in place of a date, the column name in a title and Ukrainian misspellings (Hunspell on the runner). The draft with the fewest remarks wins; a slip between similar letters (и/і, е/є, г/ґ) is corrected from the dictionary; three or more unknown words reject the draft. `library.mjs` holds our notes on poses, meditations and observing, because the site itself has only four practices.

**Limits.** 90 requests a day. The first run took 28 requests and 38,683 tokens for seven articles. Rewrites and the model's thinking raise that; the real number is in each run's summary. After three rejected news drafts a topic uses only columns until the next day. A closed key or a spent quota stops the run.

**Settings on GitHub.** Secret `GEMINI_API_KEY`: only the owner enters it. Variable `NEWS_WRITER_MODE`: absent or `preview` means articles are visible only in the `news-data` branch; `live` puts new ones on the site. Variable `NEWS_WRITER_MODEL` is optional.

**Owner's decisions.** `News: review` with article codes: `google-yes`, `google-no`, `publish`, `hide`.

**Switching off.** Set `NEWS_WRITER_MODE` to `preview`, or disable the `News: write` workflow. GitHub itself disables schedules in public repositories after 60 days without activity.

**First real run, 25 December 2026.** Seven articles for eight topics: the prose was generic, one word was misspelled, dates were written as «today». Astronomy was rejected four times: its facts were too thin. GDELT answered HTTP 429 or not at all from GitHub, so all seven were columns. The direct feeds, the library and the style remarks answer these findings.

**Second run, 26 December 2026.** Two articles; about half of the requests got HTTP 503 and the others were mostly too short. A 5xx answer no longer uses up an attempt: the writer waits, and after three in a row it moves to `gemini-3.1-flash-lite` for the rest of the run.
