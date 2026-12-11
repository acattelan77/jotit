# Source-built SmolLM3 WASM verification

Historical AI evaluation: the feature and harness were removed in 2.1.0 by
[ADR-0041](../decisions/0041-remove-experimental-ai-writing.md).
Results below describe the earlier model/runtime, not current product capabilities.


Date: 2026-12-11. Follow-up to the supplier-binary evidence gap S3; this does not
alter the assets already published in 2.0.0/2.0.1. See [ADR-0040](../decisions/0040-source-built-writing-wasm.md)
and the [rebuild recipe](https://github.com/acattelan77/jotit/blob/v2.0.2/scripts/wasm/README.md).

## Build and licence evidence

The [build receipt](source-built-writing-wasm.json) records source submodules,
Emscripten identity, actual bitcode/output hashes and the linker-map hash. Two separate runtime/model
builds produced byte-identical output: SHA-256
`831ef9bb5e4f86e887cf15b4d378f03a1cfd0d767e63e95c7ddfb3831b266250`
(7,375,862 bytes). This is same-host evidence, not a cross-platform guarantee.
[inputs.json](https://github.com/acattelan77/jotit/blob/v2.0.2/scripts/wasm/inputs.json) pins the model configuration and
all source commits that contribute runtime code. The recipe rejects changed
commits, tracked source edits, submodule drift and changed licence inputs. It
uses upstream SmolLM3 code without a backport or patch. Build-only Python package
versions and declared licences plus the Apple SDK are in the [host inventory](source-built-writing-wasm-host.json).

The linked system archives are Emscripten's `libbulkmemory`, `libc++-noexcept`,
`libc++abi-noexcept`, `libc`, `libcompiler_rt`, `libdlmalloc`, `libnoexit`,
`libstandalonewasm-nocatch-memgrow` and `libstubs`. Full upstream licence/NOTICE
texts and source copyright excerpts are retained in the [licence bundle](https://github.com/acattelan77/jotit/blob/v2.0.2/scripts/wasm/THIRD_PARTY_NOTICES.txt)
and copied into the packaged runtime notice. Source file hashes identify the
exact reviewed notice inputs, rather than deriving a blanket Apache claim from
the JavaScript wrapper. The output contains no `/Users/` or temporary build-path
strings. Native compiler binaries, Python/Rust packages, model weights, linker
maps and browser caches are not shipped.

The successful toolchain uses LLVM 18.1.8 and Emscripten 3.1.56. LLVM 20 produced
bitcode the Emscripten linker could not read. Independently published nightly
compiler wheels also had incompatible APIs; these are not inputs to the final
build. The documented native source stack resolves both problems. Host tokenizer
procedural macros require stripping disabled on this macOS host.

## Actual model test

`npm run test:writing-model` completed with the source-built library and the
existing pinned SmolLM3-3B-q4f16_1 weights on a WebGPU adapter supporting f16.
The model downloaded into a new isolated test profile. The [raw synthetic cases
and results](source-built-writing-wasm-inference.json) preserve all eight outputs.

- English and Italian Proofread, Reorganize and Shorten completed.
- Both Markdown Shorten cases retained headings, link destinations, inline code
  and the exact fenced JSON example; acceptance remained available.
- Source text remained unchanged during generation. Proofread acceptance and
  one-step undo restored the original source in both languages.
- The harness requested browser-context offline mode for all generations and
  the cached unload/reload followed by another generation. No browser errors
  occurred. This validates real-model compatibility, not comprehensive quality.
- The existing request collector recorded zero requests even during the actual
  download because it does not expose offscreen-worker traffic. Its GET/body
  assertions are therefore not evidence of a complete download trace. The
  production worker's fetch gate and pinned data URLs remain unchanged.

Shorten still warned when obligation/prohibition wording changed in the two
plain-text cases. Its experimental status and review requirement remain unchanged;
this runtime change does not establish semantic accuracy on arbitrary notes.

## Candidate regression checks

The integrated 2.0.2 follow-up candidate passed `npm run build`, all 233 unit
tests, source lint, and all ten browser drivers, including the 2.0.1 writing-width
flows. Real-model evaluation passed again using the isolated cache after current
main was integrated. The ordinary build verifies the committed WASM/notices
offline and does not rebuild or download executable code.
