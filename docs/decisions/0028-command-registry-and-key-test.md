# 0028. One command registry, and in-panel keys only after a real key test

Status: Proposed (partly amends 0008)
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
Chrome commands stay as a fallback. Proposed in-panel keys are not bound
until the owner has run the key test (Keyboard shortcuts, then Test keys, in
the panel and the workspace) on real hardware. That test captures key presses
in the page, marks each proposed key that arrives, and blocks it from running.
Keys that do not arrive are replaced before any handler is written. Tooltips
and the shortcut list show only keys with status existing.

Key rules: no Chrome-reserved, tab, window or DevTools keys; no macOS system
keys; no Ctrl+Alt+letter (AltGr on Windows) and no Option+letter (characters
on macOS); letters match the typed character, digits the physical key, and
punctuation the typed character regardless of Shift, so Italian layouts work.

## Consequences

The keyboard work lands in two steps: the registry, dialog and key test
first, then the bindings that passed. The test result is specific to one
machine and Chrome profile, so other users may still find a key taken by
another app; the palette and Chrome commands keep every action reachable in
that case. When the bindings land this ADR becomes Accepted, and ADR-0008's
statement that panel-local actions rely only on Chrome commands no longer
holds for the keys that passed.
