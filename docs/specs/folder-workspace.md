# Spec: Folder workflows and text tools

## Folder browsing

Open folder asks the user to select a directory with read access and remembers
the handle. A collapsible file list loads directories only when opened. Refresh
reloads the root and discards expanded directory caches. Close folder removes
the remembered selection without deleting files or closing document tabs.
On restart, reconnect is explicit when permission is missing.

Filter filenames matches a case-insensitive substring of the relative path.
Directories stay visible so matching children can be expanded. Excluded folders
is a comma-separated list of exact directory names, matched at any depth.
Defaults: `.git,node_modules,.venv,venv,dist,build,coverage`. These are directory
exclusions, not `.gitignore` rules. Clicking a file reuses its open document;
clicking a result also selects the matching text at its line/column.

## Search and cancellation

Find supports literal text and JavaScript regex, optional case sensitivity, the
filename filter, and the same exclusions. Results show relative path, line,
column and a snippet. A worker performs all regex execution so a slow regex
cannot freeze the editor. Cancel terminates it immediately. Starting another
search/changing inputs discards the old job; only the current job can render.

Traversal is bounded to 10,000 entries, depth 32, 100 MiB of file reads and
10 MiB per file. Display at most 2,000 matches and count all searched matches.
Invalid UTF-8, binary, mixed line endings and oversized files are skipped.
Progress includes searched/matched/skipped counts; scan truncation is visible.
The worker is stopped after eight seconds without progress and can be retried
with a narrower query. No background scan starts when the folder is restored.

## Replacement preview and Apply

Preview replacements reads disk contents, not unsaved editor buffers. Literal
replacement treats dollar signs literally; regex replacement supports JavaScript
capture substitutions. No files change while searching/previewing.

The modal lists each changed file with a checkbox, match count, before/after
excerpts and View full diff. The full diff shows the complete old/new text read
only. Narrow the filter if traversal was truncated: a partial scan cannot be
applied. Preview limits: 500 changed files and 25 MiB combined old/new bytes;
replacement output must still fit the 10 MiB file limit.

Apply selected changes requests write permission, checks every target against
its preview bytes and refuses any target with unsaved editor changes. A failure
in that preflight or in saving the original-byte journal writes no files. The
editor is temporarily read-only during application so a user cannot introduce
an unsaved buffer after preflight. Each file is checked again immediately before
writing. Successful changes update clean open buffers and their saved baseline.
Stop after this file stops between writes; disk/storage errors stop immediately.
Neither situation claims all selected files were updated.

## Recover replacements

The toolbar exposes recovery even when no folder is open. Each batch shows its
date, folder, count and status. Restore originals requests access to that batch's
folder and checks all affected files before restoring any. It refuses to overwrite
unsaved open buffers or disk contents that changed after replacement. Files already
equal to the original bytes are left alone. Pending, unwritten targets are not
restored. Partial/uncertain writes remain recoverable using the before/after bytes
and the durable per-file write intent. Restored backups can be deleted explicitly;
deleting a restored backup does not delete or modify any backing file.

Recovery survives editor/browser restart while extension storage remains intact.
No browser API makes a multi-file edit atomic or prevents a native application
from writing between a comparison and a commit. Later edits must be reconciled
manually instead of being overwritten by automatic recovery.

## Split editing and comparison

Split view opens a second editor pane for another document. Right pane chooses
which document it shows. Selecting a document already in the other pane focuses
that pane; a document never has competing editable views. The focused pane owns
Save, search, language, indentation, wrapping and text tools. Both panes retain
independent history/selection/scroll and restore their document assignment after
reload. Closing a pane keeps its document open. Narrow windows stack panes.

Compare lets the user choose two open buffers, including unsaved edits, and
highlights additions/removals/changes in read-only snapshots. It does not merge,
write files or refresh snapshots in the background. Close comparison returns to
the editable panes. The diff library has a bounded computation budget and may
group large changes approximately.

## Text tools

Apply tool operates on the focused document's selections, or the whole document
if none are selected. Sort lines, Remove duplicate lines and Trim trailing
whitespace expand selections to whole intersecting lines. Sort is lexical;
deduplication is stable and case sensitive; trimming removes spaces/tabs at line
ends. UPPERCASE/lowercase affect exact selected ranges. JSON formatting validates
each selected JSON value and leaves all text unchanged if any is invalid.
Formatting preserves original numeric/string tokens and duplicate keys. Each
tool action is a single undoable edit and preserves the final newline choice.
Disk files change only through an explicit save or confirmed replacement batch.

## Validation

The folder unit suite covers regex/literal matching and replacements, Unicode
offsets, directory filtering, preview limits, byte fidelity, preflight/storage
failures, partial application, cancellation/recovery, external recovery conflicts,
text tools and v1-to-v2 storage upgrade. The browser suite uses real browser
directory/file handles in origin-private storage, a local search worker, and
injected API failures to exercise the UI. Native Mac/Windows picker and permission
dialogs, actual filesystem roots and hardware shortcuts remain platform release
checks; a Linux browser test does not establish those outcomes.


## Project folder groups

Named projects retain groups of roots, with one selected root for folder tools.
Switching/closing roots cancels prior search/index/tree work. See
[editor-productivity.md](editor-productivity.md#named-projects) for group selection,
permission restoration and project storage behavior. The expanded transformation
set is documented in that spec's richer text tools section.
