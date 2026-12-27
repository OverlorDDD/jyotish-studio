# One date first

**Why.** The calculator is the front door of the site, but it opened with five fields. The Star Passport needed only a date and lived on a separate page. Now they are one path.

**Flow.** `/uk|en/astrology/jyotish` asks for the birth date and shows three signs: Western Sun, Vedic Sun and Vedic Moon. The date stays in the form, so the full chart only needs time and city. «Одразу повна карта» opens the whole form at once. Saved charts, `?new` and pre-filled forms skip the first step. The H1, canonical URL and structured data did not change.

**Sharing.** `/uk|en/passport/<west>-<vedic>-<moon|any>` shows the signs and invites a friend to check their own. `/story` below it is a 1080×1920 picture; phones open the system share sheet, computers download the file. These pages are always `noindex` and are not in the sitemap: they are links between people, not search landings.

**Root.** `/` stays a 200 English page. A browser whose first language is Ukrainian gets a 307 to the Ukrainian calculator. Crawlers send no such preference.

**Privacy.** The date goes once in a POST body to the existing passport endpoint. It is never put in a URL, browser storage or a shared link. A link holds three signs, and impossible pairs return 404.

**Measuring (first-screen release).** After consent, Google Analytics gets three names without any values: `natal_date_submitted`, `natal_signs_shown`, `natal_full_form_used`. The statistics question steps aside for 20 seconds when an answer appears.

**Checks.** `tools/start-passport.test.mjs`, `e2e/start-passport.spec.mjs`, Oracle profile `start-passport`.
