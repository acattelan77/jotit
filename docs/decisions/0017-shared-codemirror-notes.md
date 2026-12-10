# 0017. Share the CodeMirror editor between notes and the workspace

Status: Accepted
Date: 2026-12-07
Amends: [0001](0001-static-unbundled-extension.md), [0003](0003-hand-rolled-markdown-conversion.md), [0011](0011-codemirror-workspace.md), [0016](0016-shared-generated-material-theme.md)

## Context

The panel and workspace shared visual tokens but used different editing
components. Users need the workspace's editing surface and formatting
commands when taking a quick note beside a web page.

## Decision

- Use CodeMirror in both surfaces. Share the editor theme, core editing
  configuration, Markdown formatting commands and toolbar. Produce a compact
  panel bundle alongside the workspace bundle. The panel controller and its
  feature modules continue to load as native modules.
- Use the Markdown source as the note body in the editor, draft and library.
  Existing records already store Markdown. The panel keeps its note metadata,
  page capture, library autosave and explicit Markdown export.
- Keep the workspace and its recovery session independent. The active
  document's extension controls availability of the Markdown toolbar.
  Workspace copies, when requested, remain independent documents.
  [ADR-0018](0018-edit-the-same-note-in-the-workspace.md) supersedes this for
  the sidebar's Editor action, which continues the same library note.

## Consequences

Formatting participates in CodeMirror undo in both surfaces. Markdown syntax
is visible while writing. The panel opens directly into the draft and can use
its note commands without opening the workspace or explorer. Both editor
bundles ship offline under the existing CodeMirror style nonce. Build both
after changing shared editor code.
