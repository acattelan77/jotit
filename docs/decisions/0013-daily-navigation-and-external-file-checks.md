# 0013. Local navigation metadata and explicit disk reloads

Status: Accepted
Date: 2026-12-03
Extends: [0011](0011-codemirror-workspace.md), [0012](0012-folder-search-and-replacement-recovery.md)

## Context

The requested daily workflows are Quick Open, commands, bookmarks, recent
folders and detection of external file edits. The user cannot perform native
Mac validation now; implementation and automated verification should proceed
while real-device release checks remain pending.

## Decision

- Use one accessible keyboard palette for open documents, filename searches,
  commands, recent folders and bookmarks. Quick Open requests a bounded
  filename-only worker index; it does not read file contents or request access
  automatically. Cancel/root/refresh/exclusion changes invalidate work and cache.
- Keep actions in an editor-local registry. Invoking a selected command closes
  the palette and runs synchronously in the original click/Enter activation so
  native pickers retain their permission context. Existing panel shortcuts do
  not change. Editor-local Mod+P and Mod+Shift+P expose navigation/commands.
- Persist at most ten recent folder handles in the existing `state` store,
  deduplicated by handle identity, not name. Opening a recent folder explicitly
  asks for read permission if needed. Forgetting history leaves files and the
  selected folder/session untouched. No database version upgrade is needed.
- Store per-document bookmark offsets in the recovery session. A CodeMirror
  field maps positions through edits, normalizes to line starts and deduplicates.
  Bookmarks are metadata; they never modify a file or mark it dirty. F2/Shift+F2
  navigate and Mod+F2 toggles; visible controls remain available.
- Read-check only the two visible backing files on focus, visible startup and
  ten-second intervals, plus explicit Check disk. Skip while hidden or performing
  file operations. Only `queryPermission` is automatic. Compare actual bytes,
  and discard observations superseded by Save/Save as/reload.
- Never silently reload. Offer read-only editor/disk snapshots, explicit Reload,
  or Keep editing. Dismissing an observation never advances the saved baseline:
  ordinary Save must still refuse an external conflict.
- Before replacing a dirty buffer, persist its current text and bookmarks as a
  separate scratch recovery document. If preservation fails, cancel reload.
  Disk reads never modify the backing file. Missing/revoked/oversized/binary or
  unsupported disk content leaves the existing buffer intact.

## Consequences

The extension remains offline and requests no additional manifest permissions.
Palette keys may still conflict with hardware/browser shortcuts, so native Mac
checks remain pending and toolbar alternatives are provided. Polling is bounded
to visible files but may read up to 20 MiB per interval; background tabs do not
poll. This is observation rather than an OS filesystem watcher and cannot
eliminate races with native applications. File saves retain their independent
byte conflict check.

History/bookmark recovery depends on extension storage. A preserved local-edit
copy is an independent document, not a disk backup. Read-only comparisons are
snapshots; a later disk edit requires another check/compare.
