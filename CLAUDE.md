# Baywise

Multi-tenant web app for US auto repair shops.

**Stack:** Next.js (App Router), TypeScript (strict), Tailwind, Supabase (Postgres, Auth, RLS), Vercel.

## Working agreement

- Work one phase at a time. Do not start a phase before the previous one is approved.
- After each screen: screenshot at phone (390x844) and laptop (1440x900), critique it, fix what looks generic, screenshot again.
- Keep replies short.

## Supabase access

- The access token is `SUPABASE_ACCESS_TOKEN` in `.env.local` (git-ignored). Load it from there; never print it, commit it or pass it as a command-line argument.
- Apply database changes yourself with migrations in `supabase/migrations`. Do not ask the user to run SQL or click through the dashboard.
- The token reaches every project on the account. Touch only the Baywise project: `Baywise US` (`feptwhrmfehaittucdrb`, US East).

## Hard rules

### Tenancy and security
- Every table has `shop_id` and RLS from the migration that creates it. On `shops`, `shop_id` is a generated copy of `id`.
- Child rows reference parents with composite keys `(shop_id, id)`, so a row can never point into another shop.
- Every new table gets tests proving Shop A cannot select, insert, update or delete Shop B's rows.
- Role checks are enforced in the database, not only hidden in the UI.
- No secret keys in browser code. The service role key is server-only and never prefixed `NEXT_PUBLIC_`.

### Money
- Integer cents everywhere. No floats. Format only at display.
- Cost and price are copied onto each line item when it is added. Later catalog changes never alter old lines.
- A sent invoice is never overwritten (enforced by the database). Changes become a supplement or a new revision.
- No card payments. Payments are recorded by hand.

### Customer links
- Long random token (32 bytes), stored hashed, expiring and revocable.
- Shows only that one job. Never cost, margin, internal notes or other records.
- Served by server code that returns an explicit list of fields.

## Design

- **UI rules:** before building or changing any screen, read the "UI rules" section of `DESIGN.md`. Run `node scripts/check-layout.mjs` (needs a running server and `SHOT_EMAIL`/`SHOT_PASSWORD`) before calling a screen done. It reports wrapped labels and buttons, bad dropdowns and sideways overflow at laptop and phone widths.

- The look is "Daylight bay", recorded in `DESIGN.md`: warm ground #F1EDE6, near-white cards #FBFAF7 on soft shadows, ink #1C1B19, field borders #D7D0C2, yellow #F2B705 for main actions only, red #C8372D stuck or late, green #2F7D4F ready, orange #D9731F waiting. No blue, purple, decorative gradients (only the soft glows in the page ground) or pure white; every status has a word. A floating top bar with the sections in an oval on laptop, real car photos (`CarPhoto`, `/api/car-image`) with photographer and license credit (`PhotoCredit`, `/credits`), Big Shoulders titles, Geist interface type, pill buttons, 24px cards. Skills for review: `.claude/skills/impeccable`, `apple-hig`, `apple-design-fluid`, `web-design-guidelines`.
- Calm, premium, built for a busy shop. Original; not a Shopmonkey copy.
- No purple gradients, glass effects, emoji, or generic three-card hero.
- The landing page shows the real product. No invented testimonials, logos or statistics.
- Clear tables, good spacing, and loading, empty and error states on every data screen.
- Must work well on phone and laptop. Readable contrast and large touch targets for shop-floor use.

## Phased plan

### Phase 1: Design and screens (sample data, no backend) -- stop for review
1. Scaffold the project. Design tokens (color, type, spacing) and base components: button, input, table, status badge, dialog, loading/empty/error states.
2. App shell: sidebar on laptop, bottom navigation on phone.
3. Screens: sign-in and sign-up, dashboard, job board, repair orders (list, detail), line items and approvals, invoice, customer approval page, customers (list, detail), vehicle with ownership history, appointments, inventory, reports, settings (shop, staff).
4. Landing page, built last so it can show the real screens.

Sample data is typed, uses integer cents and matches the planned schema.

### Phase 2: Accounts and tenancy
Email/password sign-up (no Google), shop creation, staff invites, roles (owner, service writer, technician), RLS, cross-shop tests.

### Phase 3: Core records
Customers, vehicles, ownership history, repair orders, job board.

### Phase 4: Money
Line items with approvals, invoices, supplements, manual payments, customer approval link. Tests for totals, tax, invoice immutability and what the link exposes.

### Phase 5: Operations
Appointments, inventory, dashboard and reports, settings.

