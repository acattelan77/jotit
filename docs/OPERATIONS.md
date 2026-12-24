# Releases, upgrades and recovery

Checked against 2.1.1 on 2026-12-24. On this date Alessandro confirmed that
Jot it! stays public under acattelan77 to keep personal ownership and existing
GitHub installer distribution. GitHub Releases and Chrome Web Store publication
are separate decisions. A merge authorizes neither.

## Prepare and publish

1. Record scope, target version, reviewer, approved commit and remaining checks
   on the release Issue. Use the [release checklist](../RELEASE_CHECKLIST.md)
   for the test matrix and [Store copy](plan/store-submission.md) for disclosures.
2. Sync manifest, package and lock versions. Include the versioned changelog,
   regenerated bundles and notices. Follow [development](development.md).
   Package the committed tree in a clean checkout. Never write into a loaded
   extension directory. Extract to a new temporary directory and run the
   browser suite using its runtime root in `JOTIT_EXTENSION_PATH`.
3. With explicit release approval, tag the reviewed main commit using the
   checklist. Inspect the Actions result. Compare the downloaded ZIP's runtime
   file list and bytes with the tested package. Record the tag, commit, asset,
   verification and unresolved native checks on the Issue.
4. Before separate Store submission confirm rights, privacy and permissions,
   screenshots and native checks. Verify the published version after release.

## Upgrades and failure recovery

Use the [installation guide](../README.md#install-from-github) and
[backup spec](specs/note-backup.md). Preserve the current profile, unpacked path,
rollback files and a verified local backup. Note backup excludes workspace
recovery and local files. Save those separately before changing installations.
Never paste private installation or backup details into an Issue.

On failure stop publication and record the affected version. Revert the merge
through a PR and issue a new version after approval. Never move a published tag.
Before a local rollback, confirm prior-version storage compatibility and owner
permission. Preserve both copies if compatibility is uncertain. Test recovery
on a disposable copy first. A code revert cannot undo a disk or database write.
