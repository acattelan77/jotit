# 2026-12-10 — Commit repository hygiene changes

Agent/session: Codex

## What I did

Prepared the owner's explicitly requested commit/push of the cleanup from entry
0019: documentation corrections, canonical module map, complete indexes,
development/artifact retention guide and Playwright scratch-output ignore rule.
Local artifact removals were already completed; ignored outputs are not added
to Git. The current installer and version remain 1.17.3.

## Why

The owner asked to persist the cleanup and clarify why artifacts occupy only
26 MB despite the much larger optional model. Model storage/download behavior
is already owned by [the writing-tools spec](../../specs/local-writing-tools.md)
and [privacy policy](../../../PRIVACY.md); no implementation change was needed.

## Verified

- Reviewed every pending change and checked origin/main before committing.
- Source changes are documentation/ignore rules only. No production source,
  dependency, bundle, model configuration or release metadata changed.
- Cleanup validation already passed all 228 tests, local document-link checks
  and current release ZIP/hash/content comparisons (entry 0019). Rechecked
  whitespace for this commit rather than repeating unchanged runtime tests.

## Docs updated

All cleanup documentation from entry 0019 and this commit handoff.

## Left for next time

No new release or installation was requested. The large models removed during
cleanup belonged to disposable test profiles; normal Chrome's data was untouched.
Optional real-model evaluation will download its data again when explicitly run.
