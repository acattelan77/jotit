# 0012. Folder search in a worker and journaled replacement batches

Status: Accepted
Date: 2026-12-03
Extends: [0011](0011-codemirror-workspace.md)

## Context

The next requested workflows are folder navigation/search, side-by-side editing,
comparison, text tools, and replacement across files. File reads must remain
inside the folder the user chooses. Unbounded regular expressions can block a
JavaScript thread; writes spanning several files cannot be atomic in the File
System Access API.

## Decision

- Remember one user-selected folder handle. Browse directories lazily, with
  explicit refresh, a path substring filter, and editable excluded directory
  names. Reconnect requests renewed access only from a user click.
- Run recursive search/preview in a locally bundled dedicated worker. Cancel
  terminates the worker, including a pathological regex. A watchdog stops work
  after eight seconds without progress. Bound traversal, results and preview
  memory; never apply an incomplete traversal's replacement preview.
- Generate immutable before/after byte snapshots and per-file checkboxes before
  writing. Show excerpts and a full read-only diff for every proposed file.
  Request folder write permission from the explicit Apply action.
- Preflight all selected files, refuse unsaved open buffers and changed disk
  contents, and store the whole original-byte recovery batch before writing.
  Persist per-file write intent before each write and completion after it.
  Stop on the first failure or between files when canceled. Original contents
  remain recoverable after partial writes, storage errors, or browser closure.
- Restore originals only if current disk bytes still match the replacement
  snapshot (or are already original). Never overwrite a later external edit.
  Backups remain in IndexedDB until the user deletes a restored backup or
  clears/uninstalls extension storage.
- Upgrade the editor database to version 2, retaining the existing stores/data
  and adding `batches` plus `batchProgress`. Immutable bytes are stored once;
  progress updates do not repeatedly rewrite those backups. Session version remains 1 with additive pane fields.
- Keep at most one live editor view per document. Two panes can edit different
  documents; focus determines the toolbar's target. Comparison uses read-only
  snapshots with CodeMirror MergeView and bounded diff computation. Plain text
  tools are undoable buffer edits, not implicit disk writes. JSON formatting
  preserves token spellings, including large numeric literals and duplicate keys.

## Consequences

The extension remains offline and requests no additional manifest permissions.
Search is cancellable independently of editing. Recovery data uses extra local
storage; quota failures must stop replacement before any unjournaled write.
Permissions can be revoked between operations and native programs can race a
byte comparison; the browser provides no cross-application compare-and-swap or
multi-file transaction. Recovery does not silently roll back files when another
program has changed them.

Excluded folders are explicit names, not a full `.gitignore` implementation.
Search uses JavaScript regular expressions and replacement capture syntax.
Comparison highlights are approximate when its diff budget is exhausted.
Folder changes are discovered by Refresh rather than filesystem watchers.
