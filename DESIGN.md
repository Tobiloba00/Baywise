# Design

Two looks exist today. Do not mix them without being asked.

- **Job board (`/board`): "Painted floor"**, chosen by the user on 2026-12-14. Described below.
- **Everything else:** the Phase 1 system in `src/app/globals.css` (warm off-white, deep orange, IBM Plex Sans).

## Painted floor

A shop floor's own signs: sealed concrete, yellow bay lines, and sign colours that mean something.

Tokens live at the top of `src/app/(app)/board/board.module.css`.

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
- **Imagery:** the four bays drawn as a floor plan, with cars seen from above.
- **Shape:** square blocks, 2px ink borders on controls, 3px corners.

## Rules

- Jobs are grouped by who holds the car, sorted by promised time.
- One main action per job. Everything else sits behind the "more" button.
- The main action is solid only in "Waiting on others".
- Colour never carries a state alone: each group has a title and pictogram, and late jobs say "Late".
- On phones the groups fold; "Waiting on others" starts open.
- Timeline labels placed at p% are shifted back by p% of their width, so they cannot be cut off.
- Touch targets are at least 44px on narrow screens.
