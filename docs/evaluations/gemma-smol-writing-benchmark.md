# Gemma 3 1B vs SmolLM3 3B for Jot it!

Historical AI evaluation: the feature and harness were removed in 2.1.0 by
[ADR-0041](../decisions/0041-remove-experimental-ai-writing.md).
Results below describe the earlier model/runtime, not current product capabilities.


Date: 2026-12-10

## Recommendation

Use **SmolLM3 3B as the next prototype default** for Jot it!'s English/Italian
Reorganize, Proofread and Shorten tools. In this matched local comparison it
classified passages more accurately, corrected more planted grammar errors and
preserved required Markdown structures more reliably than Gemma 3 1B. Gemma was
faster and required a smaller download, but sometimes copied unrelated prompt
examples into the result or replaced the source passage with invented content.

Keep explicit review, accept/reject, stale-source protection and undo. **Shorten
remains experimental**: SmolLM still omitted important conditions and provisional
dates. Its fluent output is not evidence that every source claim survived.
Before a migration, add rejection checks for lost link targets and code blocks;
these checks cannot validate arbitrary meaning or conditions.

The benchmark itself did not change the production Gemma default or installed
notes. The subsequent owner-authorized migration is recorded in
[ADR-0025](../decisions/0025-smollm-writing-preservation.md). The recommendation concerns these specific quantized
models and this workflow, not the entire Gemma family.

## Matched results

The same thirty synthetic cases used in the
[Qwen/SmolLM comparison](writing-model-benchmark.md) were frozen and reused:
five cases per action/language combination, including eighteen core and twelve
previously held-out cases. Both Gemma and SmolLM were run afresh, twice per case,
for **120 measured responses**. Each model produced identical reviewed text in
all thirty repeat pairs. Repeats measure consistency, not independent samples.

| Measure | Gemma 3 1B | SmolLM3 3B |
|---|---:|---:|
| Reorganize: correct category assignments | 52/60 (86.7%) | **58/60 (96.7%)** |
| Proofread: planted-error passages fully corrected | 5/8 | **8/8** |
| Already-correct controls left unchanged | 0/2 | **2/2** |
| Shorten: required Markdown links/code-block structure preserved | 0/4 | **4/4** |
| Manually acceptable rewrites, including meaning/format/task checks | 6/20 | **15/20** |
| Median generation time, all measured responses | **0.83 s** | 1.15 s |
| Weight data in pinned tensor manifest, excluding tokenizer/runtime | **0.56 GB** | 1.73 GB |

The error-correction count covers planted grammar errors, not complete fidelity:
SmolLM fixed the Italian Markdown agreement errors but also weakened a
prohibition. Manual acceptance checks meaning, grammar, required Markdown and
task completion together. It accepts five of ten Gemma proofreading outputs and
one of ten shortening outputs, versus nine and six respectively for SmolLM.
The two already-correct passages are included in those ten proofreading cases.

For Markdown, the four predeclared Shorten cases require links and fenced code;
retaining only the code while losing a required link fails. Case-specific notes
and complete outputs are linked below. Review was unblinded and application
specific; these small denominators do not establish population accuracy.

### English and Italian

| Measure | Gemma English | SmolLM English | Gemma Italian | SmolLM Italian |
|---|---:|---:|---:|---:|
| Correct category assignments | 27/30 | 29/30 | 25/30 | 29/30 |
| Planted-error passages fully corrected | 3/4 | 4/4 | 2/4 | 4/4 |
| Manually acceptable rewrites | 3/10 | 8/10 | 3/10 | 7/10 |

The advantage appeared in both languages. Gemma's Italian failures were
especially conspicuous because it substituted the unrelated Maria/report
example for several different source passages. SmolLM's conditional shortening
failures appeared in both languages too.

### Latency and footprint

| Action | Gemma 3 1B | SmolLM3 3B |
|---|---:|---:|
| Reorganize | 0.83 s | 1.07 s |
| Proofread | 0.74 s | 1.21 s |
| Shorten | 0.95 s | 1.51 s |

These are medians of twenty responses per action/model, including prefill,
decoding and any grammar initialization. Download/load and one warm-up per
model/dataset are excluded; chat is reset before every request. Both models
were interactive on this Mac. SmolLM's roughly 0.32 s overall median cost is a
reasonable trade for the observed quality improvement. Gemma's approximately
0.60 GB total download remains an advantage over SmolLM's approximately 1.75 GB.
Download size is not GPU memory usage; memory allocation was not measured.

## Failures that matter

### Gemma 3 1B

- Left `The package do not include` and `Anna hanno controllato` uncorrected in
  Markdown proofreading, and `lista ... che contengono` unchanged in Italian.
