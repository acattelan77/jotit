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

## M4 Batch B, side panel layout (ADR-0031)

* **Text size behind a footer button.** Zoom moved from its own row into a
  menu above an "Aa" Text size button. Alternative: a More (three dots) footer
  menu holding zoom and Save as. To change: the `.text-size` block in
  `sidepanel.html` and `mountTextSizeMenu` in `lib/editor-zoom.mjs`.
* **Narrow thresholds.** Character count hides below 420px, Save as and
  Library labels below 340px, and the formatting bar moves four tools into
  More below 300px of bar width. To change: the media and container queries
  marked ADR-0031 in `sidepanel.css` and `lib/editor-surface.css`.
* **Neutral pressed state** for Library and the workspace toggles, and a
  neutral active line, instead of yellow. Alternative: keep yellow and change
  New note to a plain outlined button instead. To change: the
  `aria-pressed` rules marked ADR-0031 and `.cm-activeLine` in
  `editor/source-editor.mjs`.
* **What to look at:** whether you miss the zoom row, whether the More
  formatting menu is easy to find in a narrow panel, and whether an open
  Library is now obvious at a glance.
