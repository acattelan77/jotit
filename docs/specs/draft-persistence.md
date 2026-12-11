# Spec: Draft Persistence

## Purpose

The user should never lose in-progress note text to a closed panel, browser
restart, or accidental navigation. Autosave is unrelated to *disk* export
(see [export-and-save.md](export-and-save.md), which is a separate, explicit
action) — but since
[ADR-0007](../decisions/0007-autosave-to-library.md), autosave *is* what
keeps the [note library](note-library.md) up to date. Linked workspace notes
also update it under [ADR-0018](../decisions/0018-edit-the-same-note-in-the-workspace.md).

## Behavior

- Every edit to the note (title, date, editor content) triggers
  `debouncedSaveDraft()` — a 300ms debounce, not instant — before writing to
  `chrome.storage.local["noteDraft"]`. Storage Promise wrappers and the
  cancellable debounce live in `panel/storage.mjs`. The same call
  (`saveDraft()`/`sidepanel.js`) also syncs the note library if the note has
  real content or already has a library ID — see [note-library.md](note-library.md).
  A library failure still permits a draft fallback, except a conflicting edit
  must preserve both stored copies. Synchronization and locking are documented
  in [architecture.md](../architecture.md#full-tab-text-workspace).
- The draft shape is documented in
  [`../architecture.md`](../architecture.md#note-draft--chromestoragelocalnotedraft).
  It stores the **Markdown** source directly from CodeMirror.
- On panel load (`init()`), the last saved draft is restored: title, date,
  editor content, visited-page history, and caret position (`cursorOffset`)
  if the editor previously had focus (`editorFocused`).
- Draft save failures are reported via `reportError`, not silently swallowed
  — but they don't block the user from continuing to type (autosave failure
  isn't fatal to the editing session, only to that one persistence attempt).
- Successful autosaves show no toast or status text. Explicit exports retain
  their confirmations, and errors remain visible.
- **New note** (`handleClear`) clears the draft and resets the editor to an
  empty state, with no confirmation prompt. This used to be a destructive,
  un-undoable action and had a confirm dialog to match; since
  [ADR-0007](../decisions/0007-autosave-to-library.md), the note being
  cleared is already saved in the [note library](note-library.md) (one
  final synchronous flush right before clearing, see
  `flushLibrarySync()`), so nothing is actually lost and the confirmation
  was removed along with the risk it existed to guard against.
- The linked workspace updates this draft only while its library ID matches.
  Reopening the sidebar restores the latest synchronized body. Live remote
  edits are adopted when there is no divergent local edit; conflicts retain
  the current text and report an error. A failed flush leaves the current
  note open instead of clearing it or switching to another note.
- Explicitly deleting the active library note clears its matching draft and live
  note state after draining queued saves. Deletion failures and unrelated drafts
  are handled as specified in [Library deletion](note-library.md#deleting).

## Non-goals

- No version history / undo-beyond-clear. Only one draft slot exists at a
  time; starting a new note overwrites it.
- No cross-device sync — `chrome.storage.local` is local to the Chrome
  profile on that machine.

## Tab browsing behavior

- The draft is one active note, not one note per browser tab. Opening the
  side panel and collecting material across multiple tabs should keep the
  same editor content and title.
- The active tab can still contribute source context: `pageHistory` is
  persisted in the draft and later feeds `pages_visited` during export.

## Edge cases to preserve

- Draft restore must not clobber an edit from another surface. Linked note
  writes use a shared lock and body baseline; conflicting local edits remain
  available for explicit resolution. See the architecture link above.
- Caret restore (`restoreCaretOffset`) must degrade gracefully if the saved
  `cursorOffset` no longer maps to valid content (e.g. content changed
  externally) — don't throw, just fall back to no restore.
