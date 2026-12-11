# Local Gemma writing prototype evaluation

Historical AI evaluation: the feature and harness were removed in 2.1.0 by
[ADR-0041](../decisions/0041-remove-experimental-ai-writing.md).
Results below describe the earlier model/runtime, not current product capabilities.


Date: 2026-12-10

Historical evaluation of the 1.16.0 prototype. The Gemma configuration is
available at tag `v1.16.0`; current model/configuration decisions live in
[ADR-0025](../decisions/0025-smollm-writing-preservation.md).

## Setup

- Gemma 3 1B instruction-tuned, q4f16_1, WebLLM 0.2.89; pinned revisions in `editor/gemma-config.mjs` at tag `v1.16.0`.
- Actual WebGPU inference on this Mac in an isolated Chromium profile, with shader-f16 supported. Synthetic English/Italian notes only; no existing notes were read.
- Six cases: each of Reorganize, Proofread and Shorten in both languages. Model loading is excluded from generation timings.
- All six generated complete proposals. Every generation made **zero network requests**. Cached model loading and another generation also passed with browser networking offline.
- Real Proofread proposals were accepted and undone in both languages. Deterministic UI tests separately cover rejection, selection boundaries, stale source, cancellation and errors.

## Assessment

The 1B model is useful for experimentation, with mandatory review. These six small samples are not a broad quality benchmark.

- **Proofread:** corrected the deliberately broken grammar in both languages. English also reformatted the date despite instructions to preserve it.
- **Reorganize:** the final approach classifies passages into constrained categories, then the app renders every source passage exactly once without rewriting it. All facts were retained. Classification is imperfect: the client-name prohibition landed in Other notes in both samples, while a review dependency landed in Constraints.
- **Shorten:** English was reduced from 256 to 141 characters; Italian from 281 to 183. English weakened “must not” into “should not”; the review warning flagged this. Italian retained a prohibition but rephrased it; that also triggered the wording warning. These are suggestions to inspect, not assuredly equivalent rewrites.
- Earlier free-rewriting Reorganize attempts dropped information or exhausted the output budget in Italian. Incomplete results were refused. This motivated the source-preserving grouping approach.

A subsequent headed preview produced a different Italian Proofread suggestion
that omitted the auxiliary verb in the first sentence (visible in
`artifacts/gemma-live-review.png`). The six-case output below therefore does not
establish repeatable linguistic correctness, even on the same fixtures.

The prototype does not qualify as unattended editing. Expanding evaluation to longer notes, Markdown structures and more varied Italian before promotion remains necessary.

## Recorded cases

### en — proofread

Generation: 2.67 seconds including UI turnaround. 135 → 131 characters · 2.6 seconds.

Original:

```text
The team have agree to send the report by 14 June. Maria will checks the figures. The budget is €1,500. We must not share client names.
```

Proposed:

```text
The team agree to send the report by June 14th. Maria will check the figures. The budget is €1,500. We must not share client names.
```

### en — reorganize

Generation: 1.15 seconds including UI turnaround. 193 → 291 characters · 1.1 seconds.

Original:

```text
Maria checks the figures. The report is due on 14 June. The budget is €1,500. We decided to use the current template. Luca sends the report after Maria's review. We must not share client names.
```

Proposed:

```text
## Tasks

- Maria checks the figures.

## Deadlines

- The report is due on 14 June.

## Budget

- The budget is €1,500.

## Decisions

- We decided to use the current template.

## Constraints

- Luca sends the report after Maria's review.

## Other notes

- We must not share client names.
```

### en — shorten

Generation: 0.67 seconds including UI turnaround. 256 → 141 characters · 0.6 seconds.

Original:

```text
We would like to make it clear that Maria is responsible for checking the figures. It is important to remember that the report is due on 14 June. The total budget that has been agreed is €1,500. Please also bear in mind that we must not share client names.
```

Proposed:

```text
Maria is responsible for checking the figures. The report is due on June 14th. The total budget is €1,500. Client names should not be shared.
```

Review warning: Obligation or prohibition wording changed. Check that the revision preserves your meaning.

### it — proofread

Generation: 0.80 seconds including UI turnaround. 161 → 158 characters · 0.8 seconds.

Original:

```text
Il team hanno deciso di inviare il rapporto entro il 14 giugno. Maria controllerà i dato. Il budget è di 1.500 euro. Non dobbiamo condividere i nomi dei clienti.
```

Proposed:

```text
Il team ha deciso di inviare il rapporto entro il 14 giugno. Maria controllerà i dati. Il budget è di 1.500 euro. Non dobbiamo condividere i nomi dei clienti.
```

### it — reorganize

Generation: 0.86 seconds including UI turnaround. 233 → 328 characters · 0.8 seconds.

Original:

```text
Maria controlla i dati. Il rapporto va inviato entro il 14 giugno. Il budget è di 1.500 euro. Abbiamo deciso di usare il modello attuale. Luca invia il rapporto dopo la revisione di Maria. Non dobbiamo condividere i nomi dei clienti.
```

Proposed:

```text
## Attività

- Maria controlla i dati.

## Scadenze

- Il rapporto va inviato entro il 14 giugno.

## Budget

- Il budget è di 1.500 euro.

## Decisioni

- Abbiamo deciso di usare il modello attuale.

## Vincoli

- Luca invia il rapporto dopo la revisione di Maria.

## Altre note

- Non dobbiamo condividere i nomi dei clienti.
```

### it — shorten

Generation: 0.86 seconds including UI turnaround. 281 → 183 characters · 0.8 seconds.

Original:

```text
Vorremmo chiarire che Maria è la persona responsabile del controllo dei dati. È importante ricordare che il rapporto deve essere inviato entro il 14 giugno. Il budget totale che è stato concordato è di 1.500 euro. Ricordiamo inoltre che non dobbiamo condividere i nomi dei clienti.
```

Proposed:

```text
Maria è la persona responsabile del controllo dei dati. Il rapporto deve essere inviato entro il 14 giugno. Il budget è di 1.500 euro. Non è consentito condividere i nomi dei clienti.
```

Review warning: Obligation or prohibition wording changed. Check that the revision preserves your meaning.

## Evidence and rerun

`npm run test:gemma` regenerates ignored local `artifacts/gemma-evaluation.json` and `gemma-<language>-<action>.png` captures. It may download approximately 601 MB into its isolated profile. Standard CI runs the review-control tests without downloading model weights or requiring WebGPU.

Model downloads use ordinary GETs to the pinned Hugging Face model and its CDN. The executable WASM stays bundled; no cloud inference endpoint is used.
