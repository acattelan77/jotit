# Spec: Portable note backup and restore

[ADR-0038](../decisions/0038-portable-note-backups.md) records the storage and
upgrade-safety decision. This format is independent of Markdown file export.

## User flow

Library always shows **Back up notes** and **Restore backup**, including when
empty. Both are also panel command-palette actions. Back up notes downloads a
single `jot-it-notes-YYYY-MM-DD.json` through Chrome's Save As dialog. Capture
uses the library snapshot and live active draft after earlier save queues settle;
it does not require the current debounced draft to have reached local storage.
A local save failure must not prevent capturing that live draft in a file.
An untouched empty note with only automatic context exports no active draft;
an edited title, any body text (including whitespace), or an existing note id does.
No model/network/remote-image activity is involved.

Restore backup chooses one JSON file, validates it completely and shows its
note count/date plus whether it contains a draft. Cancel/Escape before Restore
changes nothing. **Restore notes** adds missing entries; equal entries are
reused, conflicting entries become separate copies. Existing records are never
overwritten. Importing the same backup again adds no duplicates, including
conflict copies whose normal autosave timestamps have changed. Library writes
commit in one transaction; failure/quota exhaustion rolls all of them back.

The backed-up draft is preserved in Library if unlinked or different from its
saved entry. **Open the backed-up draft after restoring** is off by default.
When selected, preserve the current note first, then open the remapped backup
draft and restore its caret. If the current form changes during persistence or
restore, keep it open and leave the backup draft in Library. If draft storage
fails after the library commit, report that distinction; the restored library
notes remain available. No success claim should hide that failure.

## Format version 1

`panel/note-backup.mjs` owns validation/serialization and restore descriptors.
The root contains `format: "jotit-note-backup"`, `schemaVersion: 1`, the
exporting `appVersion`, ISO `exportedAt`, `notes` and nullable `draft`.
The existing note/draft fields are owned by
[architecture](../architecture.md#data-model). Backup preserves exact body and
title strings, page history, note ids, creation/update timestamps and pin state;
missing legacy pin state normalizes to false. Draft includes its title/date,
body, source/history, caret/focus and library link. Images remain inline data
URLs or unchanged remote references. It does not import referenced local
attachment files or download remote images.

Reject malformed/truncated JSON, unsupported versions/fields, duplicate source
ids, invalid types/calendar dates/timestamps and over-limit data before mutation.
Calendar date validation is timezone-independent so another machine's DST rules
do not invalidate a saved local date. Limit: 128 MiB encoded JSON, 10,000 saved
notes, 100 history pages per note/draft, 200-character source ids and 128 Mi
characters per body. Oversize backups fail with an explicit error and never
truncate. These are bounded validation limits, not a promise that every device
can process the maximum without memory pressure.

Identical-content recognition compares title/date/body/history/pin state,
ignoring save timestamps; existing metadata wins on reuse. New records retain
backup timestamps. Deterministic SHA-256-derived ids name conflict copies;
occupied derived ids are checked too and receive a suffix when needed. The hash
is an identity aid, not authentication/encryption of the backup file.

## Safe upgrades

Same extension id plus the same Chrome profile preserves the storage namespace.
For unpacked updates, replace contents at the currently loaded path and Reload;
record/compare the id in chrome://extensions and never uninstall first. Loading
another versioned extraction folder may create another identity. Before moving
paths/profiles or switching to the Store build, save a backup in the old copy,
restore in the new copy, and verify counts/text/images before removing the old
installation. A public manifest key can stabilise development identity, but
adding/changing it on an existing path can change its id and needs migration.

Chrome documentation: [extension identity](https://developer.chrome.com/docs/extensions/reference/manifest/key)
and [storage lifetime](https://developer.chrome.com/docs/extensions/reference/api/storage).
`storage.session` panel bookkeeping/queued selections is transient and is not
note backup data. Local preferences, model downloads, workspace recovery and
user-authorized file/directory handles are outside this portable note format.
Save backing files separately; exporting a note backup does not save workspace files.

## Verification

Pure and real IndexedDB tests cover exact whitespace/image/metadata fidelity,
validation, divergent draft recovery, additive conflicts/derived-id collisions,
idempotence and atomic rollback. `scripts/check-backup-browser.mjs` verifies an
older manifest version with established note-schema fixtures updated at the
same path/profile, then a different extension identity/profile restoring the
portable file. It also checks cancel, current-note protection, optional draft
opening, invalid versions, safe title rendering, 280px layout and no network.
Only the native download chooser is substituted; serialization, file input,
IndexedDB, Chrome storage and reload/restart are real. This version fixture is
not a claim to have executed every historical release binary. Store-origin and
native chooser checks remain release QA.
