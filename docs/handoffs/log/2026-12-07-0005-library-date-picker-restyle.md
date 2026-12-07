# 2026-12-07 — Restyle the library view and date picker

Agent/session: Claude Code (Opus 5.5)

## What I did

- Library view: pill search field (like the editor's Quick Open), borderless
  pill sort select, M3 filter chips (✓ when selected), tinted bulk bar, and
  borderless list rows (hover tint, 14/500 titles, 400-weight meta and
  snippet). Row actions and an unpinned row's pin appear on hover/focus only
  where hover exists. Pinned rows no longer get an accent card; the note
  open in the editor gets an `is-current` tint.
- Header label switches "Notes" ↔ "Library" (`#panelSectionLabel`); pressed
  icon toggles (Library) keep an `--accent-faint` tint, as in the editor.
- Date picker: 300px popover with `--radius-md`, 36px circular days, filled
  selected day, outlined today (new `is-today` class in
  `panel/date-picker.mjs`), tabular numerals, 32px steppers, "Today" text
  button + "Done" filled button. Overrode `.field-inline button`'s fixed 26px
  height inside the picker.

## Why

Follow-up to ADR-0016 (handoff 0004): these two surfaces still used the
pre-v3.1 bordered-card style with synthesized bold weights.

## Verified

`npm test` (165 pass) and all four browser checks. Screenshots: library
(light/dark, row hover, Select mode with a checked row) and date picker
(light/dark).

## Docs updated

DESIGN_SYSTEM.md (list row, search field, chip, pressed toggle, date picker),
specs note-library and date-time-picker; removed the item from handoff 0004.

## Left for next time

- `fonts/Inter.woff2` still packaged though unused.
- The design-system `.dc.html` mockups still show v3 values.
- Not checked in a real docked side panel.
