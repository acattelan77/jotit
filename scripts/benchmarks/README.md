# Local writing model comparison

Run `node scripts/benchmark-writing-models.mjs` from the repository root.
It uses the installed pinned WebLLM/Playwright dependencies, verifies/downloads
pinned executable WASM into ignored artifacts, then downloads the two pinned
quantized models into an isolated test extension/profile. The default pair
is Qwen3.5 2B/SmolLM3 3B (roughly 2.8 GB of model data). Set
`BENCH_MODELS=gemma,smol` for Gemma 3 1B/SmolLM3 3B (roughly 2.4 GB), plus
browser/cache overhead. Existing profiles, notes and the
production model configuration are untouched.

The core corpus has 18 synthetic cases: three for each action/language combination.
Default execution repeats each twice for each model, for 72 responses.
`BENCH_SET=holdout` runs 12 additional cases (48 responses), bringing the final
comparison to 30 unique cases and 120 responses. An
excluded warm-up precedes measurement. Use `BENCH_MODEL=gemma`, `qwen` or `smol` to run a
single model; `BENCH_REPEATS=1` is available for diagnostics. Results are saved
after every response under `artifacts/writing-model-benchmark/results-*.json`.
Close a prior benchmark using this same isolated profile before rerunning.

Both models use q4f16_1, 4,096 context, 1,536 maximum output tokens, greedy
sampling, seed 42, repetition penalty 1.05, and resetChat before each request.
The writing instructions/examples match the application. Model-specific chat
templates are adapted to each official non-thinking format. Qwen/Smol requests use
`extra_body.enable_thinking=false`; Gemma uses its native non-reasoning format
without an injected thinking prefix. SmolLM additionally needs the correct system
end delimiter and empty-thinking assistant history prefix. The response adapter
removes only a leading **empty** thinking block, never explanations, duplicate
answers or substantive reasoning. Raw responses remain in the evidence.

All measured generations run with browser networking offline. Model loads and
download times are recorded separately. For Reorganize the LLM classifies source
passages; the app renders every passage verbatim. Compare category accuracy
against the corpus's predeclared allowed categories; preservation by the renderer
is not credited as model rewriting accuracy.

Review rubric, fixed before final grading:

- Meaning: preserve owners, amounts, dates, uncertainty, prohibitions, conditions
  and source claims. Do not invent replacements or copy unrelated examples.
- Proofread: fix the planted errors, introduce no new grammar errors, and avoid
  unnecessary changes to already-correct passages.
- Shorten: reduce at least 20% without losing essential information.
- Markdown: preserve required code blocks, inline code and link targets/text;
  do not drop structures during proofreading.
- Output discipline: requested language and edited passage only, without added
  commentary, wrapper tags or duplicate answers. Empty protocol headers are
  tracked separately and safely removed for scoring.

String anchors/fix phrases in the corpus are **diagnostics**, not an automatic
semantic judge. Manual assessments must inspect legitimate paraphrases and the
full output. Repeats are consistency checks, not additional independent cases.
The first Qwen/Smol template-diagnostic run is kept separately and excluded from
that comparison. The Gemma/Smol comparison uses the corrected templates from the
start and fresh measured responses for both models. This is a small
application-specific evaluation, not a general LLM
leaderboard. See the report in `docs/evaluations/` for results and limitations.
Run `node scripts/benchmarks/summarize-writing-benchmark.mjs` after both sets to
write the evidence, summary and paired-output appendix. Pass the same
`BENCH_MODELS` value to the runner for both datasets and to the summarizer:

```sh
BENCH_MODELS=gemma,smol node scripts/benchmark-writing-models.mjs
BENCH_MODELS=gemma,smol BENCH_SET=holdout node scripts/benchmark-writing-models.mjs
BENCH_MODELS=gemma,smol node scripts/benchmarks/summarize-writing-benchmark.mjs
```

The default pair writes `docs/evaluations/writing-model-benchmark-{results.json,outputs.md}`;
Gemma/Smol writes `docs/evaluations/gemma-smol-writing-benchmark-{results.json,outputs.md}`.
Raw datasets and generated summaries include the pair name under ignored artifacts.
