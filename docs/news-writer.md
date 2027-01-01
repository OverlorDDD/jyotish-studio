# News writer

Writes our own articles twice a day, in Ukrainian and English, only when there is something to tell (see **Topics** below). The owner approved the plan on 25 December 2026: readers see everything, Google sees only what he approves.

**Where it runs.** GitHub Actions, `News: write`, 03:23 and 12:23 UTC. It never touches main, Oracle, the API or the database. Articles are JSON files in the `news-data` branch; the site reads them (`apps/web/lib/auto-news.ts`), checks every field and keeps the last good copy for ten minutes and longer if GitHub is down.

**Steps.** World news index (`world.mjs`: GDELT's open 15-minute files for the last 72 hours, no key; its search service refuses GitHub), our source list and direct feeds → grouping by event → at least two publishers with their own text → opening paragraphs, only where robots.txt allows. No fresh event: a column, but only about a near event of the sky or the calendar. Then the desk (`desk.mjs`): up to three drafts of different build → the code picks the best → the editor names weak sentences and their replacements, the code puts them in place (`patch.mjs`) and drops a change that makes things worse → the critic checks every claim: invented facts are cut out, advice stays → English version → last gate. A text that does not become good is not printed; it is kept with the reasons in `rejected.json` of the `news-data` branch. After two refusals a topic waits for the next run.

**The owner's topics first, then the robot's own** (`approved.mjs`, `ideas.mjs`, 31 December 2026). The owner gets ten topics of one category and says which are good; those are written first. When a category has none left, the robot chooses and publishes by itself. He asked for 6–12 articles a day: one per category a run, two a day, twelve in all.
- The list is `approved.json` in the `news-data` branch: `{"v":1,"own":"live","items":[{"id","topic","title","facts" or "sources","angle","link","publishAt"}]}`. Only a topic he said yes to goes into `items`. `title` becomes the Ukrainian headline word for word. A wrong entry is skipped with a warning.
- Without `publishAt` the article goes out as soon as it is written, one per category a run. With it the article is written at once and the site shows it at that time: `validRow` opens a row one hour before its `publishedAt`, and the copy of the index lives ten minutes, so 09:55 in the field means about 09:00 on the site.
- After three failures a topic waits for a person; the run summary names it, and the category goes over to the robot's choice.
- `own`: `live` (also when absent), `news` (reports and dated events go out, newcomer's questions stay drafts), `draft`, `off`. A broken file or an unknown word counts as `off`.
- Own choice, in this order: a report by two independent sources; a near event of the sky or the calendar; a question of a newcomer. For the last one the model gets four packs of facts from our own pages and proposes questions, a second request marks them with a stranger's eye, and only 7 of 10 and more goes on. A pack rests for 45 days.
- Own articles need higher marks (`strict` in `desk.mjs`), and their headline is chosen apart: six variants, the same stranger's marks and a check that the text really says so (8 of 10); without a good and honest one the article is not printed.
- What no check can promise: a wrong fact inside a source that two sites repeat, a clumsy but correct sentence, a topic the owner simply does not like. Own articles are closed to Google until he opens them.
- `suggest.mjs <topic>` prints fresh reports and near events as material for the next ten.
- The index holds 400 rows, as many as the site reads. Old previews leave first, then the robot's own articles; approved ones and those open to Google stay.
- Trial: start `News: write` from another branch. It prints drafts in the log of the run and touches nothing; `trial: own` leaves the list aside and shows what the robot chooses itself.

**Topics** (`TOPICS.md`, `topics.mjs`; 31 December 2026). The owner liked the texts and not the subjects: «108 beads: well explained, but who needs it now?». The cause was the plan itself. Two articles per topic a day had to be found for yoga, tarot, meditation and self-development, where nothing happens daily, so the date picked a random pose, card or scene; 17 of the 31 articles on the site had no reason to appear that week. Now:
- No reason and no question, no article.
- Reports: forecasts of other sites, notices of one town, galleries and viewing guides for other countries are dropped (`dull`); outside astronomy a headline must tell of something found, studied, restored or opened; the same event is not taken twice in three weeks (`repeats`).
- Columns: Mercury, Venus or Mars enters a sign, New or Full Moon and its nakshatra, Ekadashi (once a month), the Moon near a bright planet, all within the next three days (`occasions`, `covered`).
- The headline of a column must name its event (`gate.mjs`); `EDITOR.md` has a section on headlines. The rest of the voice is unchanged.
- `timely()` in `apps/web/lib/auto-news.ts` tells news from evergreen columns. Telegram posts only timely ones. The news front page shows only timely ones after the next web release; topic pages keep everything.

**Gate** (`gate.mjs`). Structure and length, numbers and names present in the facts, no nine-word run from a source and no six-word run from the voice sample, Ukrainian without Russian letters, address «ви», no promises, medical claims or links, no repeated title.

**Rules.** `EDITOR.md` is the rulebook the model gets with every request. It is in Ukrainian so the owner can edit it on GitHub. `samples.mjs` holds six hand-written texts that set the tone; each request carries one from another column. Five builds of an article take turns.

**Desk check** (`lint.mjs`, `morph.py`). Remarks with weights and quotations: stock phrases, inflated meaning, props absent from the facts, officialese and calques, sentences of one length, triads, identical sections, a moral at the end, openings and phrases already used in the last sixty articles; for Ukrainian also unknown words, cases and agreement by the pymorphy3 dictionary. More than 4 points is unfit. The six samples get 0–2, the 23 drafts of 25–26 December got 6.5 and more; six of them stay in `rejected-drafts.json` as a test. A word from the facts is always allowed.

**Critic.** A separate request lists claims absent from the facts and marks concreteness, usefulness, natural language and freshness. Each mark must be 5 or higher and the sum 23 or higher: a small model gives 5–6 to good texts too, so the marks only stop the plainly weak ones. Invented facts are still cut out. A complaint counts only when its quotation really is in the text.

**Pictures on the cards.** `cards.mjs` says what is drawn on each of the 78 cards, so the author need not guess and the critic does not call a true detail an invention.

**Lunar days.** `tithis.mjs` tells the story of each tithi. The Vedic column no longer uses the Moon's star, which the Jyotish column describes the same day.

**After a cut.** `orphans()` finds sentences that leaned on a removed one («this constellation») and asks the editor to make them stand alone. A claim made mostly of the facts' own words is not an invention, whatever the critic says.

**The shelf** (`columns-1.mjs`, `columns-2.mjs`, `columns.mjs`). 28 finished columns without dates, four for each topic except astronomy, in both languages, written by AI in the desk's voice and passed through the same gate. Since 31 December 2026 the run no longer takes from it: a column without a date is not news. It stays for topic pages, by hand.

**Where the rules come from.** Google's guidance on generated content, helpful content and scaled content abuse; Wikipedia's «Signs of AI writing» and the MIT-licensed `blader/humanizer` skill (ideas, no text copied); common Ukrainian editing advice. The aim is a useful text, not deceiving detectors: each article still says that AI prepared it.

**Limits.** 400 requests a day. Drafts go round the strong models, each within its own free limit: `gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3-flash-preview` (about 20 requests a day each by users' reports, not confirmed by Google); then and for everything else `gemini-3.5-flash-lite` (about 500). `NEWS_STRONG_MODEL` names one strong model or `none`. A spent or overloaded model rests, the text is not blamed. After three rejected news drafts a topic uses only columns until the next day.

**Settings on GitHub.** Secret `GEMINI_API_KEY`: only the owner enters it. Variable `NEWS_WRITER_MODEL` is optional. `NEWS_WRITER_MODE` is no longer read: the switch is `own` in `approved.json`.

**Owner's decisions.** `News: review` with article codes: `google-yes`, `google-no`, `publish`, `hide`.

**Switching off.** `"own":"off"` stops the robot's own choice; disabling the `News: write` workflow stops everything. GitHub itself disables schedules in public repositories after 60 days without activity.

**Trials with the real model, 31 December 2026.** Eight of eight approved topics came out, even and sometimes dry. Of the robot's own choice about half of the categories got an article; reports were the best, questions the weakest, two of the last three were skeletons after the critic's cuts. Hence the rule on short paragraphs, the honest headline, the remark on intensifiers and `own: news`.

**First real run, 25 December 2026.** Seven articles for eight topics: the prose was generic, one word was misspelled, dates were written as «today». Astronomy was rejected four times: its facts were too thin. GDELT answered HTTP 429 or not at all from GitHub, so all seven were columns. The direct feeds, the library and the style remarks answer these findings.

**Second run, 26 December 2026.** Two articles; about half of the requests got HTTP 503 and the others were mostly too short. A 5xx answer no longer uses up an attempt: the writer waits, and after three in a row it moves to `gemini-3.1-flash-lite` for the rest of the run.

**Third run, 26 December 2026.** Sixteen articles, 197,046 tokens a day in total. The owner's verdict and ours: cups of tea and kitchens everywhere, dates repeated, cases broken («у неділя»). The desk above replaces the single request with style remarks.

**Fourth run, 26 December 2026.** Two articles of eight, 144 requests, 56 minutes. The desk was strict in the wrong place: the critic called ordinary advice an invention, and each rewrite of the whole text repaired one sentence and broke another. Hence sentence replacements, several drafts, claims sorted into facts and advice. The news story kept feet and miles, so `metric()` adds metric values to the facts.

**Fifth run, 26 December 2026.** One article of eight, 39 drafts, one hour. The critic gave 4–6 to good drafts of the strong models and called true details of the cards inventions. Hence `cards.mjs`, the softer threshold and the shelf.
**Sixth run, 27 December 2026.** Seven articles of eight, 69 requests, about 20 minutes, 367,803 tokens. Self-development was refused three times. Reading them showed: «сьогодні» in a text dated tomorrow, one «обери» among «ви», a sentence left without its constellation after a cut, square breathing inside a lunge, a stray question at the end of a meditation, and the same star in the Jyotish and Vedic columns. Each has a rule or better facts now. These changes have not run with the real model yet.

**World index as files, 27 December 2026.** GDELT's search answered 429 in every run, so no topic but astronomy could have news. The raw files work from GitHub: 288 files, none failed, 9 seconds. Real shared stories were found for astronomy only; the other subjects mostly get forecasts, promotion, films and politics, which we do not retell, so they keep the columns.

**Seventh run, 27 December 2026.** Every topic had two articles by the afternoon: five new texts and three from the shelf. By then the strong models had spent their free drafts, and 25 of 34 drafts came from the small one: correct but flat, with thoughts said twice. Hence `dedupe()`, no second draft when the first is good, and two refusals a topic instead of three.

**1 January 2027.** The robot published a story about a Godzilla film under Astronomy: its title has the word «Supernova». Hidden the same day, before the evening post. `world.mjs` now drops sites and words of films, series and games.

**Since January 2027 the owner runs the news on the site** (docs/news-desk.md). A decision made there stands above this branch: an article taken down on the site stays down whatever the branch says.
