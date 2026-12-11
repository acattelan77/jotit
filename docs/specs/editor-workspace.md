# Spec: Text editor workspace

## Opening and document ownership

The sidebar header provides an **Open editor** icon button.
Pending page selections also offer **Open in editor**. Opening the editor
activates the existing workspace or creates `editor.html` in a Chrome tab.
A second manually opened workspace offers **Go to editor**. **Notes** opens
the docked sidebar in the same window and closes the editor tab after recovery
and sidebar restoration succeed. The active linked note is restored there with
its latest body and caret; an ordinary file leaves the existing sidebar draft
selected. Other workspace documents remain in recovery for the next editor
opening. Failed saving, synchronization or sidebar opening keeps the editor
open with an error. It never opens a standalone Notes tab as a fallback.
**File → Open library** opens a searchable list of the same saved notes,
without another page. Search covers titles, bodies and source pages. Pinned
notes appear first, then recently updated notes. Selecting one opens or reuses
its linked Markdown document without replacing other open text. Empty and
unavailable libraries display a message in that list.

Editor opens the current Markdown body, without export frontmatter, as the same
library note in a `.md` document. The sidebar closes only after the editor has
persisted that note. Further body edits synchronize to the library and matching
sidebar draft; another active draft is left untouched. Reopening the same note
activates its existing workspace document. A failed launch leaves the sidebar
open. Concurrent divergent edits report a conflict and preserve local text.
Open in editor copies exactly the offered page
selection into an independent scratch `.md` document. Incoming text survives a closed
workspace and are acknowledged only after their recovery session is stored.
Selection → note copies selected text to a new note-library entry; it does not
replace the active note or mutate the source file. Selection copies are not linked.

## Editing

Each document tab retains its own undo history, selections, and scroll while
the workspace is open. The editor supports line numbers, folding, multiple and
rectangular selections, bracket matching/closing, autocomplete, regex search
and replace, go to line, wrapping, and tabs/2/4-space indentation settings.
Markdown and plain text use an adjustable centered writing page; bounded pages
soft-wrap without changing the saved per-document wrap preference. Width controls
and Full width behavior are specified in
[Writing width](editor-interface.md#writing-width).
**File → New file…** opens a dialog with File type and File name. Markdown
(`.md`) is selected initially; plain text (`.txt`), JSON, the supported code/data
languages, CSV and TSV are also offered. Changing type updates the suggested
extension and initial language. Create opens a blank unsaved document; Cancel
or Escape leaves the workspace unchanged. Names reject path separators/reserved
characters and are limited to 180 characters including the extension. Missing
selected extensions are appended, without duplicating matching suffixes.
Suggested Untitled names avoid existing tab names. Explicit Save/Save as writes
the file; no disk file is created by the dialog. Implicit empty workspaces and
the sidebar still default to Markdown. Templates keep their selected language.
Existing files
use filename-based language detection; the language selector overrides it.
Plain text and Markdown use Roboto. Code and data modes use the system
monospace stack. Typography follows the selected language in each pane.
Languages: plain text, Markdown, JavaScript, TypeScript, JSON, HTML, CSS, XML,
Python, SQL, YAML, Shell (Bash), C/C++, Java, PHP, Go, Rust, TOML,
INI/Properties and Dockerfile (see
[ADR-0015](../decisions/0015-additional-editor-languages.md)). Extensionless
files are detected by name (`Dockerfile`). Fenced code blocks in Markdown are
coloured when their tag names one of these languages, its file extension or an
alias (`js`, `bash`, `c++`, `golang`, ...); other tags stay plain. Autocomplete quality depends on the selected language;
there are no language servers or project-wide semantic services.

Document tabs support arrow keys, Home, and End. Editor-local CodeMirror
shortcuts include Mod+S, Mod+F, and undo/redo; the File menu exposes save and
the toolbar exposes search. Application-wide note shortcuts are unchanged.

## Files and explicit saves

Open file uses the file picker when available; the input-file fallback opens
an independent copy. Opening an already-open handle activates its document.
Open files up to 10 MiB, decode UTF-8 strictly, preserve BOM and uniform
LF/CRLF endings, and do not trim whitespace or add a final newline. Reject
binary NUL content, invalid UTF-8, mixed line endings, and legacy CR endings.
Typing and pasted text follow the document's line-ending convention on save.

Save writes to the backing handle or asks for a filename for scratch documents.
Save as chooses a destination. Query/request write access from the user action;
denied/revoked access, a missing/deleted file, and write failures leave changes
in the editor and display an error. Cancellation changes nothing.

Before writing a backing file, compare its bytes to the last opened/saved
baseline. If changed externally, refuse the write and suggest Save as or
reopening the disk version. Saving to another open document's handle is refused.
Only a completed write updates the saved baseline. Edits made during the write
remain dirty. Download fallback explicitly saves a copy and never labels the
document connected to that downloaded file.

## Recovery and closing

Persist document text, baseline, handle, language, indentation, wrapping,
selection, scroll, tab order, and active tab to IndexedDB after a 200ms debounce.
Also attempt persistence on page hiding. Session restores do not require file
permission; a later disk save may need renewed permission. Undo history is
retained on tab switching but is not restored after browser reload.

Routine file-save and recovery labels are omitted from the footer. Dirty tab
indicators and explicit Save feedback still distinguish file writes. Storage
failure displays a persistent error and leaves live documents usable. Startup
storage/format failure must not overwrite the old session with a blank one.
An unload prompt is requested while recovery writes are pending or have failed;
Chrome may suppress it without prior user interaction. Sudden process shutdown
can still lose edits newer than the last completed recovery write.

Closing a scratch document with content or a file with unsaved changes asks
whether to keep it open or discard it, including a file edited down to empty. Discard explicitly removes its recovery copy. Closing
never deletes the original file. Failed session writes keep the document open.
An empty workspace creates a new scratch document.

## Validation

Folder navigation/search, journaled replacements, split panes, comparison and
text tools extend this editor; see [folder-workspace.md](folder-workspace.md).

`npm test` covers byte fidelity, external conflicts, failed writes, edits during
saving, permission denial, session persistence and write ordering.
`npm run test:browser` checks the unpacked extension with Chromium, using real
FileSystemFileHandles in origin-private storage in place of OS picker dialogs.
It also checks note copying, tab switching, undo, syntax, search, restore,
single-workspace locking, close confirmation, CSP, offline requests, and
responsive layouts. Actual OS pickers, permission prompts across browser
restarts, hardware international input, screen readers, and macOS/Windows
shortcut conflicts require release testing on those platforms.


## Productivity and projects

The full editor adds live Markdown preview, local snippets/templates, richer
undoable transformations, bounded editing macros and named projects. See
[editor-productivity.md](editor-productivity.md) for behavior and limits. These
features preserve source text and retain the explicit file-save model above.
Project switching saves recovery and reloads the editor; each project retains
its documents/settings, while undo history restarts.
