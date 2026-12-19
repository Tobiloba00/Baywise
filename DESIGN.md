# Baywise design

Built for a service writer with grease on their hands and a technician with a phone in one. It should look like the shop it serves: concrete floor, graphite tools, one hi-vis colour. Not a SaaS template.

## Personality

Workshop, not office. Things are tickets, tags, plates and bays. Dense where the work is dense, quiet everywhere else. The dark header is the tool rack; the pale concrete page is the floor; every record is a paper ticket laid on it.

## What makes it ours (keep these)

- **Top navigation, no sidebar.** One graphite bar carries brand, sections and the signed-in person. Phone gets a graphite tab bar with an orange mark on the current tab.
- **The plate.** A vehicle is always identified with its licence plate set in mono inside a boxed chip (`.plate`, `<Plate>`). The repair-order number is mono too (`.ro`).
- **The hang tag.** A repair order opens as a graphite tag with a punched hole, the number in orange mono, the car in display type.
- **The floor plan.** Bays are graphite slabs with an orange number; an empty bay is hatched like paint on concrete.
- **Empty states are designed.** A line drawing of a car on a lift (`LiftArt`) plus a next step. A brand-new shop gets the three-step checklist and, for the owner, an explicit "Fill with a sample shop".

## Type

- Display: Bricolage Grotesque (variable), 700, tight tracking. Page titles, ticket titles, big figures.
- Interface: Instrument Sans. Body 15px.
- Plates, order numbers: Geist Mono. Tabular numerals everywhere numbers are compared.

## Colour (tokens in `globals.css`)

- Concrete `paper` #e3e4df. Ticket `surface` #fcfcfa. Graphite `chrome` #15171a.
- One accent: hi-vis orange `brand` #ff5a1f. It marks the primary action and where you are, and nothing else. Text on orange is graphite (white fails contrast). Orange as text is `brand-text` #b53407.
- Status colours have fixed meanings, always with a shape and a word, never colour alone:
  blue = our move, amber = waiting on someone else, green = ready to hand back, red = late or declined, grey = closed.

## Shape and depth

- Radius 4 on chips, 8 on controls, 12 on tickets. Tickets have a hairline border, not a shadow.
- Secondary buttons are an ink outline that fills on hover. Primary is orange with a hard bottom edge.
- Motion answers an action (press, expand). Nothing animates on load. `prefers-reduced-motion` is respected.

## Don't

- No gradients, glass, glow, side-stripe borders, identical icon-and-heading card grids, or emoji.
- No orange except as above. No colour-only status.
- No invented customers, logos, statistics or testimonials on the landing page.

## Review skills

`.claude/skills/apple-hig`, `apple-design-fluid`, `web-design-guidelines`, `impeccable`.
