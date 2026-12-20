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

## Shape

- Radius 8 on controls, 12 to 14 on cards. Cards have a hairline border, not a shadow.
- Secondary buttons are a hairline outline. Motion answers an action. Nothing animates on load. `prefers-reduced-motion` is respected.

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
