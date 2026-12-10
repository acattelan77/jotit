# 2026-12-10 — Compare Qwen3.5 2B and SmolLM3 3B

Agent/session: Codex

## What I did

Benchmarked both actual local quantized models for Reorganize, Proofread and
Shorten in English/Italian. Added an opt-in isolated benchmark runner, pinned
model/runtime configuration, synthetic core and held-out corpora, auditable
manual assessments, a result summarizer and reports/evidence under evaluations.
No production code, runtime bundle, model default, release or installed notes changed.

## Why

The owner explicitly requested a local comparison and recommendation. Existing
Gemma evaluation was too small to decide between these alternatives. The final
comparison has 30 unique cases, each run twice per model, for 120 responses.
More weight is given to grammar/Markdown suitability than a small latency gap;
semantic failures are explicitly reported rather than hidden in aggregate scores.

## Verified

- Actual Apple M5 Pro/24 GiB machine, Chromium 159, Apple Metal-3 WebGPU/f16,
  WebLLM 0.2.89 and q4f16_1 weights. Model data totals roughly 2.8 GB and stays in
  ignored artifacts. New executable WASMs were pinned and SHA256-checked locally.
- Final 120 responses completed normally, with zero inference requests while
  browser networking was offline, and no runtime errors. All 30 repeated outputs
  per model were identical in this setup. These are consistency checks, not
  additional independent cases.
- A diagnostic initial run used incomplete native non-thinking formatting. It was
  excluded. Inspected official templates, fixed the system-end/assistant-history
  formatting, and reran both models. Final outputs strip only the leading empty
  thinking protocol block, preserving raw evidence and any substantive commentary.
- Final metrics: category labels Qwen 53/60 vs Smol 58/60; planted-error passages
  fully corrected 6/8 vs 8/8; required shortening Markdown structures preserved
  1/4 vs 4/4; median generation 1.069 s vs 1.124 s. Both changed meanings in
  shortening tests. Recommendation: SmolLM3 3B as the next Markdown-first prototype,
  with mandatory review and Shorten still experimental.
- Existing 220 unit tests, benchmark script syntax checks and `git diff --check`
  pass. Production browser suites were not rerun because no production file changed.

## Docs updated

[Benchmark report](../../evaluations/writing-model-benchmark.md), paired-output
appendix, machine-readable final evidence, roadmap and local-writing spec links.
The report explains the rubric, limitations, failures and recommendation.

## Left for next time

- Local changes are uncommitted. Default remains Gemma 3 1B from 1.16.0; this is
  a benchmark and recommendation, not authorization inferred for a model switch.
- Reproduce core: `node scripts/benchmark-writing-models.mjs`; held-out:
  `BENCH_SET=holdout node scripts/benchmark-writing-models.mjs`; summarize:
  `node scripts/benchmarks/summarize-writing-benchmark.mjs`.
- Cache/profile/generated extension/raw results are under ignored
  `artifacts/writing-model-benchmark/`. The isolated benchmark browsers were
  closed after each run; the earlier interactive Gemma preview was left alone.
- Pilot results remain separately in ignored `pilot-template-results.json` and
  are excluded from final scoring. No model-specific case prompt tuning was used.
- Cases are short synthetic notes, maximum 548 characters. More varied/longer
  notes and headed-browser variability remain untested. Model memory allocation
  was not measured, and other apps were not controlled during timing.