- Replaced an already-correct Italian passage with the unrelated Maria example
  and an invented GitHub repository URL. In other cases it prepended that example
  or retained a code block while replacing the actual instructions. The URL was
  generated text; it was not visited.
- Reformatted an already-correct English date, so neither clean control remained
  unchanged. Some otherwise acceptable grammar fixes also unnecessarily changed
  dates or tense; these are visible in the paired outputs.
- Dropped required specification/ticket links in shortening. One English output
  included a stray closing passage tag. None of the four rich Markdown shortening
  cases preserved every required structure.
- Omitted a provisional target date in English; in Italian it turned an
  unconfirmed target into a firm obligation. Another output weakened `must not`
  into `should not`. The two refund cases missed the 20% shortening target, and
  the Italian one changed cancellation arriving into cancellation occurring.

### SmolLM3 3B

- Corrected Italian agreement errors but changed `Non sovrascrivere` into
  `Non dovremmo sovrascrivere`, weakening the prohibition.
- Omitted the target date and provisional/unconfirmed status in an Italian
  shortening case. An English rewrite introduced a missing article and softer
  prohibition wording.
- Changed `before 09:30` to `by 09:30` and made receipt confirmation ambiguous in
  English. In Italian it dropped the only-if cancellation-receipt condition.
- Misclassified the agenda-link passage in both languages; these were its only
  category misses against the predeclared allowed categories.

Reorganize uses the application's constrained category assignment and copies
each source passage verbatim. Its score measures category choices. Preservation
by that renderer is not evidence that either model can safely rewrite everything.

## Method and limits

- Actual local inference on **Apple M5 Pro, 24 GiB RAM**, Chromium 159.0.0.0,
  Apple Metal-3 WebGPU/f16, WebLLM 0.2.89, q4f16_1 weights.
- Both models used 4,096 context tokens, 1,536 maximum output tokens, temperature
  0, repetition penalty 1.05 and seed 42. Inputs, task instructions and examples
  match `editor/writing-proposals.mjs`; there was no case-specific prompt tuning.
- Each model uses its native chat formatting. Gemma uses its native
  non-reasoning template without injected thinking tokens. SmolLM uses the
  corrected native non-thinking wrapper and `enable_thinking=false`. Only a
  leading **empty** thinking protocol block is removed for review; raw output
  remains in the evidence. No substantive reasoning/commentary is stripped.
- All measured inference ran with browser networking offline: **zero external
  inference requests, zero runtime errors, all 120 responses completed normally**.
  Downloads and model loading occurred before measurement. Only synthetic notes
  were used, in an isolated profile.
- The corpus is short (maximum 548 characters) and covers amounts, owners,
  dates, prohibitions, uncertainty, exceptions, Markdown and clean controls.
  Longer documents, broader domains and the full 3,000-character input limit
  remain untested. The twelve previously held-out cases were not newly hidden
  from this evaluation; all thirty were fixed before this comparison started.
- Codex performed the manual review, not an independent blinded panel or judge
  model. Repeats were identical under this deterministic setup; this does not
  establish general reliability. Other applications, including an earlier Gemma
  preview in a separate profile, were not controlled. Timings are indicative,
  not laboratory GPU measurements.

This matched comparison gives stronger evidence than the earlier six-case
[Gemma prototype evaluation](local-gemma-prototype.md). It exercises a broader
set of failures and directly compares both models under the same conditions.

Official model references: [Gemma 3 1B](https://huggingface.co/google/gemma-3-1b-it)
and [SmolLM3 3B](https://huggingface.co/HuggingFaceTB/SmolLM3-3B). The cards identify
Google's Gemma terms and Hugging Face's Apache-2.0 license respectively. This
benchmark uses the pinned MLC conversions and WASM hashes recorded in the evidence.

## Evidence and reproduction

- [Paired inputs and reviewed outputs](gemma-smol-writing-benchmark-outputs.md)
- [Machine-readable evidence](gemma-smol-writing-benchmark-results.json): all 120
  raw/normalized responses, timings, usage, assignments, settings and source hashes.
- [Benchmark instructions and rubric](https://github.com/acattelan77/jotit/blob/v2.0.2/scripts/benchmarks/README.md)
- [Manual assessments](https://github.com/acattelan77/jotit/blob/v2.0.2/scripts/benchmarks/review-assessments.json)

```sh
BENCH_MODELS=gemma,smol node scripts/benchmark-writing-models.mjs
BENCH_MODELS=gemma,smol BENCH_SET=holdout node scripts/benchmark-writing-models.mjs
BENCH_MODELS=gemma,smol node scripts/benchmarks/summarize-writing-benchmark.mjs
```

Model caches, local executable runtimes, the isolated extension/profile and raw
datasets stay under ignored `artifacts/writing-model-benchmark/`. Close the previous
benchmark browser before starting another run using that profile. Production
bundles and the shipped default remain unchanged.
