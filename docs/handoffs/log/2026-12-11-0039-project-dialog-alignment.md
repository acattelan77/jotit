# 2026-12-11 — Align the Projects manager columns

Agent/session: Codex

## What I did

Refined the open spacing change on `codex/project-dialog-spacing` (PR #24).
The two desktop columns now use matching three-row grids: details/list,
first action and second action. The Projects list stretches from the name
input's top to the Folders list's bottom. Creation and folder-action buttons
pair across two rows. At 600px and below, columns stack in their original
reading order with the previous bounded list height and 12px gaps.

## Why

The user requested cross-column vertical alignment after reviewing the
initial spacing change. This is a refinement of the same review PR. It uses
ordinary CSS Grid without a new dependency or newer subgrid requirement.
Controller IDs and project/storage logic are unchanged.

## Verified

- `npm ci`, `npm run build`, `npm run lint`, and the existing roadmap browser
  suite passed. Rebuilt bundles have no diff; npm reported no vulnerabilities.
- Isolated Chromium measurements at 1280px and 601px: name input/Projects box
  tops, both list bottoms, both paired button tops and heights match.
- At 600px and 375px: stacked reading order retained. All widths: 12px action
  gaps and no horizontal overflow. Inspected light desktop/narrow screenshots;
  a dark capture is also saved under ignored `output/playwright/`.
- Updated only installed `editor.html` and `editor/editor.css`, guarding each
  against the preceding commit's bytes first. Previous files are preserved in
  ignored `artifacts/project-alignment-previous-files/`; an ignored alignment
  receipt records hashes. The existing note backup and review ZIP are unchanged.

## Docs updated

Updated the layout contract in `docs/specs/editor-interface.md` and the
completed spacing item in `docs/plan/roadmap.md`.

## Left for next time

Native Chrome control requests repeatedly timed out (getApp and screenshot),
though inventory still showed Chrome running. No native refresh was attempted
without an observable UI. The user's installed files are updated, but their
open editor must be reopened: dismiss Projects, use Notes to save recovery and
close the editor, then Open editor and Projects. Do not uninstall or reload
the Meet page. The isolated browser checks verify the new layout; the live
window refresh remains unverified.

PR #24 remains a draft against `release/2.0`; no tag, publish, merge, force-push
or remote deletion. Earlier local handoffs 0036/0037 remain excluded.
