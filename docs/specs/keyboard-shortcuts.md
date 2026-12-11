# Spec: Keyboard shortcuts

## Purpose

Make every Jot it! action reachable from the keyboard. Four global keys are
Chrome commands that work from any tab and can be remapped in
`chrome://extensions/shortcuts`. Panel and workspace keys work while that page
has focus. All keys live in the command registry, `lib/shortcuts.mjs`
([ADR-0030](../decisions/0030-command-registry-and-key-test.md)); panel and
workspace keys are provisional until the 2.0 key test.

## User flow

After installing or reloading the extension, the user can press a registered
shortcut while Chrome is focused. They can inspect, assign, remove, or remap
every listed command at `chrome://extensions/shortcuts`. A conflicting default
may appear unassigned; Jot it! must not silently substitute a different key.

The four suggested defaults are:

| Action | macOS | Windows/Linux |
|---|---|---|
| Open Jot it! | Cmd+Shift+Y | Ctrl+Shift+Y |
| New note | Cmd+Shift+U | Ctrl+Shift+U |
| Export note | Cmd+Shift+K | Ctrl+Shift+K |
| Open library | Cmd+Shift+L | Ctrl+Shift+L |

Chrome permits only four suggested extension shortcuts. Every other registered
command starts unbound and is deliberately user-configurable.

## Commands and scope

**Open Jot it!**, **New note**, and **Open library** open the panel if needed
(using the existing standalone fallback if necessary). All other commands
operate only when a docked or standalone panel is already open; a command
pressed with no listening panel is a no-op.

The manifest registers commands for these stable UI actions:

- Navigation, file actions and metadata: new note, Save, Save As, library, detach/reattach,
  context-title lock, date-picker open, and set date/time to now.
- Date-picker controls: previous/next month, today, close, and each hour/minute
  increment or decrement.
- Pending page selection: add or dismiss.
- Formatting: bold, italic, heading, bullet list, numbered list, inline code,
  code block, highlight, and timestamp.
- Library: focus search, export all, toggle current-site filter, toggle
  multi-select, and delete the selected notes.

## Panel and workspace keys

Mod is Cmd on macOS and Ctrl elsewhere. Letters match the typed character,
digits the physical key, and punctuation the typed character whatever Shift
was needed (so Mod+/ is Cmd+Shift+7 on an Italian Mac).

Side panel, while it has focus: command palette Mod+Shift+P (every panel
action with its key); Keyboard shortcuts Mod+/, or ? outside text fields;
Export note Mod+S; Save as Mod+Shift+S (the folder picker, since a key press
in the panel is a user gesture); go to title Mod+Shift+1; go to note text
Mod+Shift+2; add the pending page selection Mod+Shift+Enter.

Formatting, in the panel and in Markdown files in the workspace: Bold Mod+B,
Italic Mod+I, Heading Mod+Alt+1, Bullet list Mod+Shift+8, Numbered list
Mod+Shift+7, Inline code Mod+E, Code block Mod+Shift+E, Highlight
Mod+Shift+H, Insert timestamp Mod+;. Outside the note, the same keys format
the note.

Date picker, while open: arrows move by day, PageUp and PageDown by month
(same day, clamped), T today, N now, Enter selects the focused day, closes and
returns focus to the date button, Escape closes.

Library: the list is one tab stop. ArrowDown from search enters the list;
Up, Down, Home and End move; Enter opens the note and focuses its text; P pins
or unpins; E exports as .md; Delete or Backspace removes (with the existing
confirmation) and focus moves to the next note; / returns to search; Escape,
or Escape in an empty search, closes the library. In select mode, Space
toggles a note, Mod+A selects all shown, Delete removes the selection.

Workspace additions to the existing Mod+S, Mod+P, Mod+Shift+P, F2, Shift+F2,
Mod+F2 and CodeMirror defaults: Open file Mod+O, Save as Mod+Shift+S,
Markdown preview Mod+Shift+V, split view `Mod+\`, previous and next document
Alt+PageUp and Alt+PageDown, Keyboard shortcuts with ? outside text fields.
Mod+/ stays toggle comment there.

Controls with a key show it in their tooltip (for example "Bold (⌘B)") and in
`aria-keyshortcuts`; palette rows show it on the right. Every control shows a
visible focus ring.

CodeMirror handles Ctrl/Cmd+B and Ctrl/Cmd+I for Markdown inside the editor.
Ctrl/Cmd+S exports the focused note as Markdown. Escape closes the date picker.

Save As invoked by a shortcut uses Chrome's Downloads Save As dialog. The
directory picker is intentionally reserved for a direct click because the File
System Access API requires that panel-local user gesture.

There is no Chrome command for **Import** (it opens a file chooser) or for
per-row library actions such as pin/open/delete, because those need a direct
file-picker gesture or a specific row target; the panel palette and the
library list keys cover them. Date-grid day selection remains keyboard
accessible with the existing arrow-key navigation after opening the picker.

## Keyboard shortcuts dialog and key test

A keyboard icon in the panel header and **Keyboard shortcuts…** in the
workspace Tools menu (also in its command palette) open a dialog that lists,
by group, every key and the live global bindings read from
`chrome.commands.getAll()`. Keys added in 2.0 carry a dot until confirmed. **Change global keys** opens
`chrome://extensions/shortcuts`.

**Test keys** lists every proposed Cmd/Ctrl, Alt or function-key binding for
that surface from `lib/shortcuts.mjs`. Each real key press that reaches the
page ticks its row; nothing runs while testing, and other modifier keys that
arrive are listed for choosing replacements. **Copy results** copies a plain
text report. Escape closes the dialog and Chrome restores focus to its trigger. A queued
close event must preserve focus moved by a newer command, and must not reset
a newly reopened key test.
The owner runs this test on real hardware during the 2.0 review; a key that
does not arrive is replaced in the registry
([ADR-0030](../decisions/0030-command-registry-and-key-test.md)).

## Implementation boundary

`background.js` receives `chrome.commands.onCommand`; it opens the panel and
queues a command when needed for `open-jot-it`, `new-note`, or `open-library`,
otherwise relays `RUN_PANEL_COMMAND {command}` to the open panel. The panel
rejects messages not sent from the extension origin before calling
`runPanelCommand()`. Add a stable UI action to `manifest.json`, background's `PANEL_COMMANDS`
allow-list and the registry in `lib/shortcuts.mjs`, then document it here.

See [ADR-0008](../decisions/0008-chrome-extension-commands.md) for the design
trade-offs.
