# Real-text writing evaluation: set and protocol

Historical AI evaluation: the feature and harness were removed in 2.1.0 by
[ADR-0041](../../decisions/0041-remove-experimental-ai-writing.md).
Results below describe the earlier model/runtime, not current product capabilities.


Purpose: decide, per action, whether Proofread, Reorganize and Shorten are
featured or labelled experimental in Jot it! 2.0 (plan M5, ADR-0031). The
earlier benchmarks used synthetic notes; this set uses real, openly licensed
text instead. Alessandro decided on 2026-12-10 that his own notes are not
used, so this set does not test his personal writing style; the 2.0 build
review is where he judges that.

## What is in the set

28 passages, English and Italian, frozen in `set.json` by
`scripts/writing-eval/build-set.mjs` from the inputs in `sources.json`:

* **Proofread, 12 (6 English, 6 Italian).** The text before a real typo or
  grammar fix in English or Italian Wikipedia, found by edit summary (typo,
  spelling, grammar; refuso, ortografia, grammatica) on a fixed list of pages.
  The builder keeps a revision only when exactly one prose paragraph changed,
  by at most three words on each side, with no digits involved, and the change
  is in the visible text. The fixed paragraph is the reference. One passage
  per page.
* **Reorganize, 8 (4 and 4) and Shorten, 8 (4 and 4).** Sections of Wikipedia
  and Wikivoyage articles, converted to Markdown with wiki links as Markdown
  links, and README sections of MIT or Apache-2.0 packages pinned in
  `package-lock.json` (loglevel, fake-indexeddb, @mlc-ai/web-llm), with code
  blocks and links. Each passage is cut at whole paragraphs to at most 1,500
  characters. For Reorganize the text is reshaped into loose notes (headings
  dropped, one sentence or list item per line), which is the input that tool
  is meant for.

Every case records its source URL, revision or package version, licence,
attribution and the reshaping applied. CC BY-SA 4.0 (Wikipedia, Wikivoyage)
and the package licences apply to those passages only, not to the extension.

## How it runs

```sh
npm run eval:writing
```

This builds `set.json` if it is missing (network: en/it.wikipedia.org and
en/it.wikivoyage.org), runs SmolLM3 3B through the same prompts, grouping and
validation as the extension in an isolated Chromium profile (network:
Hugging Face for the first model download; inference runs with networking
off), and scores the outputs. It needs WebGPU with shader-f16, as the
extension does. Raw results stay in ignored `artifacts/`; the scorer writes
`docs/evaluations/writing-tools-real-text-results.json` and
`docs/evaluations/writing-tools-real-text-outputs.md`.

## Pass thresholds, fixed before the run

* **Proofread:** fully correct on at least 90% of passages, and no lost
  Markdown links or code on any passage. Fully correct means the output equals
  the real fix after whitespace normalisation, or a manual review accepts it
  (fixes the error, adds no new error, changes no meaning, names or numbers).
* **Reorganize:** acceptable on at least 80% of passages. Acceptable means
  every passage lands under a heading a reader would agree with, nothing is
  lost or duplicated, and the result is easier to scan than the input.
* **Shorten:** acceptable on at least 80% of passages, at least 20% shorter
  on every accepted passage, and no lost links or code on any passage.
  Acceptable means no lost fact, condition, date, number, owner or negation.

The manual review goes in `review.json` as `{ "<case id>": { "acceptable":
true | false, "note": "..." } }`, written before reading the scorer's verdict.
An action whose cases are not all decided stays **pending**, and a pending or
failed action stays labelled experimental. The verdict is applied by setting
`WRITING_TOOL_STATUS` in `lib/writing-commands.js`.

## Limits

28 passages are a small sample; a pass is evidence for these kinds of text,
not a guarantee. Wikipedia typo fixes are mostly one-word spelling errors in
encyclopaedic prose, which is easier than hurried meeting notes. README and
travel-guide prose is not meeting notes either, and Reorganize's categories
(tasks, deadlines, budget, decisions, constraints, other) were designed for
meeting notes, so many README passages are expected to land in "Other". The
manual review is by the same assistant that built the tools, not a blinded
panel.
