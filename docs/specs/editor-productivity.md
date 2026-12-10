# Spec: Editor productivity

[ADR-0021](../decisions/0021-offline-editor-productivity.md) records the approach.
Storage shapes and module ownership belong in [architecture.md](../architecture.md#editor-productivity).
These tools work offline in the full editor. The sidebar continues to edit the
same Markdown source; it does not gain a separate rich-document format.

## Markdown preview

Use the eye icon or View → Markdown preview to show rendered Markdown beside
the active source. Above 800px, drag the separator left/right to resize the source
group against preview. Both split source panes stay together. Focus the divider
and use Left/Right for 2% steps, Shift+Left/Right for 10%, Home/End for bounds,
and Enter or double-click to reset to equal widths. Limits reserve at least 20%
for either side, 140px per source pane and 180px for preview when space permits.
The divider announces the proportions and keeps visible keyboard focus.
On narrow screens the preview stacks below the source and the horizontal
divider is hidden. Visibility and preferred width survive recovery and are
remembered per project; viewport constraints preserve the preferred width.
Older sessions default to equal widths. Non-Markdown language modes
hide it without changing the source or the preference. Split view previews the
focused document; comparison temporarily hides the editor row.

Render headings, paragraphs, lists, task checkboxes, blockquotes, tables,
links, emphasis, strikethrough, code and `==highlight==`. Checkboxes are read-only.
Preview does not execute source HTML or embed frames, scripts or styles. Raw
HTML appears as literal text. Only HTTP(S), mailto and fragment links are active;
external links open only on a click. Remote/relative images are placeholders;
inline PNG, JPEG, GIF and WebP data images can display. Source remains intact.
No highlighting package or external resource is fetched for preview code blocks.

Preview refresh is debounced. Source above 512 Ki characters shows a size message
instead of rendering; parser output also has depth/node limits. This limit does
not restrict editing or saving the source.

## Snippets and templates

Tools → Snippets and templates opens a local library. Built-in Meeting notes,
Task list and Markdown link examples are editable; an explicitly empty library
stays empty. Create, edit, save and delete items. A snippet replaces the primary
selection or inserts at its caret; other selections remain untouched. A template
creates an independent document, leaving the original document unchanged. Choose
a language, or Any language to use the current document's mode.

`${1:name}` and `${2:next field}` create editable placeholders. Tab/Shift+Tab
move between them; `${0}` is the final caret. Plain text remains plain text;
no scripts, expressions or native commands are executed. Insertions have their
own undo boundary. Tab navigation ends when fields are exhausted or Escape is
pressed. Library edits persist before insertion. Failed writes leave the form
open with its contents and an error. Switching items or closing a dirty form
asks before discarding those form edits.

Keep at most 100 records, names up to 80 characters and bodies up to 64 Ki
characters. Libraries with an unsupported version are left untouched.

## Richer text tools

Tools groups transformations by Lines, Case, Data, Encode/decode and Tables.
Apply to selected nonempty ranges, or the whole document when no text is selected.
Line tools expand to intersected whole lines and merge overlapping ranges.
All ranges are calculated before one undoable edit; invalid input changes none.
These transformations do not save files. Normal explicit Save keeps the original
UTF-8 BOM and line-ending mode.

- Lines: sort, deduplicate, trim trailing spaces, reverse, number/unnumber,
  join lines and split sentences at punctuation followed by spaces.
- Case: upper/lower, title/sentence, snake, kebab, camel and Pascal case.
  Identifier conversions process lines separately and support Unicode words.
- Data: format or compact valid JSON, retaining numeric token spelling and
  duplicate keys rather than rounding/re-serializing values.
- Encode/decode: URL components, UTF-8 Base64, HTML punctuation/basic named
  and numeric entities. Invalid escapes, malformed Base64 and binary/non-UTF-8
  decoded content fail before editing.
- Tables: quoted CSV↔TSV, CSV/TSV→Markdown, TSV alignment and trimming CSV
  cell whitespace. Quoted cells may contain delimiters, newlines and escaped
  quotes; numeric-looking cells remain text. Markdown/alignment require equal
  column counts. Markdown table cells escape pipes/backslashes and use literal
  `<br>` for embedded newlines; the safe preview shows that raw HTML literally.

## Editing macros

Tools → Record editing macro starts recording in the focused document. The
status bar shows a recording indicator and step count; choose Stop recording
to save locally. Tools → Saved macros opens rename, delete and Play at caret.
Switching documents/projects or opening the macro manager stops recording.

Record typing, paste, deletion, caret/selection movements and transformations
that produce editing transactions. Playback uses offsets relative to the main
caret at each step. It repeats edits, not semantic commands such as “go to the
end of any line.” It excludes file writes, pickers, project changes, library
synchronization, undo/redo and operating-system actions. Recordings are bound to
one document; clicking/focusing another pane cannot append edits from it.

Playback validates every step in a separate immutable state before applying one
undoable edit. A movement or deletion that does not fit the destination rejects
the entire playback. No text changes on a later-step failure. Saved macros are
bounded to 100 records, 500 steps, 1 Mi inserted characters per recording and
10 Mi output characters per playback. A failed storage write reports the error;
the stopped recording remains in the manager for retrying with Rename.

## Named projects

Projects in the app bar/File menu opens a manager. Save workspace as project
captures the current documents and settings; New empty project starts with one
Markdown scratch document. Switch between named projects and the original Loose
workspace. The manager also renames/deletes inactive projects and adds/removes
folder handles. Deletion explicitly confirms removal of its stored workspace,
including unsaved text, and never deletes disk files or library notes.

Each project remembers open documents (including unsaved contents, file handles,
linked notes, selections, bookmarks and scroll), focused/split panes, language,
indentation, wrapping, preview visibility and preferred width. Text zoom and the shared snippets,
macro library, recent folders and replacement backups remain global.

Switching saves current recovery first, freezes editing, commits the previous
snapshot and selected target session/folder in one transaction, then reloads the
editor. A failed save or switch keeps the current editor open and leaves the
target intact. Undo history is in memory and restarts on a project switch/reload;
source text/settings are durable. No project operation silently writes a file.

A project groups up to 20 folders. The Project folder selector chooses one active
folder for Files, Quick Open, search and replacements; searches do not silently
span every grouped folder. Open folder adds/selects a root in the active project.
Closing the folder hides its root without removing it from the project. Removing
a folder retains already-open documents. Folder permissions are checked without
prompting on restore; Reconnect explicitly requests access. A denial keeps all
project documents and offers reconnection. Duplicate folder handles are detected
by identity, and folders with the same display name can still be distinct.

Keep at most 30 named projects with unique names up to 80 characters, 1,000
documents and 100 Mi source characters per project. Existing loose recovery is
preserved when the project catalog is first created. Unsupported catalog/session
versions and quota failures are reported without replacing existing recovery.

## Verification

Pure tests cover safe preview models, schemes, limits, snippet validation and
persistence, text/CSV/JSON fidelity, macro preflight and atomic project storage.
The roadmap browser suite checks live preview, actual pointer dragging, keyboard
resizing, per-project width restoration and narrow/split layout, placeholder editing,
template isolation, transform undo/errors, saved macro playback/undo, grouped
folders, project switching/rollback, browser restart and revoked permissions.
Native Mac/Windows picker and permission prompts remain hardware release checks.
