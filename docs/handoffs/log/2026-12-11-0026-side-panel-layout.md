# 2026-12-11 — Side panel layout (M4 Batch B)

Agent/session: Claude Code

## What I did

Implemented Batch B of the UX decisions as
[ADR-0031](../../decisions/0031-side-panel-layout-batch-b.md), provisional:
one footer row with counts, Text size menu (zoom) and save actions; the
formatting bar never wraps (More formatting menu below 300px of bar width, in
the panel and the workspace); neutral pressed toggles and active line; Select
as an icon button shown only with notes. Choices are listed in
`docs/plan/v2-review-choices.md`.

## Verified

`npm test` and `npm run test:browser`. The editor browser check now covers the
footer, the bar and the header at 280, 320, 380 and 520px, the More menu's
keyboard behaviour, Text size focus and dismissal, the pressed Library state
and Select visibility. Before/after captures at 280 and 360px, light and dark.

## Left for next time

Batch C (editor menus into the header, list rows in Projects/Snippets/Macros,
grouped command palette) needs its ADR first. The workspace status bar still
wraps zoom to a second line at 360px; that belongs to Batch C's header work.
