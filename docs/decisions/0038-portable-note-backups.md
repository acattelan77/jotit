# 0038. Portable, additive note backups for safe upgrades

Status: Accepted
Date: 2026-12-11
Amends: [0006](0006-note-library-via-indexeddb.md), [0007](0007-autosave-to-library.md)

## Context

The owner raised the risk of losing notes when upgrading and explicitly
approved full-note backup/restore for 2.0. Chrome storage is scoped to an
extension identity/profile. Same-identity updates should retain it, but a new
unpacked folder without a manifest key can create a different identity, and
uninstalling clears data. Adding an arbitrary key now would itself change
existing development identities. Markdown export/import cannot restore exact
note ids, whitespace, timestamps, pins, inline image data and draft state.

## Decision

Add a versioned JSON note backup, separate from Markdown export. Include all
library records and the captured live draft, retaining inline images and known
note metadata. Do not fetch remote images. Exclude workspace recovery, file
handles, preferences, permissions and model caches. The schema and limits are
owned by the backup spec; validate the entire file before writing anything.

Restore is additive. `note-library.js` merges records in one IndexedDB
transaction, checking collisions inside that transaction. Never overwrite an
existing record; recognise equal content/context/pins even if normal autosave
changed timestamps, and put conflicting versions under deterministic derived
ids. Repeated restores reuse equal versions. Preserve a divergent or unlinked
backup draft as a library note, even when it is not opened.

Opening the backed-up draft is opt-in. First flush the visible current note,
then refuse the switch if its form data changed during that flush or the merge.
The library transaction and Chrome draft persistence are separate: if opening
fails, imported notes remain in Library and the UI reports the error. No identity,
storage name/version, automatic update/reset behaviour or permission changes.

## Consequences

Users can move notes across extension identities/profiles without uninstalling
the source first, and invalid/cancelled imports cannot delete existing notes.
One failed library write aborts the whole library merge. Backups are plain local
files containing note text and inline images; they are not cloud sync or encrypted
archives. Users choose when/where to save them. Browser-only data remains subject
to uninstall/profile deletion/eviction until an external backup has been saved.
Stable Store/development public-key identity needs a separate migration decision;
this feature does not retroactively grant access to another extension's storage.
