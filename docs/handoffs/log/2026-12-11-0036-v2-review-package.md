# 2026-12-11 — Fresh 2.0.0 review package

> Historical session record, archived during repository housekeeping. Version,
> artifact and uncommitted-status statements describe that session; current
> release history is in [CHANGELOG.md](../../../CHANGELOG.md).

Agent/session: Codex

## What I did

Fetched origin and confirmed `release/2.0` and `origin/release/2.0` both point
to `54b6316b329f783f1b6050b011f344cb9e3a4c7e`. Built the review archive at
`artifacts/jot-it-2.0.0.zip` with the existing package script. No source,
manifest version, tag, remote branch or published release was changed.

The archive contains 56 runtime files, 4,391,588 bytes. SHA-256:
`0552c938abb7e37a6f925945d15f9efe56ae7a9b8e548db5527671e753ee1c11`.
An ignored JSON receipt and checksum file sit alongside the archive.

## Why

The user requested a fresh review ZIP and instructions for updating an
existing installation while preserving notes. Upgrade guidance follows
[the backup spec](../../specs/note-backup.md#safe-upgrades): preserve the
loaded path, Chrome profile and extension identity; back up before updating.

## Verified

- ZIP integrity, version 2.0.0, complete runtime allowlist, bundled notices,
  and byte-for-byte equality of every packaged file with the source commit.
- Six package/asset-licence tests passed; generated editor bundles have no diff.
- Editor and backup browser drivers passed against a fresh extraction of the
  ZIP, including same-ID version update and cross-ID portable restore.
- These checks used isolated profiles; the user's installation was not changed.
  Native chooser and Store-origin migration remain release QA as documented
  in the backup spec. The full integrated suite was already recorded in
  [the preceding handoff](2026-12-11-0035-v2-review-integration.md).

## Docs updated

Only this handoff. No runtime behavior or backlog changed. This log is left
local and uncommitted; the requested artifact remains tied to the exact
committed release branch. Build artifacts remain ignored.

## Left for next time

User should back up notes, update the existing unpacked folder in place,
Reload, and compare the extension ID and saved content before retiring any
backup. If Chrome already loads this repository, only Reload is needed.
Older builds without portable backup should export notes before the in-place
update, then create a full backup after updating. Save workspace files
separately. Do not remove the old installation to install this review ZIP.
