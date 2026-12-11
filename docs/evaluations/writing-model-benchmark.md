# Qwen3.5 2B vs SmolLM3 3B for Jot it!

Historical AI evaluation: the feature and harness were removed in 2.1.0 by
[ADR-0041](../decisions/0041-remove-experimental-ai-writing.md).
Results below describe the earlier model/runtime, not current product capabilities.


Date: 2026-12-10

## Recommendation

Use **SmolLM3 3B as the next prototype default for Jot it!'s Markdown-first,
English/Italian workflow**. It grouped passages more accurately, corrected all
planted grammar-error passages, and preserved required Markdown structures in
all four shortening cases. Qwen3.5 2B has a smaller download and faster rewriting,
but missed two Italian agreement errors and frequently removed Markdown links
or code-block structure.

Keep the existing review/accept/reject flow. **Keep Shorten experimental with
either model**: both changed important conditions or omitted information. SmolLM
is not uniformly more faithful to meaning; Qwen handled some conditional passages
better. The choice favors SmolLM's broader grammar and Markdown coverage for this
app, rather than claiming a general model-quality winner.

This evaluation did not change the shipped Gemma default or installed notes.
The subsequent owner-authorized SmolLM migration is recorded in
[ADR-0025](../decisions/0025-smollm-writing-preservation.md).

## Results

Thirty unique synthetic cases were tested: five cases for each action/language
combination. Each ran twice per model, producing **120 measured responses**.
The held-out twelve cases were added after a close eighteen-case comparison,
focusing on conditions, negations, and Markdown. Within this setup, every pair
of repeated outputs was identical. Repeats are consistency checks, not sixty
independent cases per model.

| Measure | Qwen3.5 2B | SmolLM3 3B |
|---|---:|---:|
| Reorganize: correct category assignments | 53/60 (88.3%) | **58/60 (96.7%)** |
| Proofread: planted-error passages fully corrected | 6/8 | **8/8** |
| Already-correct controls left unchanged | 2/2 | 2/2 |
| Shorten: required Markdown links/code-block structure preserved | 1/4 | **4/4** |
| Manual acceptable rewrites, including fidelity/format/task checks | 14/20 | 15/20 |
| Median generation time, all measured responses | **1.07 s** | 1.12 s |
| Weight data in pinned tensor manifest, excluding tokenizer/runtime | **1.06 GB** | 1.73 GB |

The proofreading correction count measures the planted errors only. It does not
credit SmolLM with complete correctness: in one Italian case it also weakened a
prohibition. Manual acceptance is a small, unblinded application-specific review,
with conservative judgments documented in the assessment file; the one-case gap
is not statistically strong evidence of general superiority.

The Markdown measure uses the four predeclared Shorten cases containing links
and fenced code. Converting a required fenced block to inline code fails that
format-preservation check even if the command characters remain unchanged.
String anchors are diagnostic aids; equivalent date abbreviations were reviewed
semantically rather than automatically rejected.

### Generation latency by action

Median of twenty measured responses per model/action, including prefill,
decoding and any grammar initialization, excluding model download/load and one
warm-up per model per dataset run. Requests reset chat state to prevent prefix
cache reuse across cases.

| Action | Qwen3.5 2B | SmolLM3 3B |
|---|---:|---:|
| Reorganize | 1.07 s | 1.06 s |
| Proofread | 1.00 s | 1.17 s |
| Shorten | 1.21 s | 1.46 s |

Both were interactive on this Mac. The overall 55 ms median gap is too small to
treat as decisive; Qwen's rewrite latency and smaller download are practical
advantages. These short-note timings do not predict performance on 3,000-character
inputs, low-memory machines, or busy GPUs.

## Important failures

### Qwen3.5 2B

- Left `Anna hanno controllato` and `lista ... che contengono` uncorrected in two
  Italian proofreading cases. Both were fixed by SmolLM.
- Dropped the specification link and the entire JSON configuration block in an
  Italian shortening case. In another Italian case it removed ticket 42's link
  target. It converted a required fenced shell block to inline code in English.
- Changed cancellation **reaching us before a deadline** into cancellation
  **occurring before a deadline**. Those conditions are not necessarily equivalent.
- Its category errors included a provisional deadline labeled Decisions and
  actions/decisions placed in Other notes. Original passage text was retained by
  the application's renderer, so this was a grouping failure rather than lost text.

### SmolLM3 3B

- Corrected the planted Italian agreement errors but changed **“Non
  sovrascrivere”** into **“Non dovremmo sovrascrivere”**, weakening the prohibition.
