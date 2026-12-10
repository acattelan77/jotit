# 0020. Return from the workspace to the docked Notes sidebar

Status: Accepted
Date: 2026-12-10
Amends: [0018](0018-edit-the-same-note-in-the-workspace.md)

## Context

The Notes button opened another standalone extension page. The product owner
requested opening the actual sidebar and closing the editor, without losing
the current note. They also requested removing the autosave success message.

## Decision

- Start `sidePanel.open` in the original click, before awaiting persistence.
  Cache the editor's tab/window identity and track moves between windows.
- Preserve the workspace recovery session and synchronize linked-note edits.
  Send `ACTIVATE_NOTES` to the docked panel in the same window and wait for
  acknowledgement after it restores and persists the requested note. Ordinary
  file documents leave the existing sidebar draft selected.
- Accept that message only from `editor.html`, in an initialized docked panel
  in the target window. Standalone/ordinary extension tabs do not respond.
- Save recovery again, then remove only the originating editor tab. Failed
  persistence, synchronization, sidebar opening or acknowledgement keeps the
  editor open. No fallback opens another standalone Notes page.
- Autosave continues silently. Keep explicit export confirmations and errors.

## Consequences

Notes and Open editor become reciprocal view switches for linked notes. File
documents retain their independent recovery sessions. The new acknowledgement
adds a message type, but no storage schema, dependency or permission changes.
