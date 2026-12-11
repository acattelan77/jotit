# 2026-12-11 — Integrate review PRs #19–#23 into release/2.0

Agent/session: Codex

## What I did

The owner explicitly authorized merging PRs #19–#23 into release/2.0 and
rerunning the full standard suite, with no tag/publication/main merge,
force-push or remote-branch deletion. Started from a clean checkout with no
stashes, fetched both remotes and verified each PR's base/head.

Integrated all five PRs using separate merge commits, preserving their source
history. Resolved overlapping roadmap entries by retaining each completed
change, kept ADR-0036/0037/0038 in order, and rebuilt the conflicted workspace
bundle from the combined source. Application-source merges were automatic;
no implementation was selected away to resolve a conflict.

## Why

Independent review PRs touched shared documentation and generated bundles.
The combined tree needed validation rather than relying on individual PR CI
results. Roadmap status now reflects integration into release/2.0; the 2.0.0
changelog remains an unreleased review build.

## Verified

On the combined tree:

- npm ci completed with the locked dependencies.
- npm run build passed, including offline pinned-WASM integrity verification;
  regenerated runtime bundles and notices are committed with the merge.
- npm run lint passed for 123 maintained files.
- npm test passed all 228 tests, 40 suites, no failures or skipped tests.
- npm run test:browser passed all nine Chromium drivers, including queue and
  shortcut regressions, upgrade retention and portable backup/restore.
- Package inventory verified 56 runtime files, including the backup module and
  Roboto/Literata/bundle/runtime notices; no ZIP/capture/env leaked into it.
- Checked each fetched PR head is an ancestor of the combined release branch.

Only after these local checks are the first four merges pushed normally.
The tested combined tree then updates PR #23 for its normal CI check, before
the final GitHub merge. This avoids workflow_dispatch because the GitHub CLI
credential has only READ access; Git transport and the connected PR tools
provide the authorized writes. Consult Actions/the session report for the CI
result. No release workflow is dispatched. Automatic head-branch deletion is
disabled in the repository; remote PR branches are retained and main is untouched.

## Docs updated

Resolved roadmap/ADR-index overlaps, updated roadmap integration status and
added this handoff. No new architecture decision or behaviour change beyond
the five reviewed PRs.

## Left for next time

Existing distribution-provenance evidence (assessment S3/S6), real-model
quality evaluation and native/Store migration checks remain open. The normal
suite uses an isolated writing-worker double and does not download the model.
Merging the candidate is not release publication or clearance of those gates.