- Omitted the target date and provisional/unconfirmed status in one Italian
  shortening case. In another it dropped the **only-if cancellation-receipt**
  requirement, saying the deposit was refundable before the deadline.
- Changed **before 09:30** to **by 09:30** and made a receipt-confirmation clause
  ambiguous in an English refund example. Another English shortening introduced
  a missing article and softer prohibition wording; see the full assessment.
- Misclassified the agenda-link passage in both languages. These were its only
  two category misses against the predeclared allowed categories.

These failures matter more than fluent wording. Neither model warrants silent
application of its suggestions. A migration should retain stale-source protection
and undo, and add explicit rejection checks for lost link targets/code blocks.
A simple negation warning cannot verify arbitrary conditions or semantic equivalence.

## Method

- Actual local inference on **Apple M5 Pro, 24 GiB RAM**, Chromium 159.0.0.0,
  Apple/Metal-3 WebGPU with shader-f16, using WebLLM 0.2.89.
- Both models used q4f16_1 weights, a 4,096-token context and 1,536-token output
  limit. Temperature 0, repetition penalty 1.05, seed 42, resetChat before each
  request. Both used native non-thinking templates and explicit
  `extra_body.enable_thinking=false`.
- The English/Italian task instructions and examples came directly from
  `editor/writing-proposals.mjs`. No case-specific prompt tuning was used.
- Reorganize uses the current app's constrained category-assignment approach,
  not free rewriting. The app copies every source passage into the output.
  Preservation by that renderer is not counted as model rewriting skill.
- Both final runs used cached model data. Downloads/load were excluded from
  generation timing. All measured inference ran with browser networking offline;
  **zero inference network requests, zero runtime errors, and all 120 responses
  completed normally**. No real notes were read or modified.
- Other applications, including an earlier Gemma preview in its separate profile,
  were not controlled. These are local indicative timings, not laboratory GPU
  measurements. GPU memory allocation was not measured.
- The corpus covers short synthetic notes (up to 548 characters), Markdown,
  owners/dates/amounts, prohibitions, uncertain deadlines, exceptions and clean
  controls. Longer documents, broader domains and headed-browser variability
  remain untested here. Manual review was by Codex, not an independent blinded
  panel or an external judge model.

### Template correction

An initial diagnostic run used an incomplete SmolLM non-thinking wrapper. It was
excluded. Inspection of the official templates identified the required system
end delimiter and empty-thinking assistant prefixes. Both models were rerun with
native non-thinking formatting. Only a **leading empty** thinking protocol block
was removed from reviewed output; explanations, duplicate answers and substantive
reasoning were not silently stripped. Raw responses remain in the evidence.
The correction materially improved SmolLM and removed the initially large speed
and output-discipline disadvantage. The final recommendation uses only corrected runs.

Official references: [Qwen model card](https://huggingface.co/Qwen/Qwen3.5-2B),
[Qwen template](https://huggingface.co/Qwen/Qwen3.5-2B/blob/main/chat_template.jinja),
[SmolLM model card](https://huggingface.co/HuggingFaceTB/SmolLM3-3B),
[SmolLM template](https://huggingface.co/HuggingFaceTB/SmolLM3-3B/blob/main/chat_template.jinja).
Both model cards identify Apache-2.0 licenses; SmolLM explicitly documents Italian.
The benchmark configurations record the immutable converted-weight and WASM revisions.

## Evidence and reproduction

- [Paired inputs and reviewed outputs](writing-model-benchmark-outputs.md): all
  thirty cases, including failures; one copy per identical repeat pair.
- [Machine-readable evidence](writing-model-benchmark-results.json): 120 raw and
  normalized responses, timings, usage, assignments, settings and source hashes.
- [`scripts/benchmarks/README.md`](https://github.com/acattelan77/jotit/blob/v2.0.2/scripts/benchmarks/README.md): commands,
  scope, scoring rubric and cache/download behavior.
- [`review-assessments.json`](https://github.com/acattelan77/jotit/blob/v2.0.2/scripts/benchmarks/review-assessments.json):
  auditable manual judgments; alternative interpretations can be compared with
  the complete output rather than inferred from a single aggregate score.

Run the core set with `node scripts/benchmark-writing-models.mjs` and the held-out
set with `BENCH_SET=holdout node scripts/benchmark-writing-models.mjs`. Then run
`node scripts/benchmarks/summarize-writing-benchmark.mjs`. Model caches, the
isolated test extension and diagnostic pilot outputs stay in ignored artifacts.
Production extension files and the installed profile are unchanged.
