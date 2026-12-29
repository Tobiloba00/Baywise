# Baywise design: Painted floor

A shop's records laid out like paint on a concrete floor: warm putty ground, cream cards, near-black ink, and four colours that each mean one thing. Layout follows a fleet-dashboard pattern (left sidebar, greeting, KPI cards, a grid of panels) with the shop's own vocabulary.

## Palette (tokens in `globals.css`; use only these)

- Ground `paper` #E8E4DA. Card `surface` #F4F1EA. Ink `chrome` #1C1B19. Border `line-strong` #BDB6A6 (card and field borders). Inner dividers `line` #D3CDBE.
- Yellow `brand` #F2B705: main actions only (`btn-primary`), always with dark text.
- Red `bad` #C8372D: stuck or late. Green `ok` #2F7D4F: ready. Orange `accent` #D9731F: waiting (on parts, on the customer).
- "Our move" (estimate, approved, in progress) is neutral dark. The word does the work.
- Darker `*-strong` shades (#8A4308, #21593A, #962219) are for small text on tinted badges so contrast holds. Fills, dots and bars use the exact colours.
- No blue, purple, gradients or pure white. Every status carries a word label, never colour alone.

## Layout

- Laptop: fixed left sidebar (logo, shop, "Main menu" and "Others" groups, signed-in person with sign out). Active item is an ink pill. Phone: top bar and a bottom tab bar with More.
- Today opens with "Good morning, Pat", four KPI cards (label, status word, big number, one line of context), the bays, a list of what needs attention, cars by stage and what is promised today.

## Type

- Display: Big Shoulders (variable), 800, line-height about 0.9. Page titles, panel titles, car names, big numbers.
- Interface: Geist, 16px body. Plates and order numbers: Geist Mono. Tabular numerals wherever numbers are compared.

## Shell

- Laptop: an ink sidebar (logo with a yellow mark, the shop, sections; the current page is a cream pill), and a top bar with one search for customers, plates, VINs, phones and order numbers (press /) and a New menu (repair order, customer, appointment, part). Search results live at `/search`.
- Phone: an ink top bar with the logo and a search button, and the bottom tab bar.

## Buttons

- All buttons are pills. The main action (`btn-primary`) is lit glass: smoked ink with the shop's yellow and orange lights drifting slowly inside, a cream glint at the top, a thick rim, and a highlight that follows the cursor (`ButtonLight` in the root layout). Still one per screen.
- `btn-secondary` is frosted cream glass with a bright top edge and a hairline rim. `btn-ink` is plain ink glass for row actions. Motion stops under reduced motion.
- `GlowButton` (`components/glow-button.tsx`, WebGL2 with a CSS fallback, demo at `/design/glow`) is the full shader version for dark grounds.

## Shape

- Cards 24px (`.panel`, `.figures`), inputs 16px, menus and dialogs float with `--shadow-float`; cards lie flat with a hairline border.

## Screens

- Board: Columns (one per stage, drag a card to move it), Bays (bay map and promised-today timeline) or List (grouped by who we wait on, also the phone view). The choice is remembered on the device.
- Today: figures, then the promised-today agenda as the main column with attention, appointments and low stock in a rail.
- Repair order: a stage stepper under the title, jump links (Jobs, Work log, Notes, Invoice), jobs on the left, estimate and invoice on the right.
- Customer: figures (visits, open, cars, preference), a garage of car tiles, visit history, contact with call and text.
- Settings: a contents list on the left; staff rows save role and front desk changes as they are made; add someone by invite or login side by side.
- Reports: period switch, invoiced per day or week as bars, still owed, sales by type, hours by technician, invoices.

## Keep

- The plate chip (`.plate`) identifies every vehicle. The repair-order number is mono (`.ro`).
- Bays are cream tiles with a huge number; occupied has an ink outline, empty is dashed.
- Empty states are designed: `LiftArt` and a next step.
- One dark moment per page at most (landing customer-phone band, sign-in side panel).

## Don't

- No gradients, glass, glow, side-stripe borders, identical icon-and-heading card grids, or emoji.
- No yellow outside main actions. No invented customers, logos, statistics or testimonials.

## Review skills

`.claude/skills/apple-hig`, `apple-design-fluid`, `web-design-guidelines`, `impeccable`.

## UI rules (read before building or changing any screen)

These are the house rules. A screen that breaks one is unfinished. `node scripts/check-layout.mjs` checks the ones a machine can see.

**Controls**
- One height: 44px on phone, 40px on laptop (`.input`, `.btn`). Radius 8. Border `line-strong`, focus ring yellow.
- Dropdowns are `<select className="input">`. The native arrow is replaced by one chevron, 14px from the right edge, with 40px of padding so text never touches it. Never style a select without `.input`.
- A field and the button that saves it sit side by side (`.pair`) and never wrap apart on a laptop. Inline forms use a fixed control width (for example `w-40` for a role), not `w-auto` that grows with its text.
- Textareas start at 3 lines (`textarea.input`).
- Labels sit above the field, 14px semibold, on one line on a laptop. Help text goes in the placeholder if it is short, under the field only if it must stay visible. Never two-line labels or hints in a form row.

**Text and buttons**
- Button labels are 1 to 3 words, sentence case, verb first ("Send invoice", "Add job"), and never wrap (`whitespace-nowrap` is in `.btn`). The same action keeps the same name everywhere.
- Table headers, badges, plates, dates and times, order numbers and money never wrap on a laptop. Long names truncate with an ellipsis; they do not push neighbours.
- A one-sentence description inside a card fits on one line on a laptop (`max-w` wide enough, or shorter copy). If it needs two lines on a laptop, shorten it.
- Money is right aligned and tabular. Dates read "Dec 20", times "11:35 PM".

**Layout**
- Page: title row (title left, its actions right, one row on a laptop), then content. Actions that belong to a list sit in that list's header row, not floating under it.
- Primary action: at most one yellow button per card or section, at the top right of what it acts on or at the end of its form.
- Cards: `.panel`, hairline border, 16 to 20px padding, titles in Big Shoulders 26px. Rows inside are divided by `line`.
- Side-by-side groups keep their order and alignment from 1024px up; below that they stack, they do not half wrap.
- Everything that can be done to a record is reachable from that record's own screen (an order shows its invoice, PDF, email and text; a customer lists each order with its invoice).

**Dialogs, menus, tours**
- Dialogs are 30rem wide at most, title in Big Shoulders, fields then a right aligned row: quiet Cancel, then the main button. Escape closes. Short tasks stay in a dialog; do not make a new screen for one field.
- Popovers and tour cards are placed inside the viewport (below the target, else above, else pinned to the bottom edge), never off screen.

**Motion and feedback**
- Motion answers an action (press, open, save). Nothing animates on load. Reduced motion is respected.
- Every save shows a result in words next to the control ("Saved.", or what went wrong and how to fix it). Every data screen has loading, empty and error states.

