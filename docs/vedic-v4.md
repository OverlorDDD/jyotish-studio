# Vedic horoscope v4

**Why.** The old pages combined independent phrases with 1–5 scores and contradicted themselves (see `horoscope-audit-20261225.md`).

**Sky.** `vedic-sky.ts` converts our tropical positions to the Lahiri zodiac and finds the clock times when the Moon changes rashi and nakshatra. The test compares it with the project's Swiss Ephemeris; the limit is one arcminute. Rahu is the mean node, as in the birth chart.

**Reading.** Counted from Janma Rashi. 36 scenes follow the house of the Moon and the day of its stay. A day is favourable in houses 1, 3, 6, 7, 10, 11 unless Vedha blocks it; Vedha is named in the text. Chandrashtama has exact start and end. Tara Bala is given for the three nakshatras of the sign. Gochara covers Saturn (with Sade Sati), Jupiter, Rahu, Mars, Sun, Venus and Mercury. Suggested days need a favourable Moon, a fitting nakshatra class and no Rikta tithi or New Moon.

**Voice.** Written from inside the tradition, in its own terms, without disclaimers in every line. It speaks of tendencies and practical steps. No scores, no promises of money, health or events.

**Not changed.** The year page still uses the API texts. A sign page knows only the Rashi; lagna, houses and dasha need the birth chart.
