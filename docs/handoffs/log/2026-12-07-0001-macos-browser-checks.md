# 2026-12-07 — Make editor browser checks pass on macOS

Agent/session: Claude Code (Opus 5.5)

## What I did

Replaced every `Control+…` key press in `scripts/check-*-browser.mjs` with
Playwright's `ControlOrMeta+…`.

## Why

The editor's shortcuts are CodeMirror `Mod-…` bindings (`editor/workspace.mjs`
and CodeMirror's default keymaps), which mean Cmd on macOS. Pressing Ctrl did
nothing there, so the editor check failed its undo assertion and the folder
and daily checks timed out waiting for results.

## Verified

All four browser checks (`editor`, `folder`, `daily`, `interface`) pass on
macOS. On Linux CI `ControlOrMeta` resolves to Control, so behaviour there is
unchanged.

## Docs updated

`docs/plan/roadmap.md` — moved the macOS browser-check item to Resolved.

## Left for next time

New browser checks should use `ControlOrMeta+` for any `Mod-` shortcut.
