# 2026-12-10 — Command registry and key test for keyboard-driven Jot it!

Agent/session: Claude Code (Opus 5.5)

## What I did

Step one of the keyboard work. Added `lib/shortcuts.mjs`, the command registry
(ids, labels, groups, surfaces, keys with existing/proposed status, Chrome
suggested keys, contextMenu flag) with platform-aware matching and labels.
Added `lib/shortcut-dialog.mjs`: a Keyboard shortcuts dialog opened from a new
keyboard icon in the panel header and from Tools and the command palette in
the workspace. It lists confirmed and live global keys and has a Test keys
mode that ticks each proposed key when a real key press arrives. The proposed
map is in the shortcut-map doc linked from the PR.

## Why

In-panel keys failed three times on the owner's Mac in July 2026 and headless
tests cannot reproduce browser or OS interception, so keys are tested on real
hardware before any handler is bound. See ADR-0028.

## Verified

`npm test` passes, including new `test/shortcuts.test.mjs` (registry against
manifest and service worker, no duplicate keys per surface, no reserved or
AltGr keys, layout-aware matching). New `scripts/check-shortcuts-browser.mjs`
passes in headless Chromium. The real-hardware key test on the owner's Mac is
pending.

## Docs updated

ADR-0028 (new, proposed) and index, ADR-0008 status note, architecture
keyboard section and module map, keyboard-shortcuts spec, roadmap Now.

## Left for next time

Step two after the owner's key test: bind the keys that passed (panel keymap,
panel palette, Mod+/ help, library roving navigation, date picker keys,
workspace additions), show keys in tooltips with aria-keyshortcuts, audit
`outline: none` rules in `sidepanel.css`, generate the workspace palette from
the registry, then mark ADR-0028 Accepted. Rebase after PR 8 merges.
Mod+Shift+3 was dropped from the proposal because it is the macOS screenshot key.
