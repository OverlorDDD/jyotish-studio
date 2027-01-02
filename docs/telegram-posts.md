# Telegram posts

`Telegram: daily posts` publishes to @galaxiora_ua and @galaxiora_en as @GalaxioraPublisherBot. The owner approved daily posts on 30 December 2026. On 31 December they asked for posts that a person who knows nothing about astrology wants to read.

| Kyiv time | Post | Skipped after |
| --- | --- | --- |
| 09:00 | The day: `tools/social/day.mjs` | 12:30 |
| 13:00 | An article, the owner's fresh topic first | 17:00 |
| 19:00 | An article, the nearest event first, and up to three more headlines of the day | 22:30 |

**Three a day, whatever the site publishes.** With 6–12 articles a day a post for each would make people mute the channel; the other articles get a line in the evening post.

**The day.** The star beside which the Moon stands gives the headline and the advice (27 texts; what a day suits follows `STAR_WORK`, the pictures and gods follow `nakshatra-guides.ts`). When the star is the same two mornings running, the weekday's planet takes over. A New or Full Moon, a solar eclipse and New Year change the headline. Then come the hours from our public `/api/v1/panchanga/day`, rounded to five minutes, and one of four small things in turn: a Tarot card, four zodiac signs, a question, the Moon. No Sanskrit terms: the test fails on them.

**Articles.** Status `live` in `news-data` and already open on the site: news, dated columns, topics the owner approved (`approved:`) and the robot's own questions (`own:`). A category seen in the last four posts waits while others have something. Nothing repeats; headlines listed in the evening count as shown. A paragraph with a term a newcomer does not know is left out.

**Holidays.** On New Year’s Eve, New Year, Valentine’s Day and Christmas the evening takes an article on the subject before any sky event (`HOLIDAYS` in `tools/social/special.mjs`). A post written by hand for a date and time (`SPECIAL`, same file) replaces the article of that slot in both channels; only texts the owner has approved go there.

**Time.** GitHub starts our schedules five to ten hours late (seen on every scheduled workflow of this repository, December 2026). So runs are started early, wait on the runner for the right minute, five hours at most, and any run can take any post. A post that is too late is skipped, never sent at night. This keeps a runner waiting for several hours a day. A timer on our own server would do the same without it; that needs a release.

**Failures.** When no connection to Telegram is made, the post is tried again after 5, 20 and 60 seconds. When the connection breaks later, the post may already be in the channel, so the run does not repeat it: the next run does if the record has no mark. On 1 January 2027 this happened at 19:00 in the Ukrainian channel, and a run that was waiting in line posted it ten seconds later.

**The record** is `telegram.json` in the `social-data` branch, saved after every post; each post of each channel is marked, so a second run adds nothing.

**Settings.** Secret `TELEGRAM_BOT_TOKEN`, entered by the owner. Variable `TELEGRAM_POSTS=off` stops everything. A manual run is a preview unless `dry` is cleared; a preview works from any branch, takes a `date`, and never sees the token.

**X.** Posts for @GalaxioraMedia are queued in Buffer, not here: the X API is paid.

**Decisions made on the site.** Before every article the script asks `GET /api/v1/news-desk/public` (docs/news-desk.md): taken down or barred stories are skipped, corrected texts come from the site. No answer, no article post.
