# 0030. One command registry, in-panel keys, and a real key test

Status: Accepted, keys provisional until the 2.0 review (partly amends 0008)
Date: 2026-12-10

## Context

The owner wants Jot it! to be mostly or fully usable from the keyboard. Today
only four actions have default keys (Chrome commands, ADR-0008), plus
Cmd/Ctrl+B, I and S inside the CodeMirror editors and a few workspace keys.
Every other action needs the mouse or a binding the user sets up in
`chrome://extensions/shortcuts`.

ADR-0008 moved to Chrome commands after three in-panel key schemes failed on
the owner's Mac on 2026-07-10: Cmd+E never reached the page, Cmd+Shift+; did
nothing, and finally only Cmd+B and Cmd+I worked. Those tests ran against the
old contenteditable editor, where Bold and Italic may have been the browser's
native behavior. Synthetic key events and headless browsers cannot show which
keys Chrome or macOS take first, so the question of which in-panel keys work
is empirical and machine-specific.

The 2.0 plan also needs one source for command labels, groups and keys, so
menus, the palette, help and a future right-click menu stay consistent.

## Decision

`lib/shortcuts.mjs` is the single command registry. Each entry has an id
(equal to the Chrome command name where there is one), label, group, surfaces
(global, panel, workspace, library, datePicker), keys per binding with a
status (existing or proposed), an optional `chrome` suggested key that must
equal the manifest, and a `contextMenu` flag. Tests check it against
`manifest.json` and the service worker's forwarding list.

The four global defaults stay Chrome commands, and the existing unassigned
Chrome commands stay as a fallback. The owner approved the shortcut map on
2026-12-10 and chose a single 2.0 build reviewed in one pass, so the panel
and workspace keys are bound now and treated as provisional. The panel has
its own keydown layer (capture phase, so it wins over CodeMirror defaults such
as Mod+/), the workspace adds a document-level layer behind its CodeMirror
keymap, and both editors take their formatting keys from the registry. The
Keyboard shortcuts dialog lists every key, marks new ones, and has a Test keys
mode that captures real key presses in the page and ticks each binding that
arrives. Running it on the owner's Mac is part of the 2.0 review; any key
that does not arrive is replaced in the registry.

Key rules: no Chrome-reserved, tab, window or DevTools keys; no macOS system
keys; no Ctrl+Alt+letter (AltGr on Windows) and no Option+letter (characters
on macOS); letters match the typed character, digits the physical key, and
punctuation the typed character regardless of Shift, so Italian layouts work.

## Consequences

Every panel and workspace action is reachable from the keyboard, through a
direct key or the command palette. Until the review, some keys may not reach
the panel on a given Mac; the palette and Chrome commands keep those actions
reachable meanwhile. The test result is specific to one machine and Chrome
profile, so other users may still find a key taken by another app.
ADR-0008's statement that panel-local actions rely only on Chrome commands no
longer holds. Inside the workspace, CodeMirror's Mod+Shift+L (select all
matches) never fires because the global Open library key wins; it stays on
the palette.
