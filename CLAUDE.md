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
- The token reaches every project on the account. Touch only the Baywise project: `Baywise US` (`feptwhrmfehaittucdrb`, US East). The older `Baywise` project in Ireland is unused.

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

- Calm, premium, built for a busy shop. Original; not a Shopmonkey copy.
- Warm off-white background, near-black text, one accent (deep orange), IBM Plex Sans.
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

## Defaults (change any of these)

- Technicians see their jobs, vehicles and work to be done, but no cost, prices or reports.
- Service writers see cost and prices; only owners manage staff and shop settings.
- Sales tax is one rate per shop, with separate "taxable" settings for parts and labor.
- Dates and times are stored in UTC and shown in the shop's time zone.

## Commands

- `npm run dev`, `npm run build`, `npm run lint`, `npm run typecheck`
- `npm test` (money and customer view), `npm run test:rls` (shop isolation, real database, always rolled back)
- `node scripts/check-signed-out.mjs`, `npm run shots`, `npm run shots:product`. These need a running server; app screens also need `SHOT_EMAIL` and `SHOT_PASSWORD`.
- Database changes: add a file in `supabase/migrations`, then `supabase db push --linked` with the token loaded from `.env.local`. Grant each new table explicitly; nothing is granted by default.

## Current work: design exploration (started 2026-12-14)

Phase 2 is built; Phase 3 waits for approval. The user asked for this first:

1. [ ] Install, showing each command and source first (official sources only), then tell the user when to restart:
   - `claude mcp add playwright -s user -- npx @playwright/mcp@latest` (github.com/microsoft/playwright-mcp)
   - `npx impeccable install -y --providers=claude --scope=project`, then `npx impeccable telemetry off` (github.com/pbakaus/impeccable)
   - `claude plugin install frontend-design@claude-plugins-official` (github.com/anthropics/claude-plugins-official)
2. [ ] Research product design inside and outside software (automotive dashboards, workshop signage, editorial layout) and repair shop software (what to avoid). Start from them, copy none, push further.
3. [ ] Three clearly different directions for the job board only, as working pages. Each: short idea, type, colour, icons, imagery. No invented reviews, logos or statistics. They may depart from the Design section below; the hard rules still apply.
4. [ ] Screenshot each on phone and laptop, critique honestly, improve, show all three, wait for the user's choice.

Also open: delete the old Ireland Supabase project (`usljpoeozdqurywtefun`). The user approved it believing it was empty; it then held one account, so confirm first.

## Before launch

- Email confirmation is off for the demo, so anyone can sign up with an address they don't own. Set up SMTP, then turn it back on.
- Password reset is not built.
- Minimum password length is 6 on the server; the app's form asks for 8.
