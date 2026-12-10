# 2026-12-10 — Compare Gemma 3 1B and SmolLM3 3B

Agent/session: Codex

## What I did

Ran a matched local comparison of Gemma 3 1B and SmolLM3 3B on all thirty frozen
English/Italian Reorganize, Proofread and Shorten cases from the previous
Qwen/SmolLM evaluation. Both models generated fresh responses twice per case,
for 120 measured responses. Extended the development benchmark with a model-pair
selector, pinned Gemma configuration and pair-specific summaries/evidence.
Published the report, paired outputs and raw/normalized evidence in evaluations.

## Why

The owner requested an empirical comparison and recommendation against the
current Gemma 3 1B prototype. The broader matched corpus exposes failures that
the earlier six-case evaluation did not establish. Recommend SmolLM3 3B for this
workflow, retaining review and treating Shorten as experimental. See the report
for the rubric, failures, language breakdown, footprint and limitations.

## Verified

- All 120 responses completed normally, with zero inference network requests
  while browser networking was offline and no runtime errors. Both models had
  thirty identical repeat pairs. No real notes were used or modified.
- Gemma/Smol: category labels 52/60 vs 58/60; planted-error passages corrected
  5/8 vs 8/8; rich shortening Markdown preserved 0/4 vs 4/4; manual acceptable
  rewrites 6/20 vs 15/20. Median generation 0.826 s vs 1.150 s on this Mac.
- Gemma used native non-reasoning formatting; Smol used the corrected native
  non-thinking wrapper. Shared prompts/cases were not tuned to either model.
  The scores are small, unblinded application-specific judgments, not general
  accuracy claims. Every judgment and full output remains available for review.
- `npm test`: 220 passed. Syntax checks passed for all six benchmark scripts.
  `git diff --check` passed. No editor source/bundle changed, so no rebuild or
  production browser-suite rerun was needed.

## Docs updated

[Benchmark report](../../evaluations/gemma-smol-writing-benchmark.md), paired
outputs, machine-readable evidence, benchmark README, roadmap and local-writing
spec links. No production architecture changed and no new dependency was added.

## Left for next time

- No default switch, release, commit/push or installed-extension update was
  requested in this task. Production remains Gemma 3 1B; all evaluation changes
  remain uncommitted alongside the earlier Qwen/Smol benchmark work.
- Reproduce with `BENCH_MODELS=gemma,smol` for the runner, held-out runner
  (`BENCH_SET=holdout`) and summarizer. Commands are in the report/README.
- Raw datasets are `artifacts/writing-model-benchmark/results-gemma-smol.json`
  and `results-gemma-smol-holdout.json`. That ignored directory also owns the
  pinned local runtimes, generated extension and isolated model-cache profile.
  Both benchmark processes exited successfully and browsers are closed. An
  initial held-out launch hit the still-closing core profile's Chromium lock;
  it was rerun after core exit, before any held-out generation. This was not a
  model failure. The separate earlier interactive Gemma preview was left alone.
- Maximum source length is 548 characters. Larger documents, low-memory Macs
  and measured GPU memory remain untested. Other apps were not controlled.
- Gemma sometimes substituted prompt examples/invented content. Smol still
  lost conditions and dates in Shorten; do not infer authorization for silent
  application or treat Markdown checks as proof of preserved meaning.
