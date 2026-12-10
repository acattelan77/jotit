# 2026-12-10 — Curate repository docs and local artifacts

Agent/session: Codex

## What I did

Audited tracked source/docs and ignored outputs after the 1.17.3 release.
Closed the obsolete synthetic Gemma preview after verifying its exact browser
command/profile path. Removed all three disposable evaluation/benchmark browser
profiles, generated benchmark extension, old packages/prototypes, failed-run
captures and redundant summaries. The owner explicitly authorized removing old
unpacked folders even if Chrome was loading one; no active-path inference was used.

Retained the 1.17.3 Mac ZIP/unpacked directory, verified published ZIP, raw model
evaluation/benchmark JSON and selected review captures. A local deletion audit is
in `artifacts/cleanup-audit.json`. Historical tracked reports, ADRs, handoffs,
tags/releases, design references and current generated runtime assets remain.

Consolidated the duplicate side-panel module map, corrected stale command-scope
wording and no-test/no-build descriptions, completed spec/docs indexes, removed
a duplicate current-version value and old user-availability assumption, and
added an artifact retention/development guide. Ignored Playwright CLI scratch
outputs to prevent future accidental check-ins. Marked the old Gemma evaluation's
configuration reference as a historical tagged path.

## Why

The owner requested cleanup of previous versions and repository drift. Large
model caches were disposable outputs; measured results and source provenance
were retained. Chrome profile metadata was protected by macOS, so the owner was
asked which install folder to preserve and instead explicitly authorized its
removal. Ordinary Chrome was not closed, and its profile/notes were not modified.

## Verified

- Removed 9,197,744,914 bytes of local outputs (about 9.2 GB logical size).
  `du -sh artifacts` went from 8.7G to 26M. No older unpacked builds or disposable
  test profiles remain; the final deletion audit lists 78 removed entries.
- `npm test`: all 228 tests passed. `git diff --check` passed.
- Checked local Markdown link targets across 141 documents, excluding code
  examples: no missing targets. The side-panel map now has one canonical table.
- Both retained release ZIPs pass integrity checks and their SHA256 values match
  the published release handoff. Every one of the 39 unpacked runtime files
  matches both ZIPs. Current installation outputs were not regenerated or altered.
- No production source, dependency, generated runtime or release version changed;
  a rebuild/browser/model download is unnecessary for this cleanup.

## Docs updated

AGENTS, README, architecture/glossary, docs/spec indexes, development guide,
handoff template, roadmap and the historical Gemma report's version context.

## Left for next time

- Loading a different unpacked path gives Chrome a separate extension identity
  and note library. Existing note data remains in the user's Chrome profile;
  the owner accepted that the old loaded folder could be removed.
- Optional model evaluation/benchmarking will need to download model data again.
  Raw results and immutable pins remain available; the feature's user-profile
  model cache was not touched.
- Source/doc hygiene changes were subsequently requested for commit/push; see
  entry 0020. No new release, remote-history rewrite or installer rebuild was requested.
