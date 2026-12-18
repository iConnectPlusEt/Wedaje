# Wedaj (ወዳጅ): good company in Addis Ababa

A phone-first marketplace where people find a verified local and book them, by the hour, for **platonic** company:
coffee, a city tour, a museum, an event plus-one, language practice, help on your first days in Addis and more.
It works like RentAFriend, but safer: browsing is free, people message before they book, every companion's ID is checked,
and meetings happen only in public places.

Live: https://wedaj.vercel.app (English and Amharic). It installs like an app: open it in Chrome on Android and tap **Install**, or on iPhone use Safari → Share → Add to Home Screen. Netlify is retained as a rollback site during the Vercel migration.

## What it does

- **Find people:** full profiles with photos, a headline, age, work, interests, favourite spots, "a perfect meet-up with me"
  and usual free times. Search by words, 21 activities in 5 groups, area, language, age, price and "free today".
- **Message first:** chat with a companion before booking. Phone numbers, social handles and links are blocked; risky words
  are flagged to the safety team.
- **Book:** pick an activity, a time from the companion's open times, how long, and the public place you agreed on
  (homes, offices and hotel rooms are refused). The companion accepts, declines or suggests another time.
- **Meet safely:** share-my-meeting link, location check-in, halfway "I'm OK" check, SOS, and private after-meeting questions.
- **Earn:** anyone 18+ can sign up as a companion (`/earn` has an earnings calculator). Companions keep 90%;
  they send Wedaj 10% of each completed meeting by Telebirr while people pay each other in person.
- **Safety team (`/admin`):** ID and photo checks, reported photos, flagged messages, SOS and reports, fees owed,
  and password help.

## Run it locally

```bash
npm install
cp .env.example .env      # then set SESSION_SECRET
npx prisma migrate dev    # creates prisma/dev.db with fictional demo people
npm run dev               # http://localhost:3000
```

Demo logins (password `wedaj-demo-2026`): customers `sara@wedaj.demo`, `michael@wedaj.demo`;
companions `0911000001` (Hanna), `0911000002` (Dawit); admin `admin@wedaj.demo`. All demo people are fictional.

## Tests

```bash
npm test                  # unit tests (fees, search, booking rules, contact filter, Amharic coverage, ...)
npm run build             # then:
npm run test:e2e          # Playwright browser tests at phone size, including a crawl of every page
npm run verify:postgres   # the Postgres migrations and a full booking, against a local Postgres
```

## Settings (names only; values live in the Vercel project and in git-ignored `.env` files)

| Setting | What it does |
| --- | --- |
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Postgres (Neon) connection |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase browser/SSR clients (public API access only; Prisma still needs `DATABASE_URL` and `DIRECT_URL`) |
| `SESSION_SECRET` | Signs login sessions and encrypts stored settings (32+ random characters). Keep the same value when moving hosts |
| `SITE_URL` | The public address, for links in alerts and the Telegram webhook (Netlify's `URL` and Vercel's production host are used if unset) |
| `RESEND_API_KEY`, `EMAIL_FROM` | Enables 30-minute, one-use password reset emails. Verify the sender domain in Resend before setting these in Vercel. Password recovery currently supports accounts with email; phone-only recovery needs an SMS provider. |
| `OBJECT_STORAGE_*` (or existing `NEON_STORAGE_*`) | Private photo and ID storage through S3-compatible storage |
| `NEON_REALTIME_URL`, `NEON_REALTIME_SECRET` | Live booking chat (optional; without it, chat refreshes every few seconds) |
| `ADMIN_ACCOUNTS` | Comma-separated emails or phones that also get the safety-team pages |
| `ADMIN_SETUP_CODE` | One-time code for the first admin claim page |
| `WEDAJ_TELEBIRR`, `WEDAJ_FEE_RATE` | Where companions send the Wedaj fee, and the rate (default 0.10) |
| `SIGNUP_VERIFICATION` | `none` skips the SMS code at sign-up (pilot) |
| `PHOTO_ACCESS` | Who sees companion photos: `public` (default), `members` or `verified` |
| (none needed) Telegram alerts | An admin pastes the @BotFather token at `/admin/telegram`; it is stored encrypted and the webhook is set automatically |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Optional: phone-notification keys. Without them the app makes its own key pair once and stores it encrypted |
| `DEMO_MODE`, `PAYMENTS_MODE`, `SAFETY_TELEGRAM` | Demo banner, payments (`off` while people pay in person), safety-team Telegram link |

