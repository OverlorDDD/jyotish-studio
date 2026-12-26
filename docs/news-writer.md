# News writer

Writes our own articles twice a day, in Ukrainian and English, at least two per topic. The owner approved the plan on 25 December 2026: readers see everything, Google sees only what he approves.

**Where it runs.** GitHub Actions, `News: write`, 03:23 and 12:23 UTC. It never touches main, Oracle, the API or the database. Articles are JSON files in the `news-data` branch; the site reads them (`apps/web/lib/auto-news.ts`), checks every field and keeps the last good copy for ten minutes and longer if GitHub is down.

**Steps.** World news index (GDELT, no key), our source list and direct feeds → grouping by event → at least two publishers with their own text → opening paragraphs, only where robots.txt allows. No fresh event: a column from our own library and calculations. Then the desk (`desk.mjs`): author → code check → editor (up to two passes) → critic with the facts in hand → editor again if needed → English version → last gate. A text that does not become good is not printed; the next subject is tried.

**Gate** (`gate.mjs`). Structure and length, numbers and names present in the facts, no nine-word run from a source and no six-word run from the voice sample, Ukrainian without Russian letters, address «ви», no promises, medical claims or links, no repeated title.

**Rules.** `EDITOR.md` is the rulebook the model gets with every request. It is in Ukrainian so the owner can edit it on GitHub. `samples.mjs` holds six hand-written texts that set the tone; each request carries one from another column. Five builds of an article take turns.

**Desk check** (`lint.mjs`, `morph.py`). Remarks with weights and quotations: stock phrases, inflated meaning, props absent from the facts, officialese and calques, sentences of one length, triads, identical sections, a moral at the end, openings and phrases already used in the last sixty articles; for Ukrainian also unknown words, cases and agreement by the pymorphy3 dictionary. More than 4 points is unfit. The six samples get 0–2, the 23 drafts of 25–26 December got 6.5 and more; six of them stay in `rejected-drafts.json` as a test. A word from the facts is always allowed.

**Critic.** A separate request lists claims absent from the facts and marks concreteness, usefulness, natural language and freshness. Every mark must be 7 or higher. A complaint counts only when its quotation really is in the text.

**Where the rules come from.** Google's guidance on generated content, helpful content and scaled content abuse; Wikipedia's «Signs of AI writing» and the MIT-licensed `blader/humanizer` skill (ideas, no text copied); common Ukrainian editing advice. The aim is a useful text, not deceiving detectors: each article still says that AI prepared it.

**Limits.** 220 requests a day, usually 3 to 6 per article. The first draft is written by `gemini-3.6-flash` (variable `NEWS_STRONG_MODEL`, `none` switches it off; the free tier was reported at about 20 requests a day), everything else by `gemini-3.5-flash-lite` (about 500). A spent or overloaded model is replaced, the text is not blamed. After three rejected news drafts a topic uses only columns until the next day.

**Settings on GitHub.** Secret `GEMINI_API_KEY`: only the owner enters it. Variable `NEWS_WRITER_MODE`: absent or `preview` means articles are visible only in the `news-data` branch; `live` puts new ones on the site. Variable `NEWS_WRITER_MODEL` is optional.

**Owner's decisions.** `News: review` with article codes: `google-yes`, `google-no`, `publish`, `hide`.

**Switching off.** Set `NEWS_WRITER_MODE` to `preview`, or disable the `News: write` workflow. GitHub itself disables schedules in public repositories after 60 days without activity.

**First real run, 25 December 2026.** Seven articles for eight topics: the prose was generic, one word was misspelled, dates were written as «today». Astronomy was rejected four times: its facts were too thin. GDELT answered HTTP 429 or not at all from GitHub, so all seven were columns. The direct feeds, the library and the style remarks answer these findings.

**Second run, 26 December 2026.** Two articles; about half of the requests got HTTP 503 and the others were mostly too short. A 5xx answer no longer uses up an attempt: the writer waits, and after three in a row it moves to `gemini-3.1-flash-lite` for the rest of the run.

**Third run, 26 December 2026.** Sixteen articles, 197,046 tokens a day in total. The owner's verdict and ours: cups of tea and kitchens everywhere, dates repeated, cases broken («у неділя»). The desk above replaces the single request with style remarks. Its result with the real model is not verified yet.
