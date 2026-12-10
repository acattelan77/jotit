# 0019. Direct note commands and Library access in the editor

Status: Accepted (placement superseded by [0022](0022-writing-first-layout.md))
Date: 2026-12-10
Amends: [0010](0010-remembered-save-folder.md), [0016](0016-shared-generated-material-theme.md)

## Context

The product owner requested removing the sidebar destination/version footer,
exposing six note commands alongside the brand, and opening Library directly
from the full editor.

## Decision

- ~~Replace the sidebar menu and labeled Editor button with one row of icons:
  New note, Library, Open editor, Save, Save as, and Detach panel (Reattach
  when detached). Show command labels on hover and keyboard focus.~~
  Placement superseded by ADR-0022; navigation and file actions are separate.
- ~~Remove the footer, including its folder controls and version display.~~
  ADR-0022 adds a file-action footer without folder controls or version text.
  Preserve already remembered handles and their Save behavior; removal of
  controls does not silently reset an existing destination. Save as remains
  the destination chooser for individual exports. Add no hidden gestures.
- ~~Place Library between the editor folder button and File menu.~~ ADR-0022
  moves it into labeled navigation. Reuse its
  navigation palette to search note titles, bodies and source pages. Open or
  reuse the linked Markdown document from ADR-0018 with the same helper used
  by incoming sidebar notes.
- Version metadata remains in the manifest and package file. Remove the
  obsolete requirement to synchronize a visible sidebar version string.

## Consequences

Sidebar commands each take one click and remain visible at supported widths.
The editor can browse notes without another page. Library storage, recovery
and message protocols stay unchanged. Previously saved destinations remain
effective, but choosing/resetting that preference no longer has a sidebar UI.
