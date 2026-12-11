# 2026-12-11 — Project manager spacing

Agent/session: Codex

## What I did

Added the existing `manager-fields` class to the Projects list/creation-button
column in `editor.html`. This reuses the established 12px vertical gap and
stretches the two creation buttons to the list width. No new CSS or logic.

## Why

The user's screenshot showed the list and creation buttons touching, with
unequal button widths. The adjacent manager column already owned the intended
spacing pattern.

## Verified

- `npm ci`, `npm run build`, and `npm run lint` passed. Rebuilt bundles have
  no diff. Dependency audit reported zero vulnerabilities.
- Existing `scripts/check-roadmap-browser.mjs` passed, including project
  switching/recovery, browser restart, list keys and narrow layout.
- Isolated Chromium measurements at 1280px and 375px: 12px list-to-button
  and button-to-button gaps; matching widths; no horizontal overflow.
- Inspected desktop/narrow screenshots in ignored `output/playwright/`.
- Applied only `editor.html` to the user's existing loaded folder, after
  checking the previous file still matched the verified review commit and
  copying it to ignored `artifacts/jot-it-editor-before-project-spacing.html`.
  The original review ZIP remains unchanged.
- Returned through Notes to preserve editor recovery, reopened the editor,
  and visually verified the updated Projects dialog in the existing Chrome
  installation. Current note text and both document tabs remained present.

## Docs updated

Updated the layout contract in `docs/specs/editor-interface.md` and the
completed spacing item in `docs/plan/roadmap.md`.

## Left for next time

Review branch: `codex/project-dialog-spacing`, targeting `release/2.0`.
The live installation now has this additional HTML change on top of the
previous review ZIP; an ignored installation-spacing receipt records it.
No version bump, tag, publication, main merge, force-push or branch deletion.
Local handoffs 0036/0037 from earlier artifact/update work remain uncommitted
and are deliberately excluded from this focused change.
