# 2026-12-11 — Source-built writing WASM follow-up

Agent/session: Codex, isolated side conversation and worktree
`codex/source-built-writing-wasm`.

## What I did

Replaced the supplier-built SmolLM3 WASM with a library compiled from pinned,
licensed upstream MLC/TVM/TIRx/FFI/DLPack sources and Emscripten. Added the explicit
maintainer recipe, tool/source/config pins, full runtime licence/NOTICE bundle,
actual build receipts and synthetic real-model results. Normal builds verify
binary and notice hashes offline; the old supplier-binary fetch script is removed.
Added integrity/notice regressions and scoped unit discovery to project tests,
so native compiler/toolchain tests under ignored artifacts cannot contaminate it.

Integrated current main, preserving PR #29/#30's released 2.0.1 writing-width
changes, and prepared metadata/changelog for an unmerged 2.0.2 follow-up. The parent
checkout, installed extension, user notes and existing release assets were untouched.

## Why

The owner explicitly requested a licensed-source rebuild, documented inputs and
licences, actual model testing and a separate follow-up PR. [ADR-0040](../../decisions/0040-source-built-writing-wasm.md)
amends ADR-0025's runtime provenance choice. S3 remains historical for previously
published supplier binaries; the replacement has its own inspectable evidence.

## Verified

- Matched compiler stack built from source; no independent nightly compiler wheels
  contribute to the final library. LLVM 18.1.8 matches Emscripten 3.1.56's reader.
- Two runtime/model builds produced byte-identical SHA-256
  `831ef9bb5e4f86e887cf15b4d378f03a1cfd0d767e63e95c7ddfb3831b266250`.
- Final integrated candidate: offline editor build, 233 unit tests, source lint and
  all ten browser drivers passed.
- Real SmolLM3 data downloaded into an isolated test profile. Eight English/Italian
  generations, Markdown preservation, source preservation, proofread accept/undo,
  offline-mode cached reload and a further generation passed. Repeated successfully
  on the integrated 2.0.2 candidate. No browser errors.
- The harness's existing request collector misses offscreen-worker download traffic.
  Documented this limitation and corrected its misleading full-trace success message.

## Docs updated

Architecture, ADR-0025/0040/index, local-writing spec, development guide, roadmap,
security assessment, changelog, source-build recipe, build/host/inference evidence.
The [verification record](../../evaluations/source-built-writing-wasm.md) owns results.

## Left for next time

Review and release the separate follow-up PR when desired. No merge, tag, GitHub
publication or Store submission was requested or performed in this side conversation.
Original/converted model-data rights and icon provenance are separate from replacing
this WASM. Shorten remains experimental. Broader quality and a complete offscreen
network trace were not established by this compatibility run. Compiler/model caches
are isolated ignored artifacts; retain receipts before any cleanup.
