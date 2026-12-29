# Galaxiora — agent operating guide

## Start every Galaxiora task here

In every new or resumed chat, including analysis and documentation tasks, read the current [project rules](docs/operations/project-rules.md) and [root-cause journal](docs/operations/incident-journal.md) from refreshed `main` before planning or writing code. Read the relevant entries again before handing over a runnable command. When an owner-run command fails, reproduce and investigate, update the journal on GitHub, add a regression for the underlying class of failure, and report what was verified.

Use [PROJECT_MAP.yaml](PROJECT_MAP.yaml) to find the owning module. The November 4 handoff and its EC2 release procedures are historical. Production is Oracle. Use the [versioned Oracle web release](deploy/oracle/README.md). The Windows owner's Downloads directory is `D:\Downloads` (changed from `E:` on 25 December 2026). Galaxiora computes **16 Shodashavarga charts including D60**. See the project rules for the complete set and the distinct interpretation contract.

## Mission and boundaries
- One bilingual (UK/EN) web platform: Jyotish, Tarot, shared accounts/admin; Experts is pre-checkout only; Yoga and Academy are implemented bilingual public content modules; News and Community have public routes.
- Target: **modular monolith with pragmatic DDD boundaries and ports/adapters**. See `docs/adr/0001-modular-monolith.md` and `docs/architecture-target.md`.
- Preserve working features, calculations, DB records, bilingual labels, public URLs and test fixtures. Do not rewrite the application or add microservices speculatively.
- `packages/jyotish-core`: deterministic domain calculations, no framework, DB or AI dependencies. Never use LLM output as an astronomical fact.
- Tarot: 78 RWS cards, upright/reversed, 1/3/10 card spreads, per-user private history; current UTC quota 3/day regular, 100/day ADMIN. AI requires explicit user consent and server opt-in. Do not imply symbolic readings are verified future events.
- Separate staff role (MEMBER/EXPERT/SUPPORT/ADMIN) from subscription entitlement (FREE/PREMIUM). Enforce authorization and ownership server-side, not in UI only.
- Never activate real payment, change role limits, or expose confidential user data without an explicit scoped task and tests.

## Fast and token-efficient workflow
1. Read `PROJECT_MAP.yaml` and the user request; inspect `git status --short`, branch, and only relevant files.
2. Form a narrow change plan; search within the owning module before searching across the repository. Do not recursively dump the entire codebase.
3. Implement the smallest coherent change; extract domain/application/infrastructure boundaries only where the feature is being changed.
4. Run focused relevant tests first. For changes affecting multiple modules, contracts or Prisma, additionally run `npm run test:all`, `npm run test:swagger`, `npm run build` when dependencies are available.
5. Any Prisma schema change requires an additive migration, migration review and explicit note of DB test requirements. Never reset user data; never use `docker compose down -v`.
6. Update `PROJECT_MAP.yaml` only when paths, contracts, status or milestones actually change; update architecture docs for significant design changes.
7. Provide a brief report: changes, tests actually run, unresolved risks and commit/PR. Distinguish verified from unverified.

## Relevant ownership
- Frontend: `apps/web/app`, `apps/web/lib`; App Router with UK/EN routes.
- HTTP application/API: `apps/api/src`; Prisma schema/migrations: `apps/api/prisma`.
- Astronomical deterministic logic: `packages/jyotish-core/src`.
- Test entry points: root `package.json`, `tools/*.test.mjs`; CI: `.github/workflows/ci.yml`.
- Existing product instructions: `docs/tarot-v2.md`, `docs/jyotish-engine-2.md`, `docs/galaxiora-windows-runbook.md`.

## Security, cost and release safeguards
- Never commit `.env`, API keys, session secrets, personal birth data, question text, DB dumps or paid-provider prompts.
- Browser calls same-origin `/api`; keys and authorization checks remain server-side. Validate every request and verify resource ownership.
- External AI must use opt-in, confirmed usage where available, bounded cost and safe fallback. Do not claim costs are known when provider data is missing.
- No checkout/paid order without authenticated and verified payment-provider webhook, idempotency and order state rules.
- Preserve Swiss Ephemeris and classic Tarot art license notices; commercially clear assets/license before release.
- Keep documentation factual: CI green is not proof of production security or manual browser acceptance.

## Local commands (Windows PowerShell, repository root)
`npm install`; `docker compose up -d db`; `npm run db:generate`; `npm run db:migrate`; `npm run dev:full`.
Targeted: `npm run test:tarot:v2`, `npm run test:tarot:session`, `npm run test:engine2`, `npm run test:access`.
Full: `npm run test:all`, `npm run test:swagger`, `npm run build`.
Local PostgreSQL defaults to port 5433; Next 3000, Nest 4000. Check actual `.env` (never print secrets).

## A5 content module conventions
- Yoga practices: `apps/web/lib/yoga-content.ts`, stable slugs, original UK/EN step instructions and explicit gentle safety boundaries. Never add forced breathing, long holds, medical claims or external user-health data.
- Academy: `apps/web/lib/academy-content.ts`, original 3-section lessons, key takeaways and exactly one self-check per lesson. Clearly distinguish astronomy/calculations, historical traditions and symbolic interpretation.
- UI uses `YogaHub` / `YogaSession` and `AcademyHub` / `AcademyQuiz`; no DB, LLM, third-party visual assets or user tracking. Content completion lives in local component state only.
- A new published practice/lesson requires both locale static routes, SEO sitemap inclusion and focused content/Chromium browser tests. Keep News and Community noindex until launched.

