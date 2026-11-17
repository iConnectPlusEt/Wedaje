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

## Deploying

The app runs on **any PostgreSQL database** when hosted (Neon, Supabase, Netlify Database, your own server). Locally and in tests it uses SQLite.

1. Create a PostgreSQL database and copy its connection string. For Neon, use the **pooled** string, and optionally also the direct one.
2. On your host (for example Netlify), set the environment variables: `DATABASE_URL` (pooled), optionally `DATABASE_URL_DIRECT`,
   `SESSION_SECRET` (32+ random characters) and `DEMO_MODE=true` while it is a demo.
3. Build with `npm run build:netlify`. It generates a Postgres version of the Prisma schema (`scripts/make-postgres-schema.mjs`),
   applies the SQL files in `db/migrations/` once each (`scripts/apply-migrations.mjs`), then builds the app.
   `db/migrations/` holds the Postgres structure plus the fictional demo data. Never edit a migration that has been applied; add a new file.
4. `npm run verify:postgres` checks the whole Postgres path locally (migrations, then a full booking) without deploying.
5. If you change `prisma/schema.prisma`, add a new Postgres migration, for example:
   `node scripts/make-postgres-schema.mjs && npx prisma migrate diff --from-schema-datamodel <old schema> --to-schema-datamodel prisma/schema.postgres.prisma --script`.

Notes:
- To start without the fictional demo accounts, delete `db/migrations/*_demo_data.sql` before the first deploy.
- Uploaded ID photos go to temporary server storage on serverless hosts, so the ID-review screen only works reliably locally.
  Before real users, store them in a private bucket.
- Netlify Database needs a Credit-based Netlify plan; on the older free plan use an external Postgres such as Neon instead.

## Neon (Postgres, Object Storage, Realtime, Functions, AI Gateway)

The project is set up on Neon: `neon.ts` declares the services, `neon deploy` provisions them and `neon env pull` writes their
variables. Keep those variables in `.env.neon` (git-ignored) so they never replace the local SQLite settings in `.env`.

| Service | What the app uses it for | Code |
| --- | --- | --- |
| Postgres | The database. Prisma connects through Neon's serverless driver (HTTPS/WebSocket), pooled string for the app, unpooled string for migrations | `src/lib/db.ts`, `scripts/apply-migrations.mjs`, `db/migrations/` |
| Object Storage | ID photos and selfies in the private `assets` bucket, deleted after review | `src/lib/adapters/id-check.ts` |
| Realtime | Booking chat: messages arrive instantly; falls back to polling if unavailable | `src/lib/realtime.ts`, `src/app/api/bookings/[id]/live`, `src/components/Chat.tsx` |
| Functions | Scheduled every minute: raises the missed safety check-in alert | `functions/sweep.ts`, trigger in `neon.ts` |
| AI Gateway | Flags risky chat messages for the safety team (never blocks) | `src/lib/ai-moderation.ts` |

Commands:

```bash
neon deploy                      # apply neon.ts, pull the variables (then move them from .env into .env.neon)
npm run verify:neon              # proves all five services against the real project and cleans up after itself
npm run test:neon                # browser tests of the running app against the real project
neon realtime enable --allowed-origin https://your-site.example   # let your site open Realtime WebSockets
```

The AI Gateway needs prepaid credits on the Neon account (Billing page) before any model can answer; until then moderation is skipped
and chat works as usual. Hosting variables to set on your host: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_REALTIME_URL`,
`NEON_REALTIME_SECRET`, `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `NEON_AI_GATEWAY_BASE_URL`,
`NEON_AI_GATEWAY_TOKEN`, `SESSION_SECRET`. Netlify reserves the `AWS_` prefix, so there use `NEON_STORAGE_ENDPOINT`,
`NEON_STORAGE_ACCESS_KEY_ID` and `NEON_STORAGE_SECRET_ACCESS_KEY` instead (they take precedence; the region is read from the endpoint).

### The public demo

`https://wedaj-mvp-demo.netlify.app` runs this code on Netlify with the Neon project above (Netlify variables: `DATABASE_URL`,
`DATABASE_URL_UNPOOLED`, `NEON_REALTIME_URL`, `NEON_REALTIME_SECRET`, `NEON_STORAGE_*`, `SESSION_SECRET`, `DEMO_MODE`; the AI gateway
variables are left out until the Neon account has AI credits). After each deploy, run the post-deploy smoke test, which books, pays,
chats and uploads an ID photo on the public site and then removes its test data:

```bash
npx prisma generate --schema prisma/schema.postgres.prisma
LIVE_URL=https://wedaj-mvp-demo.netlify.app npx playwright test -c playwright.live.config.ts
npx prisma generate   # back to the SQLite client
```

The database holds fictional demo accounts (see `db/migrations/*_demo_data.sql`), including an admin with a published password.
Remove them before real users arrive.

## Live pilot mode (what the public site runs)

Set on the host: `DEMO_MODE=false`, `SIGNUP_VERIFICATION=none` (no SMS provider yet; every account still needs an ID review by the safety team),
and `ADMIN_SETUP_CODE` (a secret of 12+ characters). With no `CHAPA_SECRET_KEY`, `PAYMENTS_MODE` defaults to `off`: Wedaj holds no money,
accepting a booking confirms it, and the wording everywhere says "pay your companion directly" (`src/i18n/pilot.ts`).

1. Sign up on the site, then open `/admin/claim` and enter the setup code: you become the first admin. The page closes itself once an admin exists.
2. In `/admin`, add Safe Venues (only list one after the owner agreed and the staff were briefed) and approve ID reviews.
3. Realtime needs the site address allowed: `neon realtime enable --allowed-origin https://your-site --allowed-origin ...` (list every origin).
4. `LIVE_URL=https://your-site npx playwright test -c playwright.live.config.ts` creates its own temporary people and deletes them afterwards.
