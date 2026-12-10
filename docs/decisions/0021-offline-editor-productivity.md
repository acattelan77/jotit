# 0021. Offline editor productivity features

Status: Accepted
Date: 2026-12-10
Amends: [0003](0003-hand-rolled-markdown-conversion.md), [0011](0011-codemirror-workspace.md)

Preview sizing and its optional recovery field are added by
[0023](0023-preview-width-and-new-file-controls.md).

## Context

The product owner authorized implementation of the five agreed priorities:
Markdown preview, snippets/templates, richer text tools, editing macros and
named projects, in that order. All must retain local-first behavior and the
existing file/recovery safeguards.

## Decision

- Render preview from the existing CodeMirror Markdown parser into a fixed
  DOM model. Never insert source HTML. Validate link schemes, show remote
  images as placeholders and allow only inline raster-image data. Bound
  preview size and complexity. The legacy regex converter remains for its
  existing uses; preview does not extend it.
- Use existing CodeMirror snippet support for editable placeholders. Save
  user snippets, templates and editing macros locally in the editor store.
  Validate record sizes and types; import no executable code.
- Extend pure, undoable text transformations. Invalid input must fail before
  changing any selected range. File writes remain explicit.
- Record bounded editing transactions, excluding file/project operations.
  Preflight playback in an immutable editor state and apply one undoable edit.
- Store named project snapshots alongside the existing editor state, including
  documents/settings and selected folder handles. Switch only after durable
  recovery and keep the prior workspace intact on failure. No switch writes
  a backing file or grants new folder permissions.

## Consequences

No framework, remote service, plugin execution or new package dependency is
needed. New source modules are bundled with the workspace. Native file-picker
permissions still apply. Macros replay bounded caret-relative editing steps,
not operating-system actions. Feature behavior belongs in the productivity spec;
storage shapes and module ownership belong in architecture.md.

Project snapshots use separate keys in the existing `state` object store, so no
schema upgrade is needed. The active runtime session remains available to the
launcher. Switching commits all affected records in one transaction then reloads
the editor; this resets in-memory undo histories and avoids carrying live
pane/search state between projects. The small shared validation module ships
under `lib/` because the native storage adapter also imports it from the panel.
