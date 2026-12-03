# Spec: Daily editor navigation and external changes

## Quick Open and commands

Quick Open shows open documents immediately and lists filenames from the chosen
folder using a separate cancellable worker. Respect current folder exclusions,
depth 32 and 10,000-entry bounds; indicate a truncated index. File bytes are not
read until a result is opened. Cache the index until folder/Refresh/exclusion
changes. An eight-second no-progress timeout stops slow indexing.

Match case-insensitive filename/path subsequences, prefer exact basenames and
prefixes, and show at most 80 ranked results. Open documents are listed first
on an empty query. Selecting an existing file activates its document rather
than duplicating it. Escape cancels pending indexing and restores editor focus.

Commands exposes file actions, navigation, search, folder refresh/reconnect,
split/comparison, text tools, bookmarks, disk checks and recovery. Execution
retains the original user activation for native picker actions. The shared
dialog supports Arrow Up/Down, Enter, Escape, combobox/listbox semantics and
visible selection. A palette may open another palette without a stale close
event canceling the new one.

The focused editor binds Mod+P to Quick Open and Mod+Shift+P to Commands. These
are editor-local controls, not new global Chrome commands. Toolbar buttons
provide the same features when OS/browser shortcuts intercept a key.

## Recent folders

Keep ten most recently selected folders locally, identified with `isSameEntry`.
Distinct folders with identical names remain distinct entries. Store their
handles, exclusion setting, stable history ID and last-opened timestamp.
Opening a recent entry checks/requests read access from the explicit selection.
Denied access keeps the current folder and documents intact. Closing the folder
does not clear history; Forget recent folders does not close the selected folder
or delete files. A plain session restore does not change history order.

## Bookmarks

Bookmark line and the bookmark gutter toggle the current line. Bookmarks lists
marks across open documents with filename, line and excerpt. Selecting one
activates its document and scrolls to the line. F2/Shift+F2 wrap forward/backward
within the focused document; Mod+F2 toggles the line.

Bookmark offsets map through text edits and normalize to unique line starts.
Inserting lines before a mark follows its original text. Deleting its anchor
clamps to the surviving nearby line. Positions are restored from local recovery
and bounded to the restored document. Toggling a bookmark changes neither file
contents nor the file's dirty flag. Bookmarks in a dirty-reload recovery copy
remain available in that copy.

## External file checks

Check backing bytes on visible startup, focus and every ten seconds while the
workspace is visible and idle. Check disk explicitly refreshes observations for
the live panes. Never prompt for access automatically. Missing read permission
shows Allow file access, requiring a click; denied access preserves the buffer.

A disk change offers Compare with disk, Reload from disk, or Keep editing.
Comparisons are read-only snapshots and keep local contents untouched. A clean
reload updates the buffer/baseline without adding a copy. A dirty reload is
labeled Keep edits & reload and first persists a new independent `(local edits)`
document. A failed recovery write cancels reload with the original buffer open.
After successful preservation, load the latest validated disk bytes, preserve
encoding/line-ending metadata and reset that document's undo history. Reading
or reloading never writes to the original file.

Keep editing dismisses the currently observed version while it remains monitored;
another disk version or explicit Check disk shows it again. It never advances
the saved baseline or permits silent overwrite on Save. Save as remains available
to preserve both versions. Missing files, binary/invalid UTF-8/mixed line endings,
over-limit files and read failures are reported without changing local contents.

Only visible documents are monitored; other open files are checked when activated.
Checks in flight are ignored after a concurrent save/handle/baseline change. The
normal save conflict check remains the final guard against external writes.

## Verification without user testing

The daily-workflow browser suite runs real keyboard actions, user-activation
assertions for picker commands, native origin-private handles, worker cancellation,
local recovery copies, failed persistence, denied permissions, missing/binary
files, and an actual browser shutdown/relaunch using the same profile. It also
checks light/dark/narrow layouts, no HTTP requests and no page/CSP errors.

This verifies the extension here without asking the user to test now. Actual
Mac/Windows filesystem dialogs, hardware conflicts, IME and assistive technology
remain documented release checks. Automated origin-private handles do not
establish native filesystem permission persistence on those operating systems.
