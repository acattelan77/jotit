# Spec: Local writing tools prototype

[ADR-0024](../decisions/0024-local-gemma-writing-review.md) records dependency,
download and local-inference decisions; [ADR-0025](../decisions/0025-smollm-writing-preservation.md)
supersedes its model choice with SmolLM3 3B. Architecture owns module boundaries,
worker messages and cache locations.

## Start and scope

In the full editor, choose Tools → Local writing tools. The command palette also
offers it. It works with Markdown and plain text. A single nonempty selection
is used; otherwise the whole document is used. Multiple nonempty selections,
empty text and passages over 3,000 characters are refused without truncation.
Choose Reorganize, Proofread or Shorten, and English or Italiano explicitly.
The sidebar continues the same note through Open editor as before.

No model activity happens on startup. Opening the dialog only checks the local
cache. Download model is an explicit action, labeled approximately 1.75 GB, with
model identity, host and Apache-2.0 license visible. Download progress and Stop remain
available. A failed/partial download can be retried. Cached loads do not download
missing data automatically; a cache failure offers the explicit download again.
Unload model releases its worker/GPU memory; Remove download deletes only the
model's caches. Notes and editor recovery are untouched. The model stays loaded
between dialog uses until unloaded, cancelled, or the workspace closes.
Unsupported WebGPU/shader-f16 devices get an error and retain ordinary editing.
The former Gemma download is not reused or automatically deleted. Remove download
targets the current SmolLM3 cache only. No notes/recovery migration is involved.

## Proposals and review

Generation runs in a dedicated local worker. Source text is never changed by
loading, generation, cancellation, failure, rejection or dialog dismissal.
Incomplete output is discarded. The comparison shows Original and Proposed
revision with read-only change highlighting. It is plain source text, with no
execution of model HTML, Markdown or instructions. Proposed changes stay in
memory; they are not saved to the note library or recovery before acceptance.

Accept changes applies the entire reviewed proposal as one undoable edit to the
captured range. It first verifies the active document identity and exact full
source text. A changed document, closed tab, external linked-note update or
mutation lock prevents applying the older proposal. Generate again captures the
current text. Surrounding text and leading/trailing whitespace remain intact.

Before enabling Accept changes, parse the full original and proposed documents
with the existing Markdown parser, including reference definitions outside a
selection. A multiset comparison must retain every link/image destination
(including repeated occurrences), code-block kind/language/literal payload and
fence completeness, and inline-code source. Link labels may be edited while
preserving their destinations. Intact structures may be reordered. Container
indentation and line-ending differences do not count as changed code payloads.
Reference, collapsed, shortcut and angle-autolinks are covered; syntax inside
code is not treated as a link. HTML links and bare URLs without Markdown markup
are outside this structural check. Some equivalent escaping/entity rewrites or
inline-code delimiter changes may be conservatively blocked.

When a structure is lost or changed, keep the read-only comparison visible,
explain the failure and disable acceptance. Reject or generate again remains
available. Repeat the check inside the acceptance helper so bypassing the UI
cannot apply a failing proposal. This structural check does not verify meaning,
dates, obligations, conditions or model correctness.

Rejection and Escape discard the proposal. Changing action/language requires a
new generation. Normal recovery and linked-note synchronization run after acceptance;
writing a disk file still requires Save. Changes may be recorded by an active
editing macro, like other explicit text tools.

## Behavior and limitations

- Reorganize asks SmolLM3 to classify numbered source passages into tasks, deadlines,
  budget, decisions, constraints or other. A constrained JSON response supplies
  assignments; the app renders localized headings and each original passage
  exactly once. Missing assignments go to Other notes/Altre note; invalid IDs or
  categories are rejected. The model never rewrites those passage contents.
  Existing list/code blocks remain intact; paragraphs are split outside fences.
- Proofread corrects spelling, grammar and punctuation using language-specific
  instructions and examples. Small models can still alter phrasing or meaning.
- Shorten is labeled **Shorten (experimental)** in the action chooser, with an
  adjacent warning when selected. It removes repetition and filler; output may
  omit nuance, conditions or dates. Dates, figures
  and obligations must be checked in review. A heuristic flags lost obligation/
  prohibition phrases; it is not a semantic verification guarantee.

Output is capped at 1,536 tokens and 12,000 characters. Context is capped at 4,096
tokens. Generations have a two-minute timeout; downloading/loading allows twenty
minutes. Stop terminates the worker and discards late results; cached data can
be loaded again. No background autocomplete or cloud fallback is included.

## Verification

Pure tests cover targets, language/action prompts, unfinished output, boundaries,
stale-source guards, grouping coverage, Markdown preservation and cancellation. The default browser
suite uses an explicit worker double to check review/accept/reject/undo, selected
Italian text, blocked Markdown loss, experimental labeling, errors/removal,
no automatic network and responsive layout.

`npm run test:writing-model` is an opt-in real-model evaluation. It downloads into an
isolated test profile, tests all three actions and rich Markdown shortening in English and Italian, checks
accept/undo, and records outputs, timings, network requests and screenshots in
ignored artifacts as `writing-evaluation.json`. The older
[Gemma evaluation](../evaluations/local-gemma-prototype.md) remains historical evidence.
Normal CI does not download the model or require a GPU.

`npm run preview:writing` opens the actual prototype with synthetic Italian text
in that isolated profile. It loads existing cached model data but never starts
a download automatically. Existing Chrome profiles and notes are untouched.

A separate [Qwen3.5/SmolLM3 comparison](../evaluations/writing-model-benchmark.md)
benchmarks 30 synthetic cases using the same writing prompts and grouping path.
A matched [Gemma 3 1B/SmolLM3 3B comparison](../evaluations/gemma-smol-writing-benchmark.md)
reruns the same 30 cases with fresh responses for both models. The comparison
runner is development-only. Its recommendation led to ADR-0025; the production
extension now includes the pinned SmolLM3 runtime, while model weights remain optional.