Never commit `.env*` files; `.gitignore` already excludes them.

## Deploying (Vercel + PostgreSQL)

Vercel builds with `npm run build:hosted` (set in `vercel.json`, functions in `cle1`, next to the Neon database in
us-east-2). The 5-minute job (missed check-ins, unsent safety alerts, 1-hour reminders) runs from GitHub Actions
(`.github/workflows/tick.yml`) against `https://wedaj.vercel.app`: the workflow signs in with a short-lived GitHub token,
so no secret is stored in GitHub. Set the repository variable `WEDAJ_URL` if the site moves to another address.
Netlify remains available for rollback while DNS and Android release settings are updated.

`npm run build:hosted` generates the Postgres version of the Prisma schema, applies each SQL file in `db/migrations/`
once (tracked in `_wedaj_migrations`), then builds the app. Never edit an applied migration; add a new file, plus its
SQLite twin in `prisma/migrations/` for local development.

### Using Supabase Postgres

The application uses Prisma directly; the Supabase publishable and secret API keys are not database connection strings
and are not needed by this server-side Prisma setup. In Supabase, create a database password and copy the connection
strings from **Connect**. Configure these environment variables in Vercel (and locally only in ignored `.env.local`):

- `DATABASE_URL`: Supabase Transaction Pooler URL (port `6543`) for the serverless app. Add `pgbouncer=true` and
  `connection_limit=1` to its query parameters, plus `sslmode=require&uselibpqcompat=true` for the Node Postgres driver.
- `DIRECT_URL`: Supabase direct connection or Session Pooler URL (port `5432`) for build-time SQL migrations. This
  repository's migration script checks `DIRECT_URL` first. Use the Session Pooler if the build environment cannot reach
  the direct endpoint over IPv6.
- Keep the database password inside the connection URL private; never use a Supabase `sb_secret_...` key as a database
  password or put it in browser code.

`npm run build:hosted` applies the existing Postgres SQL migrations to the configured database. It does not copy the
current production users, bookings, or stored photos; those need a separate export/import from the old provider before
switching production traffic. Chat falls back to periodic refresh when Neon Realtime is not configured. Photo and ID
files use private S3-compatible storage; configure `OBJECT_STORAGE_ENDPOINT`, `OBJECT_STORAGE_REGION`,
`OBJECT_STORAGE_BUCKET`, `OBJECT_STORAGE_ACCESS_KEY_ID`, and `OBJECT_STORAGE_SECRET_ACCESS_KEY` with credentials created
for the Supabase Storage S3 interface, then copy the existing private objects before removing Neon storage. The
Supabase project API keys are not S3 credentials. See the [Supabase Prisma guide](https://supabase.com/docs/guides/database/prisma) and
[connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres) for current connection options.

## Code map

- `src/app`: pages and server actions (`/companions`, `/messages`, `/bookings/[id]`, `/profile`, `/earn`, `/admin`, ...)
- `src/lib`: rules and data (`booking-rules`, `bookings`, `messages`, `fees`, `search`, `places`, `photos`, `admin-access`)
- `src/components`: UI (cards, booking steps, chat, photo upload that shrinks phone photos)
- `src/i18n`: English and Amharic text
- `tests`: unit (`tests/unit`), browser (`tests/e2e`), live-site and Neon checks
