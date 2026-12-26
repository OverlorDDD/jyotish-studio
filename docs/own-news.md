# Own news

**Why.** The feed republished other sites' headlines in machine translation. It gave readers little and matched the pattern Google describes as scaled content.

**Page (26 December 2026).** The owner found the first version poor and unclear: one abstract diagram and «Шукра у восьмому» instead of news. The page is now a magazine: one big story with a picture, five beside it, twelve doors to the horoscope, what is about to change in the sky, fresh stories, the day's card and notes, topic shelves. A fresh report from the article writer leads; otherwise the nearest weighty event does.

**Words.** `event-plain.ts` writes headlines and one sentence for a reader without any knowledge of astrology, and takes house numbers and Sanskrit planet names out of the lines by Moon sign. The article itself still explains the tradition.

**Pictures.** `tools/news-art/covers.py` renders 38 covers: planets from real surface maps, Moon phases, landscapes, twelve constellations. `news-cover.ts` picks by subject; Tarot stories show their own cards. Planet maps are Solar System Scope, CC BY 4.0, so `CoverCredit` stays on every page with covers; the Moon map is NASA's.

**Daily notes.** `today-notes.ts` builds them from the calculated sky and our own library: no AI, no cost, no separate URLs.

**Closed.** Stories of other publishers redirect (308) to their topic page. `/news/for-you` redirects to `/news`. RSS carries only our stories. The forum hub is `noindex` until it has discussions. The API endpoints and the scanner still run and are not shown.

**Horoscopes.** The text of today's page follows the Moon at the moment of the visit. A stay in a sign is divided into three equal parts, so the text changes at a real moment and never says that Chandrashtama continues after its end.

**Next.** The plan for automatic articles is a separate document given to the owner. It needs his decision and an API key.