## Yoga v2 paced breathing acceptance
- Box breathing follows actual 4-second inhale, hold-after-inhale, exhale, hold-after-exhale; no 90-second breath phases. Use `breathing-patterns.ts` pure engine, not timer durations embedded in editorial steps.
- Gentle no-hold patterns remain available; allow pause/resume and early stop without awarding completion. Avoid claiming therapy or forcing belly expansion.
- Non-breath Yoga practices are manual read-and-try instructions; the completion state only says content was reviewed. Mindfulness/evening prompts have no timers.
- Jyotish heavy full-report code is lazy-loaded and account history loads only when the popover opens. Track perceived route feedback and actual production navigation timing separately; dev cold-compilation is not the same as production performance.

## A6 editorial ownership and security
- PostgreSQL EditorialEntry holds bilingual drafts and publication status; append-only EditorialVersion records each transition. New migration is additive and must never reset existing records.
- Pure editorial-policy.ts validates structured bilingual text and state transitions. EditorialUseCases delegates to PrismaEditorialStore where every edit/transition is atomic CAS by revision and status. Keep HTTP controllers thin.
- ADMIN/SUPPORT create, edit and submit drafts. Only ADMIN approves/publishes/archives/reopens. Every write requires fresh DB role, valid signed session and same-origin request.
- Public /api/v1/content endpoints only expose status=PUBLISHED; editor list and version history remain staff-only. Never expose draft text in sitemap, SSR metadata or client components.
- Protect A5 original slugs. The CMS includes all six GalaxiPedia categories, Yoga textual breathing/mobility/meditation (no breath timer changes) and optional quizzes; old A5 modules remain code-owned.
- React renders user text normally without dangerous HTML injection, and the CMS does not allow arbitrary embedded scripts, raw HTML or remote embeds. Covers use validated, size-bounded, re-encoded WebP files outside release directories with staff-only draft access. ADMIN may explicitly publish a draft directly and atomically edit a live publication; SUPPORT retains review workflow.
- Required tests: npm run test:editorial:a6; isolated npm run test:integration; production build, Swagger and Chromium E2E. Never run destructive tests on user DB.

## A6.1 editor corrections
- Exactly 3 nonempty quiz choice lines per language; blank spacer lines and CRLF are ignored. Do not truncate four responses into three.
- Bounded long-form: body 120,000 characters per language and a 2 MB Nest JSON parser request limit. Short quiz answers and explanations are valid.
- Yoga CMS safety field is optional and hidden from editor; leave cautions in article text. Preserve legacy safety entries; built-in box breathing warnings stay.

## Jyotish reader v3 and glossary
- Existing ten-chapter reader remains a historical source; new detailed consultations use `apps/api/src/interpretation-v3.ts`, eight visible chapters and versioned ranked `AstrologicalFinding` evidence. Never change Swiss/Lahiri/sixteen-chart astronomy to improve prose. Existing saved reports remain readable.
- **The natal module has sixteen charts (Shodashavarga D1–D60), not three.** Any report, reading, page or description must use or name all sixteen; a function that really needs only D9 or D10 says why. Read charts through `apps/api/src/sixteen-charts.ts`; the separate `d1`, `d9`, `d10` fields of `CalculatedChart` are a historical shape. `tools/sixteen-charts.test.mjs` fails when a text lists only three. Older documents that say "D1/D9/D10" describe their own date.
- The client layer speaks about life without astrological terms; houses, planets and charts go to the block "How this shows in your chart".
- The paid birth book: docs/natal-book.md.
- Research and quality contract in docs/interpretation-standard-v3.md. Never transplant Western Placidus/outer planet aspects into Parashari charts.
- Shared term dictionary: apps/web/lib/glossary.ts. Safe, accessible GlossaryText component enriches generated reports, public CMS, original Academy/Yoga and Tarot; new content views must reuse it.
- Test: npm run test:glossary; npm run test:report; npm run test:all; build; browser and real PostgreSQL.

## Galaxiora site writing voice (user-approved)
- Write as a knowledgeable, engaged practitioner of Jyotish, Tarot, Yoga and Indian spiritual traditions. Confident, warm, specific, eloquent natural Ukrainian; professional English translation. Treat sacred concepts sincerely rather than with cynical distancing.
- Explain interrelated chart factors and lived significance rather than recycling technical labels or weekly-action worksheets. Show evidence for concrete placements; avoid false biographies, guaranteed outcomes or unsupported medical/financial/fertility claims.
- Do not imply symbolic divination is experimentally proven. Attribute methods to their spiritual traditions without repeating disclaimers in every paragraph. Follow `docs/galaxiora-editorial-voice.md` for all new reader and CMS texts.
- Voluntary support via a personal PrivatBank Konvert may be considered separately from paid services. Never unlock features, mark orders paid, or promise tax exemption for transfers labeled 'donations'; a real link and bank/tax terms are prerequisites.
