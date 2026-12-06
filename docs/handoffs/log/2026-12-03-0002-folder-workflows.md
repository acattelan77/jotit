# 2026-12-03 — Folder workflows and text tools

Agent/session: Codex

## What I did

Extended the existing draft PR branch with the accepted next workflows:
folder navigation/search, independent split panes, read-only comparisons,
undoable text tools, and reviewed multi-file replacement with persisted originals.
Version is 1.7.0. Mac/Windows native-dialog checks remain explicit release work;
this environment is Linux and cannot establish those platform outcomes.

Folder scans run in a locally bundled cancellable worker, with exclusions,
filename filtering, progress/results caps and a no-progress watchdog. Replacement
previews offer per-file selection, excerpts and full diffs. The original bytes
are persisted before any write, while small separate progress records track
each file; backup bytes are not repeatedly rewritten for every status update.

The focused split pane owns toolbar actions and saves. Both document assignments
restore with the session. Text tools edit buffers through one isolated history
transaction. JSON formatting preserves source number literals and duplicate keys.

## Why

The user accepted the prioritized follow-up list. See
[ADR-0012](../../decisions/0012-folder-search-and-replacement-recovery.md) and
[folder specification](../../specs/folder-workspace.md) for the architecture,
limits and recovery semantics. The database upgrades from v1 to v2 without
replacing existing stores. Session fields are additive; no note-library migration.

## Verified

- 147 Node tests cover the existing editor plus regex/literal matching and
  replacements, Unicode offsets, file filters/exclusions, preview bounds,
  whole-batch preflight, backup-write failures, partial writes, cancellation,
  recovery conflicts, immutable original bytes/progress, text tools and v1 upgrade.
- Both headless Chrome for Testing 159 extension suites pass. New UI flows cover
  lazy folder navigation, worker search/cancellation, result navigation,
  replacement preview/full diff, selected files, dirty buffers, stale previews,
  injected disk failure, browser-page reload before partial recovery, split
  focus/save/restore, read-only comparison and undoable/invalid-JSON tools.
- Light/dark and narrow layouts inspected; suites assert no HTTP requests or
  console/page/CSP errors. The source checkout and extracted runtime ZIP are
  checked using `JOTIT_EXTENSION_PATH`.
- Native dialogs are substituted with real origin-private directory/file handles.
  This verifies browser handle/worker/storage behavior, not OS picker UI.

## Docs updated

ADR/index, architecture, glossary, roadmap, workspace/folder specs, README,
privacy policy and release checklist. The committed build now includes a
separate folder worker and updated third party notices.

## Left for next time

- Real Mac/Windows filesystem picker, cross-restart permission, IME,
  accessibility and hardware shortcut validation before store publication.
- Macros, additional encodings, full `.gitignore` parsing, and filesystem
  watchers remain out of scope. Refresh discovers directory changes.
- Multi-file writes are not atomic against native applications. Recovery refuses
  later disk changes instead of overwriting them. Backups depend on browser
  storage and remain local until explicitly deleted after restoration or storage
  is cleared/uninstalled.
