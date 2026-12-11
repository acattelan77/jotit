# 2026-12-11 — Editor header menus, list rows, grouped palette (M4 Batch C)

Agent/session: Claude Code

## What I did

Batch C as one PR under
[ADR-0035](../../decisions/0035-editor-header-menus-and-list-rows.md),
provisional: File/Edit/View/Tools in the editor header (one row from 1100px,
second header row below), Files toggle at the start of the tab strip,
`lib/list-box.mjs` replacing the four native list boxes in Projects, Snippets
and Macros, and palette group headings with registry shortcuts in both
palettes. CHANGELOG lines are under [Unreleased] for the release-candidate PR
to fold into [2.0.0].

## Verified

`npm test` and `npm run test:browser`. New checks: header rows at 320 to
2048px, Files toggle placement, list box End/Home/aria-activedescendant and
change, palette headings, a shortcut and filtered detail text.

## Left for next time

Between 700 and 1100px the editor header still takes two rows. A narrow
overflow menu for File to Tools would remove it if the review asks.
