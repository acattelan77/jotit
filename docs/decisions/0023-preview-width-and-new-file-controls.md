# 0023. Remember preview width and choose new-file types in File

Status: Accepted
Date: 2026-12-10
Amends: [0021](0021-offline-editor-productivity.md), [0022](0022-writing-first-layout.md)

## Context

The owner requested a draggable Markdown-preview divider, an explicit file-type
choice when creating files, and removal of duplicated New/Open buttons. Library
should move into File and be called Open library. Writing first's explicit
navigation buttons therefore need a limited placement revision.

## Decision

- Keep the existing source panes together; resize that group against preview.
  The presentation controller owns pointer capture, keyboard resizing, accessible
  separator state and responsive bounds. Use the existing style nonce for a
  local stylesheet and change its CSSOM variables; do not weaken the CSP.
- Add optional `previewSplit` to version-1 recovery snapshots, including each
  project's snapshot. It represents the source group's proportion, defaults to
  0.5 for older/invalid data, and is clamped to 0.2–0.8. No database migration or
  storage key is needed. Persist on completed user resizing, using the existing
  ordered recovery writer. Viewport constraints do not overwrite the preference.
- File → New file opens a native dialog for name and supported type, defaulting
  to Markdown. The chosen type supplies extension and initial language; creation
  stays an unsaved scratch until explicit Save/Save as. Naming/type helpers live
  in the existing document module. Templates and incoming notes retain their
  established language; implicit empty workspaces remain Markdown.
- Supersede only ADR-0022's workspace New/Open/Library navigation placement:
  put New file, Open file and Open library directly in File; remove their
  duplicate navigation buttons. Keep sidebar navigation and footer save actions.

## Consequences

Source text, note identity and file bytes are unaffected by preview layout.
Widths are remembered separately for loose and named workspaces. Narrow screens
keep stacked source/preview and hide the horizontal divider. Minimum pane widths
can constrain the preferred ratio when the explorer or split view is visible.
Creating a file takes one explicit dialog step; this makes the selected type
visible before creation. No dependency, permission, external call or new data
store is added. Remaining behavior belongs in the editor specs.
