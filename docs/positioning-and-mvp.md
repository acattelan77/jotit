# Jot it! positioning and MVP

Internal recommendation, December 11, 2026. Based on version 2.0.2 at `21f740d`.
This is a proposal for launch focus, not approval to remove shipped features,
change permissions, publish a Store listing, or add measurement code.
Same-day follow-up: active-note deletion and export collisions are fixed in the
working tree with regression coverage. F15/F21 now meet the corresponding MVP
correctness requirements; the published 2.0.2 baseline remains unchanged. Other
product recommendations below remain proposals.
The [inventory](review/feature-inventory.md) owns implementation facts; the
[user review](review/user-review.md) owns retention issues U01–U12.

## Best job today

Help a person **write their own note while moving among browser sources, retain
the note locally, find it again, and export Markdown when it belongs elsewhere**.
The strongest evidence is the cross-tab draft, title preservation, explicit
excerpt-plus-source capture, local searchable Library and Markdown export
(F01/F03/F08/F10/F11/F13/F16). No account or folder setup is needed to begin.

The product can also edit local files and folders. That breadth is implemented,
but it is not evidence that users want another general-purpose editor. Experimental
AI writing was removed in 2.1.0 under [ADR-0041](decisions/0041-remove-experimental-ai-writing.md).
The note should lead; files and longer editing should support that note.

## Positioning options

| Option | Target user | Core job-to-be-done | Main alternative replaced | One-line value proposition | Differentiator to emphasize | Main risk |
|---|---|---|---|---|---|---|
| **A. Local research scratchpad — recommended** | Desktop Chrome users who compare sources and want Markdown files: analysts, project managers, writers, developers | When browsing several sources, keep my observations and excerpts together so I can resume the reasoning and take the result elsewhere | Copy/paste between browser tabs and a separate scratch document, with bookmarks as a source list | Take source-linked Markdown notes beside the pages you browse, keep them locally, and export them as files. | One active authored note across pages; searchable local retention before an explicit export. A useful combination, not a unique invention. | Side-panel notes and local Markdown already exist. Users who mainly archive whole pages have better-aligned clippers. |
| B. Private browser meeting notepad | People who keep browser calls and meeting material open together | Write meeting notes without switching away from the call, then save an owned record | Sticky notes or an existing notes app beside a call | Keep meeting notes beside your browser and export a dated Markdown record. | Dock/detach, date/time, timestamps, local storage and no required account (F02/F04/F08/F16). | No recording, transcript, calendar connection, speaker capture or shared actions. “Meeting assistant” would overpromise; call-specific usefulness is untested. |
| C. Browser-local Markdown and text workspace | Markdown-oriented users who occasionally edit local files | Continue a short browser note into longer writing or local file work without launching another editor | A separate lightweight text/Markdown editor | Start a note beside a page, then continue it in a local full-tab editor. | Linked note handoff, preview, local recovery and explicit disk saves (F23/F25/F27/F33). | Competes with established editors and browser-local file tools; folder replacement/macros/projects pull the roadmap away from capture. |

## Competitive landscape

Checked December 11, 2026 using public Store listings and vendor documentation.
These are **advertised capabilities**, not hands-on competitor tests or privacy
audits. No adoption, conversion, pricing advantage, or market-size inference is
made from listing counts or ratings. Some direct Store URLs initially failed to
load; the accessible listings and vendor pages below support the comparison.

