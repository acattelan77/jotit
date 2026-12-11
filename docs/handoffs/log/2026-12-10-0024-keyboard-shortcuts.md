# 2026-12-10 — Keyboard-driven Jot it! (command registry and shortcut map)

Agent/session: Claude Code (Opus 5.5)

## What I did

PR 10 into `release/2.0`. Added `lib/shortcuts.mjs`, the command registry
(ids, labels, groups, surfaces, keys with status, Chrome suggested keys,
contextMenu flag, format names) with platform-aware matching, labels,
tooltips and `aria-keyshortcuts`. Bound the approved map
(https://claude.ai/artifact/7mZknhSZS1mDRhQqH7rN5s): panel keymap, panel
command palette (reusing `editor/palette.mjs`), Keyboard shortcuts dialog with
Test keys (`lib/shortcut-dialog.mjs`), formatting keys in both editors from
the registry, library one-tab-stop arrow navigation with P/E/Delete and
select-mode keys, date picker PageUp/PageDown/T/N/Enter, workspace Mod+O,
Mod+Shift+S, Mod+Shift+V, `Mod+\`, Alt+PageUp/PageDown and ?. Tooltips show
keys; focus rings added for checkboxes, library rows and search.

## Why

The owner wants the extension usable from the keyboard, approved the map and
chose one 2.0 build reviewed in a single pass, so keys are bound now and
confirmed by the real-hardware key test then (ADR-0030). Page-level keys
failed on the owner's Mac in 2026-07, which is why the test exists.

## Verified

`npm test` (244 pass, including `test/shortcuts.test.mjs`) and all seven
`npm run test:browser` checks, including the new
`check-shortcuts-browser.mjs`, pass in headless Chromium. Playwright key
presses are synthetic: whether each key reaches the panel on the owner's Mac
is unverified until the key test.

## Docs updated

ADR-0030 and index, ADR-0008 status note, architecture keyboard section and
module map, keyboard-shortcuts spec, roadmap Now, v2-plan M3.

## Left for next time

After the key test, replace any key that did not arrive and drop the "new"
dots (set status existing). Batch C should generate the editor menus and the
workspace palette from the registry (the workspace palette still has its own
list, with keys looked up by id). The writing thread adds context-menu
entries via `lib/writing-commands.mjs`, to be spread into `COMMANDS`.
Mod+Shift+3 was dropped from the map (macOS screenshot key).
