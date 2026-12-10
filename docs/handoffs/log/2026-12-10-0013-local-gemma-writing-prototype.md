# 2026-12-10 — Local Gemma writing prototype and icon-only Timestamp

Agent/session: Codex

## What I did

- Implemented Tools → Local writing tools with Gemma 3 1B q4f16_1, explicit
  download/load/unload/removal, English/Italian actions and read-only review.
- Added source-capture guards, proposal rejection, one-step undoable acceptance,
  stale-source refusal, cancellation/timeouts and bounded input/output.
- Reorganize uses model classification into constrained categories and renders
  every source passage exactly once without rewriting it. Earlier free rewrites
  were unreliable, especially in Italian. Proofread and Shorten remain generation
  tasks with explicit review; changed obligation wording gets a heuristic warning.
- Bundled pinned local model WASM and WebLLM worker, with offline hash checking,
  runtime notices and an explicit maintainer re-fetch script. Model data downloads
  are pinned, GET-only and gated; prompts never enter network requests.
- Removed visible Timestamp text in the shared formatting toolbar; tooltip and
  accessible name remain in sidebar and full editor.
- Built an ignored working-tree prototype ZIP/unpacked directory, separate from
  official release artifacts, and opened a headed review preview with synthetic
  Italian text in an isolated Chrome for Testing profile.

## Why

The owner authorized this prototype, English/Italian tests and explicit review
before applying revisions. The concurrent request removed the Timestamp label.
[ADR-0024](../../decisions/0024-local-gemma-writing-review.md) records dependencies,
WASM/CSP, downloads and review boundaries; prior ADRs link to the amendments.

## Verified

- Fresh offline `npm ci`, `npm run build`, **220 unit tests**, all **six browser
  suites**, syntax checks and `git diff --check` pass. Normal CI uses a worker
  double for deterministic review tests and never downloads model weights.
- `npm run test:gemma` completed all six real-model cases on this Mac, with actual
  WebGPU/shader-f16. Generation made zero network requests; cached startup and
  another generation passed with browser networking offline. Accept/undo worked
  on real Proofread proposals in both languages.
- Results and limitations are in the [evaluation report](../../evaluations/local-gemma-prototype.md).
  English Shorten weakened “must not” to “should not”; review flagged it. Grouping
  preserved all source passages but some categories were imperfect. The headed
  Italian preview also introduced a missing auxiliary verb; that variance is
  recorded in the report. This remains
  a prototype, not unattended editing or a broad quality benchmark.
- Reviewed real Italian and deterministic light/dark review captures. Widened
  the dialog for readable comparison; narrow widths fit without page overflow.
- First download hit a transient Cache.add network error. Routing Cache.add
  through the explicit download gate and retrying completed the download;
  subsequent loading was offline. The normal build verifies the 6.3 MiB WASM
  SHA256 and generates notices for prebundled inference dependencies too.

## Docs updated

Architecture, ADR/index/backlinks, local-writing spec, interface spec, roadmap,
privacy policy, README, changelog, release checklist and evaluation report.

## Left for next time

- Changes are local/uncommitted; version remains 1.15.0. No new release or
  installed-extension update was requested in this turn.
- `artifacts/jot-it-local-writing-prototype.zip` and its unpacked directory hold
  all 39 current runtime files. Model weights are not bundled (optional ~601 MB).
- `npm run preview:writing` opens the real prototype in the isolated
  `artifacts/gemma-evaluation-profile`, reusing its cached model without starting
  a download. It shows a synthetic Italian Proofread suggestion. The headed
  preview was left open for owner review; close it before rerunning evaluation
  against the same profile. No real Chrome profile or existing notes were read.
- The preview launcher process waits for the test browser to close. Cached test
  data, raw results and captures are ignored artifacts. See `npm run test:gemma`
  and the spec for rerunning. More varied/longer multilingual testing is needed
  before promoting the model beyond a prototype.
