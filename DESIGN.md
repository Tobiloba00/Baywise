# Baywise design

Built for a service writer with grease on their hands and a technician with a phone in one. It should read like a spec sheet pinned in a workshop: white tickets, near-black ink, big condensed numerals, and colour only where it carries meaning. Not a SaaS template.

## Personality

Signage and gauges, not office software. The numbers are big, the titles are set like workshop signs, and a record looks like a printed work order. Dense where the work is dense, quiet everywhere else.

## What makes it ours (keep these)

- **Condensed signage type.** Titles, figures and job names are set in Big Shoulders at large sizes. A page title is 3rem on a phone and 4.25rem on a laptop.
- **Gauges.** Counts on Today, Reports and Inventory are a row of huge numerals divided by hairlines (`.figures` / `.figure`), not coloured cards.
- **Monochrome with meaning.** Ink on white. The only colour is status (below) and one orange: the logo mark, the place you are in the nav, the underline on links, the strip under an occupied bay, and the one `btn-brand` button per page.
- **The plate.** A vehicle is always identified with its licence plate set in mono inside a boxed chip (`.plate`). The repair-order number is mono too (`.ro`).
- **The floor plan.** Bays are white tiles with a huge bay number and an orange strip when occupied; an empty bay is a dashed outline.
- **Empty states are designed.** A line drawing of a car on a lift (`LiftArt`) plus a next step. A brand-new shop gets the three-step checklist and, for the owner, an explicit "Fill with a sample shop".

## Type

- Display: Big Shoulders (variable), 800, no letter-spacing, line-height about 0.9. Page titles, panel titles, figures, job and car names.
- Interface: Geist. Body 16px.
- Plates, order numbers: Geist Mono. Tabular numerals everywhere numbers are compared.

## Colour (tokens in `globals.css`)

- Floor `paper` #f4f4f1. Ticket `surface` #ffffff. Ink `chrome` #111214. Hairline `line` #e4e4de.
- Primary buttons are ink on white. `btn-brand` (orange, graphite text) is used once per page.
- Status colours have fixed meanings, always with a shape and a word, never colour alone:
  blue = our move, amber = waiting on someone else, green = ready to hand back, red = late or declined, grey = closed.

## Shape and depth

- Radius 8 on controls, 10 to 14 on tickets. Tickets have a hairline border, not a shadow.
- Secondary buttons are a hairline outline that darkens on hover.
- Motion answers an action (press, expand). Nothing animates on load. `prefers-reduced-motion` is respected.
- One dark moment per page at most (the landing page's customer-phone band, the sign-in side panel).

## Don't

- No gradients, glass, glow, side-stripe borders, identical icon-and-heading card grids, or emoji.
- No orange outside the places above. No colour-only status.
- No invented customers, logos, statistics or testimonials on the landing page.

## Review skills

`.claude/skills/apple-hig`, `apple-design-fluid`, `web-design-guidelines`, `impeccable`.