### Phase 6: Launch readiness, polish and extras
Password reset and a profile page (name, password); server password minimum 8; parts added to a job from stock (copies cost and price, takes the units off the shelf); populated reports checked on a production build. Not done, by design: SMTP and email confirmation (needs provider credentials), the Vercel deploy (needs the owner's go-ahead and secrets), customer texts or email and a technician time clock (no provider or spec yet).

### Phase 7: Floor tools, live updates, guidance
Live updates (Supabase Realtime, `Live` in the app layout; call `realtime.setAuth` before `subscribe`, or filters fail as anon); suggestions on fields (`src/lib/suggest.ts`, `combo.tsx`); first-visit tours (`tours.tsx`, `memberships.tours_seen`); intake wizard (customer, then car and problem, `intake()`); inline line price edits (`update_line`); staff logins without email (owner sets name and temporary password; sign in with the staff ID; forced change on `/profile`); per-technician front-desk tag (`memberships.desk_access`, effective role service_writer; owner-only things stay owner-only); Today panels per person (`memberships.prefs`); technician work log with parts from stock (`work_log`, `log_part` takes units off the shelf, the desk bills or waives them).
- The service role key is `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`, used only through `src/lib/supabase/admin.ts` (server-only): to create staff logins, and in `/a/[token]/photo/...` to read an inspection photo after the link's token has been checked by `customer_inspection` (so the customer never sees a storage path).
- If `supabase db push` cannot reach the database, apply a migration through the Management API (`scripts/sb.mjs`) and record it in `supabase_migrations.schema_migrations`.
- Port 3100 on this machine belongs to another project; use 3200 for production-build checks.
- Demo data: `npm run seed:demo`, or `npm run reset:demo` to wipe it back to a fresh start (same script; re-runnable; only touches the shop named exactly "Demo Auto"; dates are relative to the day it runs, so re-run it to freshen them; uploaded car photos are removed too). It prints the demo owner login; the password changes each run unless `DEMO_PASSWORD` is set. `scripts/phase-shots.mjs <label>` writes screenshots to `screenshots/phase1/<label>/` at 390, 768 and 1440.
- Stock changes always carry a reason and are kept in `stock_moves` (`adjust_stock(part, change, reason)`). Payment methods include Other. `customer_estimate` also returns `promisedPassed` and a totals-only `invoices` list.
- One definition of late and promised-today lives in `src/lib/schedule.ts`; Today and the board both use it. Phones are stored as (555) 123-4567 via `src/lib/phone.ts`. Browser validation bubbles are replaced by `FieldErrors` in the root layout.

## Defaults (change any of these)

- Technicians see their jobs, vehicles and work to be done, but no cost, prices or reports.
- Service writers see cost and prices; only owners manage staff and shop settings.
- Sales tax is one rate per shop, with separate "taxable" settings for parts and labor.
- Dates and times are stored in UTC and shown in the shop's time zone.

## Commands

- `npm run dev`, `npm run build`, `npm run lint`, `npm run typecheck`
- `npm test` (money and customer view), `npm run test:rls` (shop isolation, real database, always rolled back)
- `DEMO_PASSWORD=... node scripts/role-check.mjs` signs in as owner, service writer and technician at 390, 768 and 1440 wide and prints PASS/FAIL (screenshots in `screenshots/verify`).
- `node scripts/check-signed-out.mjs`, `npm run shots`, `npm run shots:product`. These need a running server; app screens also need `SHOT_EMAIL` and `SHOT_PASSWORD`.
- Customers, vehicles, orders, the board, jobs and lines, approvals, invoices, payments and the customer link are real. Appointments, inventory (parts, stock) and the owner-only report are real too (`book_appointment`, `add_part`, `adjust_stock`, `shop_report`; desk roles only, reports owner only). Sample data in `src/lib/data.ts` now serves only the landing and design pages.
- Orders, ownership, jobs, lines, invoices and payments change only through database functions, never a direct write. Records are not deleted (a draft line can be removed; a payment is voided, not deleted). Sent invoices are frozen by triggers, so a shop with invoices cannot be deleted; clean up test shops with session_replication_role = replica and remove orphans.
- The customer link is served by `customer_estimate`, `customer_answer` and `customer_inspection`, and the booking page by `booking_page`, `booking_slots` and `request_booking`: the only functions granted to anon, called from server code with `src/lib/supabase/anon.ts`.
- Database changes: add a file in `supabase/migrations`, then `supabase db push --linked` with the token loaded from `.env.local`. Grant each new table explicitly; nothing is granted by default.

### Phase 2 (after the launch-readiness phases): messages, inspection, online booking
- Text and Call buttons (`src/components/text-customer.tsx`, wording in `src/lib/messages.ts`, owner edits in Settings > Messages, table `message_templates`). Baywise sends nothing: it opens the messages app (iPhone `sms:N&body=`, others `sms:N?body=`) or copies the words, and `log_message_opened` adds a line to the order's History (`order_events`) that says it cannot tell whether it was sent.
- Digital inspection: `inspection_templates`, `inspections`, `inspection_items`, private bucket `inspection-photos` at `<shop>/<order>/<file>`; the technician on the order or the desk fills it; locked once the order is closed (trigger). The customer link reads it through `customer_inspection` (anon). `job_lines_for_work` returns approved jobs only.
- Online booking: `/book/<slug>`, `booking_settings` and `booking_requests`; anon may call only `booking_page`, `booking_slots`, `request_booking` (plus the two customer-link functions and `customer_inspection`). Requests show at the top of Appointments; `confirm_booking` makes the customer, car and appointment without duplicates.
- Checks: `DEMO_PASSWORD=... node scripts/phase2-check.mjs` (screenshots in `screenshots/verify/phase2`), `node scripts/cross-shop.mjs "Demo Auto" "Best Way"`, `node scripts/apply-migration.mjs <version>_<name>`. A booking run counts against the 5 requests an hour per visitor address.

### Phase 3: links, missed charges, voice notes, explainer, reminders, car file
- Customer links can be shown again: the token is HMAC(LINK_SECRET, link id), the database still keeps only its hash (`src/lib/link-token.ts`, `customerLink`, `live_link`, `create_derived_link`). Without `LINK_SECRET` every link is random and a live one cannot be shown again; the desk is then asked before a new link replaces it.
- "Did you forget anything?" (`src/lib/missed.ts`, rules only): lines billed on most of the shop's last 10 jobs of the same kind, diagnostic fees, unbilled stock parts, logged hours (`log_hours`) above billed labor, Needs work items on no estimate. `add_missed_charge` adds a $0 draft line (labor rate for hours, shelf price for stock parts) to the job if it still waits for an answer, else a new job. `charge_log` keeps accepts and dismissals; `missed_money` is the Reports figure.
- Voice notes use the browser's speech typing in the work log; no audio is stored.
- "What does this mean?" (`src/lib/explain.ts`, model `claude-opus-5-6`): server only, sends the job title and note only, cached in `explanations`, 10 a day per link and 200 per shop (`customer_explain`), owner switch in `ai_settings`. No `ANTHROPIC_API_KEY`, no button.
- Due soon (`/due`, `src/lib/due.ts`, `service_intervals`, `service_reminders`, `mark_reminded`). Customer car file at `/a/<token>/car` (`customer_car`), with a print view.
- `DEMO_PASSWORD=... node scripts/phase3-check.mjs` (screenshots in `screenshots/verify/phase3`).

## Before launch

- [ ] **Email confirmation** is off for the demo, so anyone can sign up with an address they don't own. Turn it on only after SMTP works:
  1. Supabase Dashboard > Project Settings > Authentication > SMTP Settings: enable custom SMTP; enter the provider's host, port 587, user and password, sender name "Baywise" and a sender address on the real domain. Send a test email.
  2. Authentication > URL Configuration: set Site URL to the production URL and add `https://<domain>/**` to Redirect URLs (now only localhost).
  3. Authentication > Sign In / Providers > Email: turn on "Confirm email". Keep "Secure email change" on.
  4. On production, sign up with a fresh address: the link must land on `/onboarding`, and an unconfirmed account must not be able to sign in.
- [ ] **SMS or email provider.** Baywise sends nothing today: it copies the approval link or opens the phone's own text or mail app. Pick a provider (e.g. Postmark or Resend for email; Twilio for SMS, which needs A2P 10DLC registration in the US), keep its keys server-only, then build sending.
- [ ] **Vercel region**: Project > Settings > Functions > Function Region = Washington, D.C. (iad1), next to the database in US East. Redeploy and time a few pages.
- [ ] **Supabase password rule**: `node scripts/auth-config.mjs --apply` sets the server minimum to 8 (the app forms already require 8); `node scripts/auth-config.mjs` shows it. Optionally require letters and digits under Authentication > Sign In / Providers > Email.
- [ ] **Backups**: the Free plan has no restorable backups. Pro keeps daily backups for 7 days; add Point-in-Time Recovery for minute-level restores. Until then, run a nightly `supabase db dump --linked` (schema, then `--data-only`) to storage you own, and test a restore once.
- [ ] **Production URL**: set `NEXT_PUBLIC_SITE_URL` in Vercel and turn off Deployment Protection for production.
- [ ] **LINK_SECRET** in Vercel (server only, 64 random hex characters; a copy is in `.env.local`). Changing it makes every derived link unrecoverable for the desk (customers' links keep working).
- [ ] **ANTHROPIC_API_KEY** in Vercel (server only) if the owner wants "What does this mean?". Opus 5.6 needs the organization's 30-day data retention.
- [ ] **CI secrets**: add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` under GitHub > Settings > Secrets and variables > Actions, or CI skips the signed-out checks.
- [x] Password reset, and the 8 character minimum in the app's forms.
