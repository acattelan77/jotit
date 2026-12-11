# 2026-12-11 — Continuous writing surface and compact line numbers

Agent/session: Codex

## What I did

Addressed the owner's two screenshot corrections on
`codex/continuous-writing-surface`: remove the bottom canvas gap/page-ending
border, and fit line-number columns to their digits. Source and Markdown
preview surfaces now reach their pane bottoms. The numeric gutter has no
20px minimum and uses 2px padding per side; CodeMirror's existing digit spacer
handles growth and shrinkage. Fold and bookmark columns remain available.

## Why

The requested layout is a continuous writing surface, rather than a sheet
ending above the footer. The user also requested less empty space around line
numbers. These are small stylesheet refinements to ADR-0039, with no change
to storage, content, dependencies, permissions or runtime JavaScript.

## Verified

- Clean install, offline build and lint passed; generated bundles have no drift.
- Existing writing-layout browser driver passed after the combined changes:
  width controls, real drag/keys, source/caret/undo preservation, split/preview,
  narrow layouts, profile restart, storage errors, offline/CSP.
- One-off isolated browser geometry checks confirmed numeric widths for
  9/10/99/100/1000 lines and shrinkage back to 9, with exactly 4px total padding.
  The column grows from approximately 11.2px to 18.5px, 25.7px and 32.9px for
  one through four digits. Source and preview meet the footer's outer edge.
- Inspected synthetic-content desktop, preview and narrow/dark captures under
  ignored `artifacts/continuous-writing-surface/`. No user note content used.
- `git diff --check` passed. No new test duplicates the low-impact CSS rules;
  the existing browser flow and direct geometry checks cover the adjustment.

## Docs updated

Editor interface spec, roadmap and Unreleased changelog. No architecture or
new ADR is needed for these styling refinements.

## Left for next time

Review the draft PR before merging/releasing. Published 2.0.1 is unchanged;
no new tag or release is authorized by these layout requests alone.
Prior local untracked handoffs are preserved and excluded from this change.
