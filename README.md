# Wedaj (ወዳጅ): safe, verified companionship in Addis Ababa

A phone-first website where verified people book each other, by the hour, for platonic company:
a coffee or gym buddy, an event plus-one, or a city guide. Every meeting happens in a public Safe Venue.
Business plan and product spec: see the project's plan document.

This is an **MVP / demo**. Payments, SMS and ID checks are simulated (see "Going live").

## Run it

```bash
npm install
cp .env.example .env      # then set SESSION_SECRET
npx prisma migrate dev    # creates prisma/dev.db and seeds demo data
npm run dev               # http://localhost:3000
```

Demo logins (password `wedaj-demo-2026`): customers `sara@wedaj.demo`, `michael@wedaj.demo`;
companions `0911000001` (Hanna), `0911000002` (Dawit); admin `admin@wedaj.demo`.
Venue check-in codes are in `prisma/seed.ts` (for example `BUNA21`). All people and venues are fictional.

## Tests

```bash
npm test            # unit tests: pricing, escrow, booking rules, chat contact filter
npm run build       # then:
npm run test:e2e    # Playwright, phone-sized, full booking flow (needs Chromium)
```

## What is in the MVP

| Plan feature | Where |
| --- | --- |
| Sign-up with a one-time code, two languages (EN/አማ) | `src/app/signup`, `src/i18n` |
| ID + selfie verification, reviewed by the safety team, images deleted after review | `/verify`, `/admin`, `src/lib/adapters/id-check.ts` |
| Companion profiles, search and filters | `/companions`, `/become-companion` |
| Booking requests with rules (Safe Venue only, ends by 9 pm, minimum hours, women-only, no double booking) | `src/lib/booking-rules.ts` |
| Escrow payments (held, released, frozen, refunded) | `src/lib/escrow.ts`, `src/lib/adapters/payments.ts` |
| In-app chat that blocks phone numbers, handles and links | `src/lib/contact-filter.ts` |
| Venue check-in by code or QR, halfway safety check-in, SOS with location, leave anytime | `/bookings/[id]`, `/checkin/[code]` |
| Ratings and reports (a report freezes the payment) | `/bookings/[id]` |
| Safety team dashboard with audit log | `/admin` |

## Going live

- **Payments:** set `CHAPA_SECRET_KEY` (start with a Chapa *test* key) to use Chapa checkout instead of the mock.
- **SMS:** implement a provider in `src/lib/adapters/sms.ts`.
- **ID checks:** replace manual review with Fayda (VeriFayda / eSignet) or a verification provider in `src/lib/adapters/id-check.ts`.
- **Database:** change `provider` in `prisma/schema.prisma` to `postgresql` and set `DATABASE_URL`.
  Host data in Ethiopia if your lawyer confirms the data-localisation rule applies (Proclamation 1321/2024).
- **Before real users:** lawyer review (Criminal Code Art. 634, data protection, licensing), Amharic text reviewed by a native speaker,
  a trained 24/7 safety team, police and support-organisation contacts, and a real SESSION_SECRET.

## Deploying the demo

**Status of the public demo (wedaj-mvp-demo.netlify.app):** it is a read-only showcase. Browsing, login, language switch and the trust
pages work, but bookings cannot be saved, because the free Netlify plan has no shared database and Netlify runs the app on several
servers that each hold a private copy of a temporary SQLite file. The version that is published is commit `0846aaa`
(SQLite copied to `/tmp`, build command `npm run demo:db && npm run build`; variables `DATABASE_URL=file:/tmp/wedaj.db`, `DEMO_MODE=true`, `SESSION_SECRET`).
Its `demo:db` script was replaced later, so to redeploy that exact version check it out first.

**To make the full flow work on a live site you need a shared Postgres database.** The code for that is in this repository and is
verified locally (`npm run verify:postgres`):

- Locally and in tests the app uses SQLite. With a Postgres build it connects to `NETLIFY_DB_URL` (Netlify Database) or to any
  Postgres URL in `DATABASE_URL`.
- `npm run build:netlify` generates a Postgres version of the Prisma schema (`scripts/make-postgres-schema.mjs`) and builds with it.
- `netlify/database/migrations/` holds the Postgres structure and the fictional demo data as SQL. Netlify Database applies new files
  on each deploy; for any other Postgres, run the same files in order. Never edit a migration that has been applied; add a new file.
- **Netlify Database needs a Credit-based Netlify plan.** On the older free plan (`nf_team_dev`) the deploy fails with a system error.
  Alternatives: upgrade the plan, or use another Postgres host (for example Supabase) by setting `DATABASE_URL` and running the migrations there.
- Set `SESSION_SECRET` (32+ random characters) and `DEMO_MODE=true` in the site's environment variables.
- If you change `prisma/schema.prisma`, add a new Postgres migration, for example:
  `node scripts/make-postgres-schema.mjs && npx prisma migrate diff --from-schema-datamodel <old schema> --to-schema-datamodel prisma/schema.postgres.prisma --script`.
- Uploaded ID photos are stored in temporary server storage on serverless hosts, so the ID-review screen only works reliably locally.
