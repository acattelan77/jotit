# Jot it! 2.0: provisional choices to confirm on the build

Each 2.0 workstream records here the choices it made without stopping for the
owner, per `v2-plan.md` ("Choices without stopping the line"). Alessandro
confirms or changes each one while reviewing the 2.0 build. Keep one section
per workstream; give the recommended option taken, the alternatives, and how
to change it.

## M2 Brand (ADR-0028)

* **Accent variant: B, ink and marker.** Yellow only as fills (Save file, New
  note tint, selection, pressed states); ink text and focus in light mode,
  yellow accent in dark mode. Alternative A used an olive-gold accent for
  links, icons and the filled button; it lost the marker look. To change: the
  accent and primary rows in `scripts/design-tokens.mjs`, then `npm run tokens`.
* **Reading font: Literata** for note content (panel title and note, Markdown
  documents, preview). Alternatives sampled: Source Serif 4 (more neutral) and
  iA Writer Quattro (typewriter feel, close to a known writing app's look).
  To change: `--font-reading` and the `@font-face` rules in `theme.css`.
* **Signature shape: marker-tip pill** (`18px 18px 18px 6px`) on New note and
  Save file. Alternative: plain pill, or a fully squared 12px rectangle. To
  change: `--shape-signature` in `theme.css`.
* **What to look at:** whether yellow buttons read as primary without feeling
  loud, whether Literata is comfortable at your usual zoom, and whether the
  tip corner reads as intentional.
