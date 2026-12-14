# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

US auto repair shops: owners, service writers and technicians. Each account belongs to one shop.

The job board is read mostly by the **service writer at the front desk**, on a laptop, while taking calls and moving jobs. Technicians check it on phones. (Confirmed by the user, 2026-12-14.)

## Product Purpose

Run a repair shop's day: customers, vehicles with ownership history, repair orders, line-item approvals, invoices, manually recorded payments, appointments and inventory.

## Positioning

(Inferred, not confirmed.) One place where the desk can see what is holding each car up, and where the customer approves work from a private link without ever seeing cost or margin.

## Operating Context

A front desk next to a working shop: interruptions, phone calls, people at the counter. On the floor: standing, dirty or gloved hands, phones.

The job board's first job is to show **what is stuck**: waiting on approval or on parts, and what is promised soonest. (Confirmed, 2026-12-14.)

Job stages: estimate, waiting on approval, approved, in progress, waiting on parts, ready for pickup, closed. A car may or may not be in a bay.

## Capabilities and Constraints

- Money is integer cents, formatted only at display. Technicians never see cost, prices or reports.
- No card payments. No secret keys in browser code.
- Built with Next.js, TypeScript, Tailwind and Supabase.

## Brand Commitments

- Name: Baywise.
- Voice: plain, short, specific.
- Calm, premium, built for a busy shop. Original; not a Shopmonkey copy.
- No purple gradients, glass effects, emoji or generic three-card hero.

## Evidence on Hand

Sample data only, in `src/lib/data.ts`. There are no real customers, testimonials, logos or statistics, and none may be invented.

## Product Principles

(Inferred from the project rules, not separately confirmed.)

1. Show what needs a person next, before anything else.
2. Never expose cost or margin outside the roles allowed to see it.
3. A sent record is never silently changed.
4. Readable at a glance and usable with large touch targets.

## Accessibility & Inclusion

Readable contrast, large touch targets, visible keyboard focus, reduced motion respected.
