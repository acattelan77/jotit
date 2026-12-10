# 2026-12-10 — Replace Gemma with SmolLM3 and protect Markdown in review

Agent/session: Codex

## What I did

Replaced the optional local model with the benchmarked SmolLM3 3B conversion,
retaining review/accept/reject, stale-source protection and one-step undo.
Renamed Gemma-specific modules and scripts to writing names, added the pinned
SmolLM WASM/notice and removed the superseded generated Gemma files. The optional
download UI now identifies SmolLM3, approximately 1.75 GB and Apache-2.0.

Added parser-based Markdown preservation checks before enabling acceptance and
again in the acceptance helper. Unsafe proposals stay visible but cannot apply.
Shorten is labeled experimental in the chooser and adjacent help. Generation/UI
failures discard the pending proposal so no unreviewed result can be accepted.

## Why

The owner explicitly authorized the model replacement after the matched
benchmark. [ADR-0025](../../decisions/0025-smollm-writing-preservation.md) supersedes
ADR-0024's model choice; it retains the existing download/privacy/review boundaries.
The benchmark's semantic failures justify mandatory review even after structural
checks pass. No dependency or storage schema was added.

## Verified

- Verified the pinned SmolLM tensor/config manifests: 57 shards numbered 0–56,
  approximately 1.73 GB of weights. The gate permits those exact shard names and
  known config/tokenizer files under the immutable model revision. Bundled WASM
  SHA256 matches the benchmark pin. The native non-thinking wrapper and per-request
  chat reset match the benchmark; only a leading empty protocol block is stripped.
- Restored locked dependencies with `npm ci` and ran `npm run build`. An initial
  offline install lacked cached tarballs; the successful install used a temporary
  npm cache. Normal builds verify the committed runtime offline.
- `npm test`: 228 passed. New coverage includes repeated links/blocks, reference
  definitions outside selections, partial URL/code edits, images/autolinks, empty
  destinations, literal code/blank lines/language/fence completeness, intact
  reordering, download path limits and nonempty reasoning not being stripped.
- All six browser suites passed against the rebuilt extension. Final focused
  writing checks passed again after the last changes: blocked lossy proposals,
  read-only comparison, reject, valid acceptance/undo, experimental label/help,
  Italian selection, stale source, cancellation/errors/removal, narrow layout
  and no automatic network activity.
- Actual production SmolLM worker: eight synthetic English/Italian generations
  passed (all three actions plus rich Markdown shortening in each language),
  including proofreading acceptance/undo, zero inference requests with browser
  networking offline, and cached offline reload/generation. Artifacts are
  `artifacts/writing-evaluation.json` and `writing-*.png`. A first complete run
  reported a CSP style warning; a cached rerun exposed a trailing newline from
  Playwright contenteditable fill. Replacing test input with native keyboard
  insertion resolved both; the final run has zero page/console errors. CSP was
  not weakened and model outputs were not altered to make the test pass.
- Inspected the blocked-review screenshot. `git diff --check` passes. The model
  card license link was checked; there is no standalone LICENSE file at the
  originally assumed model path, so the UI/notice link to the official card.

## Docs updated

Architecture/module map, feature/interface specs, roadmap, ADR index/0024/0025,
AGENTS build reference, README, privacy, Unreleased changelog and benchmark links.
Historical benchmark results remain intact; their reports link the later migration.

## Left for next time

- Work is uncommitted alongside the two earlier benchmark evaluations. No release,
  installer or installed-extension update was requested in this task. Version
  remains 1.16.0 until a requested release; the new behavior is Unreleased.
- `npm run test:writing-model` replaces `test:gemma`; `preview:writing` now uses
  `artifacts/writing-evaluation-profile`. It never starts an automatic download.
  The old interactive Gemma preview/profile was left alone. All test browsers
  launched for this change are closed. Existing Chrome notes were untouched.
- Existing Gemma download data is not automatically deleted or reused. Remove
  download targets SmolLM3 only. This avoids touching notes or unrelated caches
  but can leave approximately 0.60 GB of legacy model data until separately cleared.
- Structural checks can conservatively block equivalent escaping/formatting and
  do not cover HTML links or bare URLs. They cannot establish semantic fidelity.
  Shorten remains experimental; longer/varied real-world passages remain untested.
