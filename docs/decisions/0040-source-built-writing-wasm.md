# 0040. Build the writing WASM from recorded licensed sources

Status: Superseded by 0041 (historical provenance)
Date: 2026-12-11
Amends: the runtime provenance choice in [0025](0025-smollm-writing-preservation.md).

AI feature/runtime decisions superseded for 2.1.0 by
[0041](0041-remove-experimental-ai-writing.md). This record documents earlier releases.

## Context

The 2.0.0 GitHub release retained a supplier-built model library with an
explicitly accepted licence/build-provenance evidence gap (S3 in the
[assessment](../security/v2-assessment.md)). The owner requested a separate
follow-up PR compiling the library from identified licensed source, recording
its inputs/notices and exercising the real model.

## Decision

- Keep SmolLM3, its existing quantized weights, WebLLM, the local worker and
  explicit download/review behavior. Replace only the model-library build.
- `scripts/wasm/inputs.json` owns source/configuration pins and licence-input
  hashes. The explicit maintainer recipe builds the matching TVM compiler and
  the MLC/TVM WebAssembly runtime, then compiles the model library with
  Emscripten. Build-only tool packages and source checkouts stay isolated.
- Build a matched FFI, TIRx, TVM and MLC compiler stack from the pinned sources.
  Use the upstream SmolLM3 architecture without a model-code backport or patch.
- Preserve the source LICENSE/NOTICE texts, including Emscripten system-library
  obligations, in a committed bundle copied into the generated runtime notice.
  Record actual output hashes and the host/toolchain in the build receipt.
- Normal `npm run build` remains offline: it verifies the committed WASM hash
  and generates JS/notices. It does not install a compiler or fetch executable
  code. Source rebuilding is an explicit maintainer operation.
- Require real WebGPU inference, offline cache reload and existing regression
  checks before accepting a new runtime. Synthetic worker tests alone cannot
  establish compatibility with the actual model.

## Consequences

The distributed library has an inspectable source and build record. Rebuilding
requires a larger native compiler toolchain and is substantially slower than
ordinary extension builds. The documented host build is a verified recipe,
not a claim that arbitrary platforms/toolchain versions produce identical bytes.
This addresses the replaced WASM's provenance; model-data/tokenizer licences,
other asset provenance and Store submission checks remain separate. No note
storage, permissions, telemetry or network behavior changes.
