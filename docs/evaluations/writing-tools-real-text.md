# Writing tools on real text: status

Historical AI evaluation: the feature and harness were removed in 2.1.0 by
[ADR-0041](../decisions/0041-remove-experimental-ai-writing.md).
Results below describe the earlier model/runtime, not current product capabilities.


Date: 2026-12-11

## Result so far

Not run yet. All three tools stay labelled **experimental** in 2.0 until the
evaluation runs and passes (provisional choice 1 in
[ADR-0031](../decisions/0031-offscreen-writing-model-and-context-menu.md)).

The set definition, builder, runner, scorer and thresholds are committed (see
[writing-real-text/README.md](writing-real-text/README.md)), and the README
passages build from the pinned packages. Two things stopped the run in the
cloud session that built this:

* Its network policy refused en.wikipedia.org and huggingface.co, so the
  Wikipedia and Wikivoyage passages could not be fetched and the model could
  not be downloaded. A proposed environment allowing those hosts was
  declined, so the run was not attempted another way.
* It has no GPU. The extension's model needs WebGPU with shader-f16, so even
  with the network the measured runtime would have to be a different
  CPU build of the model, which would not test what ships.

## What it takes to finish

Run `npm run eval:writing` on a machine with WebGPU (Alessandro's Mac ran the
earlier benchmarks) and access to Wikipedia, Wikivoyage and Hugging Face. It
downloads about 1.75 GB once, and the 28 generations take a few minutes on the
earlier benchmark hardware. Then Claude writes the manual review in
`writing-real-text/review.json`, reruns the scorer, sets
`WRITING_TOOL_STATUS` from the verdict and updates this report and the
listing copy in `docs/plan/store-submission.md`.

## Evidence until then

The earlier synthetic benchmarks remain the only measured evidence:
[Gemma 3 1B vs SmolLM3 3B](gemma-smol-writing-benchmark.md) found Proofread
fully correct on 8 of 8 planted-error passages and Reorganize category choices
correct on 58 of 60, while Shorten dropped conditions and dates. Those numbers
come from short synthetic notes and do not decide the 2.0 labels.
