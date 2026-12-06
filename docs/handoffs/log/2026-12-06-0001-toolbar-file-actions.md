# 2026-12-06 — Remove duplicate New/Open/Save toolbar buttons

Agent/session: Claude Code (Opus 5.5)

## What I did

Merged PR #1 (CodeMirror workspace) into `main` and deleted its branch. Then
hid the editor toolbar's New document, Open file and Save buttons, which
duplicated the File menu. The buttons stay in `editor.html` inside a
`hidden` toolbar group because File-menu `data-command` items, the command
palette and the disable/enable locks in `editor/workspace.mjs` dispatch to
them by id.

## Why

The user asked for the toolbar to drop actions already in the File menu.
Deleting the elements would break the proxy dispatch in `editor/interface.mjs`.

## Verified

`npm test` (162 pass). `check-interface-browser.mjs` passes. The other three
browser checks fail identically with and without this change on macOS (see
roadmap backlog #5).

## Docs updated

`docs/specs/editor-interface.md`, `docs/specs/editor-workspace.md`,
`docs/plan/roadmap.md` (backlog #5).

## Left for next time

Fix the macOS browser-check failures (backlog #5).
