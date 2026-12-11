# 0039. Center prose in an adjustable writing page

Status: Accepted (amends 0011 and 0023 presentation; vertical scrolling amended by [0042](0042-page-scrolling-for-notes.md))
Date: 2026-12-11

## Context

The owner finds notes difficult to read across a wide editor window and
requested a Google Docs-like writing width with a similar default proportion
and user adjustment. This is a presentation preference, not a document margin,
print layout or new file format.

## Decision

- Markdown and plain-text workspace panes use a centered 816px page by
  default, with reading margins and soft wrapping. Code documents keep their
  existing full-pane layout and per-document wrapping. The side panel is unchanged.
- Provide Narrow, Standard, Wide and Full width choices plus a custom slider
  in View → Writing width and the command palette. Each prose pane has a ruler
  with draggable left/right edges and a button opening the width controls.
  Handles support arrow keys, Home/End and Enter reset; pointer cancellation
  restores the previous width.
- Keep one workspace-wide `chrome.storage.local.editorWritingWidth` preference:
  a number from 480 to 1200 in 8px steps, or `"full"`; absent/invalid values
  default to 816. Fit smaller panes without replacing the preferred width.
  This preference survives project switches without altering recovery schemas,
  library notes, file handles or exported content. Portable note backups already
  exclude presentation preferences.
- Bounded prose pages force visual soft wrap without rewriting `doc.wrap`.
  Full width restores that document's own wrap setting. The wrap toggle reflects
  this and is disabled while bounded prose wrapping is required.
- `editor/writing-layout.mjs` owns the width controls, preference persistence,
  ruler gestures and bounded normalization. Workspace orchestration reconfigures
  CodeMirror wrapping and requests measurement without replacing editor states.
  Use the existing nonce and CSSOM variable pattern for CSP; no inline style
  attributes, dependencies, permissions or network calls are introduced.

## Consequences

Notes gain a readable line length and a visible way to widen the page. Split
panes and preview fit their available space independently. Width is shared
across projects rather than stored per note. The page is continuous, with no
pagination, printing margins, indentation ruler or changes to file bytes.
Source-build bundles must be regenerated with changes to the controller or
shared command registry. Late initial storage reads cannot undo a new user
choice; failed preference writes report an error while keeping text intact.
