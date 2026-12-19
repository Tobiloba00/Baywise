# Baywise design: soft and light

Modelled on Apple's grouped layouts and the research in the Apple HIG skills (`.claude/skills/apple-hig`, `apple-design-fluid`). Light only: a shop floor is bright, and one theme is one less thing to get wrong.

## Principles
- Content first. Chrome is quiet: hairlines and tint, not heavy borders or filled bars.
- One accent. Blue (`brand`) means an action, a selection or focus. Nothing else is blue-filled.
- Status colours keep fixed meanings: red is waiting on someone else or late, blue is our move, green is ready or approved. Always paired with words.
- One prominent action per view. Other controls are tinted or quiet.
- Everything that moves answers a touch: 150 to 200 ms, `cubic-bezier(0.32, 0.72, 0, 1)`, off under reduced motion.
- No glass, gradients, emoji or decorative shadows.

## Tokens (`src/app/globals.css`)
- Ground `paper` #f5f5f7; groups `surface` white, radius 16, 1px hairline ring; sidebar #fbfbfd.
- Ink #1d1d1f, secondary #424245, muted #6e6e73 (4.6:1 or better on every ground).
- Accent #0071e3 (hover #0062c4), text-on-tint #0062c4, tint #e8f1fd.
- Radius: controls 10, groups 16, dialogs 20, badges full.
- Type: the system font stack (San Francisco on Apple devices, Segoe UI on Windows). SF cannot be embedded. Page title 28 semibold, group title 16 semibold, body 15, caption 12 to 13. Numbers are tabular.
- Hit targets: 44 px on phones, 36 px on laptop.

## Patterns
- Shell: light sidebar with a tinted current item on laptop; tab bar with an accent current item on phone.
- Lists: white group, hairline rows, no zebra.
- Badges: tinted pill, dark text.
- Job board: three soft groups with a tinted icon and a count; one tinted action per job; the rest behind "More".
- Dialogs: 20 px radius, large title, no divider lines.
