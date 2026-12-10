# 2026-12-09 — Remove the autosave hint

Agent/session: Codex

## What I did

Removed the autosave onboarding banner shown in the user's screenshot,
including its markup, CSS, dismissal listener and storage-key reads/writes.
Existing stored dismissal flags are harmless and left untouched.

## Why

The product owner requested removal of this banner. Autosave behavior is
unchanged.

## Verified

- JavaScript syntax, all 170 unit tests and `git diff --check` passed.
- The existing Chromium editor/panel suite passed against the updated
  extracted package, including autosave/reload, export, layout and CSP checks.
- Inspected `artifacts/sidebar-menu.png`; the panel opens directly to the
  note with no banner. No banner references remain in runtime files.

## Docs updated

Updated the storage-key map, note-editor spec, roadmap, release checklist
and design-system banner example.

## Left for next time

Changes remain uncommitted. The version is still 1.11.3. The official
committed-release ZIP is preserved; `artifacts/jot-it-1.11.3-local.zip`
contains the current working-tree runtime files (34 files, ZIP integrity
and file-byte equality checked). The extracted
`artifacts/jot-it-1.11.3/` folder now contains those same updated files.
This local ZIP was assembled from the release script's runtime file list,
because the official packaging command intentionally packages committed
files only. No bundles needed rebuilding for this HTML/CSS/controller change.
No installed browser profile or `jotit-1.8.1/` files were changed.
