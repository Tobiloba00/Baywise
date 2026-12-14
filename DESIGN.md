# Design

**"Painted floor"**, chosen by the user on 2026-12-14 for the job board and then carried across the whole app the same day.

A shop floor's own signs: sealed concrete, yellow bay lines, and sign colours that mean something.

Tokens and shared controls live in `src/app/globals.css`. Use those, not new hex values.

| Role | Value |
|---|---|
| Ground (concrete) | `#dcdeda` |
| Surface (paint) | `#ffffff` |
| Ink | `#15181c` |
| Bay lines, now line, hover | `#f2c200` |
| Waiting on others, and late | `#a9241b` |
| Our move | `#0b4a8f` |
| Ready to hand back | `#17603c` |

- **Type:** Overpass (drawn from US road signs). Heavy weights for times, names and counts; tabular figures.
- **Icons:** solid one-shape sign pictograms. Lucide only for the small controls (more, fold).
- **Imagery:** the four bays drawn as a floor plan, with cars seen from above (`src/components/bays.tsx`, on Today and the job board).
- **Shell:** ink sidebar and top bar, yellow logo, current page as a yellow block.
- **Controls:** primary is solid ink, secondary is white with an ink border, both turn yellow on hover.
- **Stage badges:** red for approval and parts, blue for estimate, approved and in progress, green for ready, concrete for closed.
- **Shape:** square blocks, 2px ink borders on controls, 3px corners.

## Job board rules

- Jobs are grouped by who holds the car, sorted by promised time.
- One main action per job. Everything else sits behind the "more" button.
- The main action is solid only in "Waiting on others".
- Colour never carries a state alone: each group has a title and pictogram, and late jobs say "Late".
- On phones the groups fold; "Waiting on others" starts open.
- Timeline labels placed at p% are shifted back by p% of their width, so they cannot be cut off.
- Touch targets are at least 44px on narrow screens.
