# Horoscope v4 (Western daily pages)

**Why.** v3 sampled the sky once a day at noon and assembled phrases from small banks. Over 60 days one sign saw 24 different introductions, and 1–5 health scores had no explanation.

**Sky.** `apps/web/lib/sky/day-sky.ts` computes tropical longitudes with the vendored, unmodified Astronomy Engine 2.1.19 (MIT). It returns the Moon's ingress and exact lunar aspects with Kyiv clock times, and how long each planet stays in its sign. The test compares it with the project's Swiss Ephemeris; the limit is one arcminute.

**Text.** A scene belongs to one house of the Moon and one day of its stay there: 12 × 3. The Moon returns to a house after about 27 days, so a scene cannot repeat earlier than 21 days for the same sign (tested over 120 days). Each hour entry names a real aspect, says what it brings and where, based on the house of the second planet. A longer background covers Venus, Mercury and Mars. No AI is called and nothing is random.

**Boundaries.** No health, money or relationship guarantees and no numeric health score. Western lunar aspects are not applied to the Vedic pages: Parashari aspects are a different system, so those pages stay on v3 until they get their own texts.

**Privacy.** The birth date in the hub goes once to the existing passport endpoint and is not stored. Only the resulting signs stay in the browser. Share buttons are plain links without third-party scripts.

**Next.** Vedic daily texts, the 2027 forecast, a human comment of the day.
