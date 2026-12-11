# 0025. Use SmolLM3 with structural Markdown checks before acceptance

Status: Superseded by 0041
Date: 2026-12-10
Supersedes: model/runtime choice in [0024](0024-local-gemma-writing-review.md).
Its former download/privacy/worker/review behavior is historical after ADR-0041.

AI feature/runtime decisions superseded for 2.1.0 by
[0041](0041-remove-experimental-ai-writing.md). This record documents earlier releases.

## Context

The owner requested replacing Gemma 3 1B with SmolLM3 3B after the matched
[bilingual benchmark](../evaluations/gemma-smol-writing-benchmark.md). SmolLM
performed better on category assignment, planted grammar errors and Markdown
preservation, with higher latency and a larger optional download. Both models
still changed meaning in shortening. The owner requires review/accept/reject,
checks for lost Markdown links/code and an experimental Shorten label.

## Decision

- Keep WebLLM 0.2.89, but use the benchmarked q4f16_1 SmolLM3 3B conversion at
  immutable revision `f7d3b5969099d8b4ed0f8c9fc5fb2fc71ad00df0`, with pinned local
  WASM and integrity verification. Use its corrected native non-thinking template
  and reset chat per request. Strip only a leading empty thinking protocol block.
- Rename model-specific client/config/worker/build tooling to writing modules.
  Remove the superseded generated Gemma runtime and notice from the build. No
  model selector, dependency addition, note migration or storage-schema change.
- Retain the explicit optional data download, gated GET allowlist, local inference,
  cancellation, bounded generation, read-only comparison and guarded one-step
  undoable acceptance from ADR-0024. Show the new size and Apache-2.0 license.
- Parse original/proposed documents using the existing CodeMirror Markdown
  parser. Compare destination/code inventories with multiplicities. Use full
  document context to handle reference definitions and partial selections.
  Keep unsafe proposals visible but disable acceptance, explaining the loss;
  repeat validation at the application boundary. Exact behavior/limits live in
  [the feature spec](../specs/local-writing-tools.md).
- Mark Shorten experimental in the chooser and adjacent help. Structural checks
  supplement human review; they do not prove semantic equivalence.

## Consequences

The optional model download grows from approximately 0.60 GB to 1.75 GB.
WebGPU/f16 and runtime memory remain necessary. Notes and recovery remain
independent. Existing Gemma cache data is neither reused nor automatically
deleted; Remove download targets SmolLM3 only. Automatic deletion of legacy
model caches is outside this change.

Some valid formatting/escaping changes can be conservatively blocked. The
checks protect supported Markdown destinations and literal code, not HTML links,
bare URLs or arbitrary claims. Meaning can still change even when structural
checks pass. No cloud fallback, telemetry or silent application is added.