| Alternative | What the source supports | Consequence for Jot it! |
|---|---|---|
| Browser bookmarks + scratch document | This is the target workflow hypothesis, not a researched customer baseline: a saved page link plus commentary kept separately. | Demonstrate a thought, two excerpts and their sources in one note. Do not lead with “save links.” |
| Google Keep Chrome Extension | Its [Store listing](https://chromewebstore.google.com/detail/google-keep-chrome-extens/lpcaedmchfhocbbapmcbpinfpgnhiddi) advertises URL/text/image capture, labels and cross-platform sync. [Google Help](https://support.google.com/keep/answer/3003125?hl=en) documents selected-content capture and editing URL-associated notes on Keep's website. The Help page and listing differ about automatic saving; do not claim a tested autosave advantage. | Local profile storage and explicit Markdown files are meaningful workflow choices, not proof of superiority. Users who need cross-device access may prefer Keep. |
| SidePanel Notes | Its [Chrome Web Store listing](https://chromewebstore.google.com/detail/sidepanel-notes/opjfkjdmkoffehcipdngfhhdcinefifa) describes a side-panel block editor, autosave, search, Markdown copying and dark mode. | Side-panel presence, Markdown and search are category features. They are insufficient as the whole pitch. |
| Local Notes | Its [Chrome Web Store listing](https://chromewebstore.google.com/detail/local-notes/loennakkgfmdgadfjeigfdkbppplncnb) advertises local-folder Markdown, side-panel/tab views, search, clipping, wiki links, backlinks and a graph. | “Local-first Markdown” is not an exclusive differentiator. Jot it! starts without a folder and retains an internal Library; do not falsely describe that Library as ordinary disk files. |
| Obsidian Web Clipper | [Official product page](https://obsidian.md/clipper) and [capture documentation](https://obsidian.md/help/web-clipper/capture) describe extracting pages/metadata, templates, vault/folder destinations and highlights. | Jot it! should lead with writing a running note across sources. Do not claim a superior article clipper or direct vault synchronization. Markdown export is compatibility, not integration. |
| Notion Web Clipper | [Official help](https://www.notion.com/help/web-clipper) documents saving web pages to a selected Notion workspace/page for later reading or editing. | Workspace-centered capture is a different destination choice. Jot it! has no team workspace or Notion connection; it offers local note retention and file export. |
| Apple Notes / generic sticky-note apps | Not audited in this review. Familiarity and preference for an existing app are hypotheses; no specific feature, privacy, price or performance comparison is asserted. | Ask target users what they actually replace before claiming reduced switching or better organization. |

## Recommendation and focus

Choose **A: a local browser research scratchpad with source-linked Markdown export**.
It uses the implementation that requires the least setup and gives the clearest
first-session demonstration: write a conclusion, add evidence from two pages,
close/reopen, then export. It does not depend on GPU availability, model quality,
folder permission, account setup, or a new integration.

The initial audience should already value text files and do short research tasks
in desktop Chrome. Examples are vendor comparisons, technical reading and work
research; “everyone who takes notes” is too broad to validate. Obsidian users can
be an audience without positioning Jot it! as an Obsidian plugin.

Stop claiming or implying:

- An all-in-one notes platform, whole-page clipper, automatic vault sync,
  cross-device access, or a meeting/transcription assistant.
- “Never lose a note,” unlimited storage, automatic external backup, or “no network
  requests.” There are storage limits and user-requested image export requests.
- A freshly chosen Save As folder becomes the default (F18), or complete Markdown
  restore with attachments (F20).
- AI writing assistance. The experimental tools and model runtime were removed
  in 2.1.0 (baseline F40/F41); they are not available features.
- Unique privacy, unique side-panel notes, superior speed, or fewer clicks than
  competitors without comparative testing.

Stop expanding folder automation, projects/macros, additional languages and model
choices for this launch. Keep already shipped tools secondary and maintain their
correctness; this recommendation does not silently remove them or reverse ADRs.
Do not add cloud sync, a graph, tags, or team accounts just to match comparison grids.

## Small launch MVP

“Must have” defines the acceptance criteria for a **new-user launch**, not a claim
that the existing version is unreleased. The public README describes Working
behavior now; unresolved rows below are proposals, not delivery dates.

| Must have | Current inventory status | Gap / launch acceptance |
|---|---|---|
| **1. Write one local note beside a page** | F01/F03/F05/F08/F09 Working in normal paths | Explain one draft across tabs and autosave vs export (U01). Verify native open/reopen on supported Chrome. No account or folder setup in the core flow. |
| **2. Add selected evidence with a source link** | F10/F11 Working code paths; native opening remains a check | Demonstrate the right-click route without host access, manual-open recovery, and optional Page selections. Disclose 4,000-unit cap; add clipping feedback before broad launch (U05/U06). |
| **3. Find and safely manage retained notes** | F13/F14/F15 Working after follow-up | Search title/body/page titles, reopen and pin suffice. Active-note deletion now clears its matching draft and permits New note/reload (U03 resolved). No tag/folder taxonomy needed. |
| **4. Take notes out and recover them** | F16/F17/F20/F22 Working scoped paths; F21 fixed in follow-up | Text Markdown export plus JSON backup/additive restore. Collision-suffixed Markdown/image names and final-path rewriting now preserve prior exports (U04 resolved). Validate profile/identity transfer and show backup guidance (U02/U08). |
| **5. Understand and install the product** | Permission behavior implemented; README now rewritten; Store/media/license items incomplete | Replace public Store/screenshot placeholders, select the project license and clear relevant release asset rights, align listing/privacy copy with actual network/storage facts (U12). Five target users should complete write → capture → find → export without coaching. |

### Should fix before launch

- Make the difference between local retention and file export visible in the first
  minute; the README addresses it, but in-product comprehension remains untested
  (U01/U02). Avoid adding persistent success toasts solely to fill this gap.
- Validate large-image/quota failures without losing access to a valid Library
  copy; keep image-heavy claims out until then (U02). Notes-only JSON backup is
  already implemented; do not invent another backup system.
- Resolve URL-search inconsistency between sidebar and workspace, or keep the
  supported search fields explicit (U09). Broader search ranking is not required.
- Complete physical-key, native context-menu, real permission-dialog and
  detach/reattach checks on declared supported systems (U11). Current automated
  passing tests do not establish native OS delivery.

### Cut or defer

| Item | Disposition |
|---|---|
| Experimental local rewriting and model expansion | Removed in 2.1.0, including model infrastructure and permissions (ADR-0041). No replacement AI feature is part of this MVP. |
| Folder search/replacement, macros, projects, more syntax modes | Already implemented; secondary documentation only. Defer expansion. A full-tab view of the same note is useful, but a general IDE roadmap is not required. |
| Default save-folder management | F18 remains Partial. Do not promise it. Downloads plus explicit Save As delivers the core job; decide restoration after export correctness. |
| Tags/notebooks/backlinks, graph, team sharing, cloud/mobile sync | Absent and outside this MVP. Revisit only with evidence that the chosen audience cannot retain the core habit without them. |
| Article extraction, persistent on-page highlights, audio/transcription and integrations | No current implementation; outside the authored-research-note job. |
| Rich Markdown/vault migration and broad attachment import | Keep JSON backup for faithful note transfer; general import is a separate product decision. |

### Proposed sequence

Deletion/export correctness is now covered by the follow-up. Close first-use explanation gaps, then
complete native acceptance and public assets/distribution details. After launch,
watch whether users return to their notes; address retrieval/destination friction
before adding more editor or AI breadth. The [roadmap](plan/roadmap.md) remains the
execution backlog; this review adds proposals, not implementation claims.

## First 30 days: success signals

No usage analytics exists (inventory data-handling review). These are **proposed
decision thresholds**, not results, forecasts, or industry benchmarks. Do not add
telemetry to obtain them. Recruit a small voluntary pilot, ask participants to
keep a local daily tally, and collect only counts/self-reports they choose to
share. Use aggregate publisher Store statistics when available. Do not request
note text, page URLs, silent event uploads, or identifiable activity histories.

| Signal | Definition | Provisional 30-day threshold | How to measure / limitation |
|---|---|---|---|
| Installs → activated users | In the recruited pilot, successfully installed users who create a content-bearing note and reopen it within 24 hours | At least 60%; first aim for 20 completed pilot installs | Voluntary check-in, installed-user denominator recorded by recruitment. Store installs alone cannot reveal activation; this pilot ratio is not a population-wide conversion rate. |
| Notes per active user | New content-bearing notes per pilot user with at least one create/edit/reopen action that week; exclude imported/test notes | Median at least 3 in week one; inspect repeat use in later weeks | Voluntary local tally. Record distribution and sample size; raw note count can reward unnecessary splitting. |
| Day-7 retention | Activated pilot users who create/edit/reopen a note on day 7 after activation, divided by activated pilot users with a complete seven-day follow-up | At least 30% | Opt-in diary/check-in. Nonresponders reported separately with a conservative lower-bound calculation; do not label missing responses retained. A return just to export/leave is not assumed to be a healthy habit. |
| Store rating | Public rating and substantive review themes after distribution exists | Directional goal at least 4.3/5 with at least 10 ratings | Record count and critical themes; below ten ratings treat the mean as too noisy for a launch verdict. If no Store launch occurs in the period, mark unavailable, not zero. |

Launch quality also requires zero unresolved reports of lost text or changed older
exports in the pilot. One confirmed loss/collision is grounds to fix correctness
before expanding acquisition. If activation is low, inspect first-use comprehension;
if activation is acceptable but D7 is low, examine retrieval and workflow fit before
building more features. A small or self-selected sample is directional evidence.

## Open questions

- Which primary segment will the owner recruit first, and do they actually use a
  separate scratch document today? Positioning A remains a recommendation until tested.
- What are the exact supported Chrome/OS versions for native acceptance? The
  manifest minimum alone is not a complete compatibility matrix.
- The approved delete-active and collision-suffixed export policies are now
  implemented. Native acceptance remains alongside the other OS checks above.
- Is remembered-folder management still desired, and should it remain a post-MVP
  task rather than restoring an obsolete interface by default?
- Who supplies the Store URL, public screenshots, project license decision and
  remaining asset-rights evidence? Current live Store status was not established here.
- Will enough participants voluntarily share counts to evaluate these proposed
  thresholds? Without them, population activation/retention stays unknown.
