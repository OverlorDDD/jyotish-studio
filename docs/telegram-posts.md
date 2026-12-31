# Telegram posts

The owner approved the plan on 30 December 2026. `Telegram: daily posts` publishes to @galaxiora_ua and @galaxiora_en as @GalaxioraPublisherBot.

- **Morning, 05:41 UTC:** the Panchanga of the day, Kyiv and London, from our public `/api/v1/panchanga/day`.
- **Evening, 16:17 UTC:** one article with status `live` from `news-data`: an event of the next three days first, otherwise the newest on a topic not shown in the last three posts. Articles about past dates and columns without a reason to appear now are skipped (`timely`, rules in `tools/news-writer/TOPICS.md`), nothing repeats. An evening without a suitable article has no post.

GitHub may start a schedule late. The record is `telegram.json` in the `social-data` branch; each slot of each channel is marked, so a second run adds nothing.

**Settings.** Secret `TELEGRAM_BOT_TOKEN`, entered by the owner. Variable `TELEGRAM_POSTS=off` stops everything. A manual run is a dry run unless `dry` is cleared.

**X.** Posts for @GalaxioraMedia are queued in Buffer, not here: the X API is paid.
