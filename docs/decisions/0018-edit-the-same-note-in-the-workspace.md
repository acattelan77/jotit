# 0018. Continue the sidebar note in the workspace

Status: Accepted
Date: 2026-12-09
Amends: [0011](0011-codemirror-workspace.md), [0017](0017-shared-codemirror-notes.md)

## Context

The product owner requested a visible sidebar button that opens the current
text in the full editor and closes the sidebar. They explicitly confirmed
that later edits must update the original sidebar note. The previous
independent-copy action does not meet that requirement.

## Decision

- The sidebar's Editor button opens a linked Markdown document. Its `noteId`
  identifies the existing library entry; `noteBaseline` retains the last
  synchronized body. Reopening the same note reuses its workspace document.
- Keep the note library as the note's persistent identity and preserve its
  metadata. Both surfaces use `lib/note-link.mjs` for body writes, serialized
  by a per-note Web Lock. A baseline comparison rejects divergent edits.
  `chrome.storage.local.noteLibraryChange` notifies open surfaces to refresh.
- Update the active draft only if it represents the linked note. Workspace
  recovery still saves separately; file Save remains explicit. Failed or
  conflicting sync keeps the live text and reports an error.
- Use the durable editor inbox with optional `noteId`. Close the originating
  panel only after the workspace persists and acknowledges the import.
  `PANEL_CLOSE` may include the detached window ID to suppress auto-reattach
  when deliberately moving to the workspace.
- New scratch documents default to `.md`. Existing files retain their detected
  or selected language. Page-selection copies remain independent documents.
- Remove routine file/recovery footer labels. Keep dirty tab indicators,
  explicit save feedback, error messages and close/recovery safeguards.

## Consequences

[ADR-0020](0020-return-to-notes-sidebar.md) adds the reciprocal Notes action:
restore the linked note in the docked sidebar before closing the editor tab.

The note can be edited in either surface without copying it into another
library entry. Arbitrary workspace files remain independent. Existing recovery
documents without a `noteId` keep their previous behavior; no database-version
change or bulk migration is needed.

Library and Chrome draft storage cannot form one atomic transaction. A partial
write can be retried with the same note ID; simultaneous divergent edits are
preserved for explicit resolution rather than merged automatically.
