# 0024. Optional local Gemma writing tools with explicit review

Status: Accepted timestamp placement; AI superseded by 0041
Date: 2026-12-10
Model/runtime choice superseded by [0025](0025-smollm-writing-preservation.md).
The review/download decisions are historical; timestamp placement remains accepted.
Amends: [0001](0001-static-unbundled-extension.md), [0004](0004-local-first-no-telemetry.md), [0011](0011-codemirror-workspace.md)

AI feature/runtime decisions superseded for 2.1.0 by
[0041](0041-remove-experimental-ai-writing.md). This record documents earlier releases.
The unrelated timestamp icon decision remains in force.

## Context

The owner authorized a prototype of Reorganize, Proofread and Shorten using a
small local Gemma model, tested in English and Italian, with review and explicit
accept/reject before applying any changes. The model must run on-device rather
than sending note text to an inference server.

## Decision

- Use pinned WebLLM 0.2.89 and quantized Gemma 3 1B instruction-tuned weights in
  a dedicated local module worker. Bundle the executable model WASM and runtime;
  download only pinned model data after an explicit Download model action.
- Allow `wasm-unsafe-eval` for local WASM compilation under MV3; retain self-only
  scripts and disallow arbitrary JavaScript eval or remote executable modules.
- Show model identity, download size/source/license, progress, cancel/unload and
  removal controls. No model initialization or network activity on startup.
  Downloading model data is an explicit exception to ADR-0004's outbound-image
  example; notes, prompts and generated text never leave the device.
- Reorganize classifies numbered passages with constrained JSON; render every
  original passage exactly once, preserving its wording. Proofread and Shorten
  generate replacement prose and require careful review of meaning.
- Keep proposals in memory. Capture the selected range (or whole document),
  document identity and immutable source revision before generation. Show a
  read-only comparison. Accept applies one undoable edit only if the original
  document is unchanged; reject/cancel never edits it. Bound input/output,
  expose language selection, and discard incomplete or cancelled generations.
- Keep the prototype in the full editor's Tools menu. The sidebar can continue
  its linked note in that editor. No inline autocomplete is included.

The concurrent owner-requested Timestamp change supersedes ADR-0022's visible
Timestamp-label choice: use an icon with its tooltip and accessible name in both
writing surfaces. Other layout decisions remain.

## Consequences

A new inference dependency and bundled WASM increase extension size; the optional
model cache consumes roughly 600 MB plus runtime memory. WebGPU/shader-f16 is
required; unsupported devices retain ordinary editing. First-use downloading and
GPU compilation take time. Small-model suggestions can omit or invent content,
so results require review and are not correctness guarantees. English/Italian
quality is evaluated separately from deterministic review-safety tests.
No API key, account, cloud fallback, telemetry or database migration is added.
