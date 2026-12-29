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

- Display: Source Serif 4 at weight 400 only, never bold, tracking tightening as it grows (-0.015em panels, -0.025em page titles). Page titles, panel titles, car names, big numbers. An unlayered rule in `globals.css` holds the weight at 400 whatever utility an element carries.
- Interface: Geist, 16px body, weights 400 and 500 (600 only for labels and small emphasis). Plates and order numbers: Geist Mono. Tabular numerals wherever numbers are compared.

## Shape

- Buttons are full pills. The yellow pill is the main action; its partner is a ghost pill with a fine ink outline; row actions are ink pills.
- Cards 24px (`.panel`, `.figures`, board groups, bay map), stalls and menus 20px, inputs and selects 16px, plates 6px.
- Cards lie flat with a hairline `line` border. Only floating things (dialogs, menus, popovers, tour cards) get `--shadow-float`.
- Status chips are pills with an icon and a word. Motion answers an action. Nothing animates on load. `prefers-reduced-motion` is respected.
- `GlowButton` (`components/glow-button.tsx`, demo at `/design/glow`) is a dark-ground showpiece only; it is not used inside the app, where yellow stays the main action.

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

## Phase 2 additions

- Logo: a car raised on a two-post lift. Status badges carry an icon (lucide), a word and a colour. `Art` in `ui.tsx` is the illustration set (lift, shelf, tag, clipboard, chart, planner): one line weight, ink with a yellow accent.
- One yellow button per screen. Row actions on the board are ink (`btn-ink`); green marks handing a car back.
- The job board opens with a bay map (`BayMap`), then promised-today, then the three groups. A car that changes stage settles into place with a brief wash, only after a tap.
- Today is lean by default: a row of four figures, what needs attention, promised today, appointments, low stock. The bays and stage chart are optional under Customize.
- Order page: jobs on the left; estimate, invoice, customer and vehicle in a right column on a laptop.
- Customer approval page: ink shop band, plain estimate wording, Approve everything, a total with tax, and a note that only approved work is billed.
