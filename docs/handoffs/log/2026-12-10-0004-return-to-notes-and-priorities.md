# 2026-12-10 — Return to Notes and agreed feature priorities

Agent/session: Codex

## What I did

- Changed Notes from opening a standalone page to opening the docked sidebar
  in the editor's window. Recovery and linked-note synchronization complete
  before requesting sidebar restoration. The editor closes its own tab only
  after acknowledgement and another successful recovery save.
- Added failure handling that keeps the editor open for save, synchronization,
  sidebar-open and acknowledgement errors. See
  [ADR-0020](../../decisions/0020-return-to-notes-sidebar.md).
- Removed the Saved locally message and unused ambient-toast styling/state.
  Autosave continues; explicit export confirmations and errors remain.
- Compared current editor capabilities with official Sublime Text and Notepad++
  documentation. Recorded the user's approved priorities, including their
  requested richer text tools, in the roadmap. These are future feature work,
  not implemented by this fix. Removed the stale proposed syntax-highlighting
  item because CodeMirror already provides it.
- Rebuilt the editor and local installation package.

## Verified

- `npm ci`, `npm run build`, all 184 unit tests and `git diff --check` pass.
- Six new navigation tests cover user-gesture ordering, ready acknowledgement,
  delayed startup, persistence failure, denied opening and timeout.
- All four Chromium suites pass against the updated extracted package. The
  editor suite checks a just-typed linked note, a different active draft,
  failure recovery, real editor-tab removal and absence of autosave text.
- The harness emulates the docked context and native `sidePanel.open`; runtime
  messaging, note/draft persistence and `tabs.remove` remain real. Native Mac
  sidebar opening still requires the existing native UI check.
- Inspected `artifacts/sidebar-return.png`: the requested note and latest edit
  are restored, with no Saved locally text. ZIP integrity and equality with
  all 35 working-tree runtime files pass.

## Docs updated

Architecture, ADR-0020 and its index/backlink, workspace and draft specs,
unreleased changelog, README, design system, release checklist and roadmap.

## Left for next time

Changes are uncommitted at version 1.12.0. The updated candidate is
`artifacts/jot-it-1.12.0-local.zip`; the matching extracted folder is
`artifacts/jot-it-1.12.0/`. The published release and official ZIP are unchanged.
No installed browser profile was modified. `editor/notes-navigation.mjs` is
bundled into the workspace; it is not a new native runtime file.
