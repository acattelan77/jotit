# Jot it! 2.0 plan

Historical 2.0 plan/review: the AI milestone is superseded by
[ADR-0041](../decisions/0041-remove-experimental-ai-writing.md) for 2.1.0.
Use the [current release checklist](../../RELEASE_CHECKLIST.md) and README
for the retained feature set and verification commands.


Date: 2026-12-10. Starting point: version 1.18.0 on `main` (PR 7 merged,
commit `dd4a2e1`), `v1.18.0` not tagged, PR 8 (UX polish and Batch A,
ADR-0027) open. Goal: a 2.0.0 release that is the first Chrome Web Store
submission.

This plan orders the work and says who does each part. It has no dates; it
records dependencies and exit criteria instead. `GO_LIVE_PLAN.md` still owns the
Store gates and the QA checklist, and `docs/plan/store-submission.md` still owns
the dashboard text. This file points to them rather than repeating them.

## Decisions this plan is built on

Alessandro decided these on 2026-12-10:

1. **Brand.** Stay Chrome-native in Jot it!'s own colours. Keep the generated
   Material 3 token system (ADR-0016) and add a marker-yellow accent with dark
   ink text, an openly licensed reading font for note content, and one
   signature shape on the main actions. The current icon stays. Source: the
   doc "Jot it! design system options".
2. **Store timing.** The first Store submission is 2.0. Screenshots are taken
   after the brand refresh.
3. **UX scope.** 2.0 includes UX Batches A, B and C from "Jot it UX
   decisions". Batch A is PR 8.
4. **Writing tools.** Evaluated on real text before launch. If they pass, the
   listing features them; if not, the UI and the listing label them
   experimental.

Alessandro added on 2026-12-10: the writing tools are offered from a context
menu. When he selects text or right-clicks, a Jot it! menu shows writing
commands for what he is doing, in the extension's own surfaces and on web
pages.

Also in scope: full keyboard use (another thread, shortcut map first),
persisting background state across service-worker eviction, testing whether
the `tabs` permission can be dropped, and a neutral "Write or select some text
first." hint.

Decided 2026-12-10: no intermediate releases. All planned features go into a
single 2.0 build, which Alessandro loads unpacked and reviews in one pass.
That one review replaces the separate native checks listed under each
milestone (see "Delivery: one 2.0 build").

Assumptions I made, which Alessandro can change: ADR numbers are taken at merge
time, not reserved here; the release stays local-first with no new runtime
dependency.

## Milestones at a glance

| Milestone | Depends on | Main owner |
|---|---|---|
| M0 Baseline | none | Alessandro |
| M1 Foundations | M0 | Claude |
| M2 Brand refresh | M0 | Claude, choices by Alessandro |
| M3 Keyboard and command registry | PR 8 merged; map approved | Claude, map and Mac check by Alessandro |
| M4 Layout (Batches B and C) | M2 tokens, M3 registry | Claude |
| M5 Writing tools: verdict and context menu | M1 `tabs` spike, M3 registry; real text from Alessandro | Claude, verdict by Alessandro |
| M6 Release candidate 2.0.0 | M1 to M5 | Claude, Gate 1 by Alessandro |
| M7 Store launch | M6 | Alessandro |

M1, M2, M3 and the M5 evaluation can run in parallel once PR 8 is merged. M3
comes before the layout batches because it creates the command registry that
the Batch C menus and palette and the M5 context menu read. M4 also waits for
the brand tokens, so layout is reviewed once in the final colours. The Mac
keyboard check happens once, on the final build, so shortcuts are judged on
the final UI. Screenshots come last.

## Delivery: one 2.0 build

* **Integration branch.** `release/2.0`, cut from `main` once PR 8 is in.
  Every workstream opens its PR against it, with CI on each PR. Merging into
  `release/2.0` needs Alessandro's standing OK, given once.
* **Merge order**, to keep conflicts small: M1 foundations, M3 keyboard and
  registry, M2 brand tokens, M4 Batch B, M4 Batch C, M5 writing tools and
  context menu, then the M6 version bump. Workstreams can be built in
  parallel; only the merges are serialized, and each later PR merges the
  branch in before it lands.
* **Choices without stopping the line.** Where a milestone lists a choice for
  Alessandro (accent variant, reading font, signature shape, Batch C ADR,
  `tabs` outcome, writing-tool status), Claude takes the recommended option,
  records it in the ADR as provisional, and lists it in the review guide.
  He confirms or changes it during the review. One input is needed before
  the build is complete: approval of the shortcut map. The writing-tools
  evaluation uses an openly licensed substitute set (M5).
* **The build.** `npm run package` on `release/2.0` gives the 2.0.0 ZIP, put
  in the project files with a review guide: how to load it unpacked, a
  checklist that merges Gate 1, the Page selections and model-download checks,
  the Mac keypress check and the context-menu check, and the provisional
  choices to confirm.
* **After the review.** Fixes go to `release/2.0` and produce a new build;
  then one PR from `release/2.0` to `main`. Screenshots, the `v2.0.0` tag and
  submission follow (M7).

## M0 Baseline

Close the 1.18 loop so later work starts from a verified base.

* Review and merge PR 8 (Batch A, ADR-0027). **Alessandro.**
* Native checks on real Chrome of what 1.18.0 changed: the Page selections
  permission prompt (grant and revoke) and Download model without host access,
  which depends on Hugging Face's CORS headers. **Alessandro.** If the model
  download fails without host access, Claude fixes it in M1 before anything
  depends on it.
* Decide whether to tag `v1.18.0`. A tag runs the release workflow, so it needs
  his confirmation. **Alessandro.** Not required for 2.0.

Exit criteria: PR 8 merged; the two native checks recorded in
`RELEASE_CHECKLIST.md` as passed or with an issue filed; the tag decision
recorded in the roadmap.

## M1 Foundations

Changes that do not touch the visual design and reduce Store review risk.

* **Background state survives service-worker eviction.** Move
  `detachedWindows` and `openPanelTabs` in `background.js` from in-memory
  `Map`/`Set` to `chrome.storage.session`, rehydrating on start. `debugLogs`
  stays in memory. New ADR amending ADR-0002; update
  `panel-detach-reattach.md` and close roadmap known issue 1. **Claude.**
* **Test dropping `tabs`.** Without it, `chrome.tabs.query` still returns tabs
  but not their `url` or `title`, except for origins the user granted through
  Page selections or for the tab covered by `activeTab` after a user gesture.
  The spike measures what breaks: note title autofill and `pages_visited` while
  switching tabs, the "This site" library filter, and finding the editor's own
  tab (own-extension URLs may still be readable). Outcome is one of: drop
  `tabs` and add `activeTab`, drop it with a documented degradation, or keep it
  with a stronger justification. Recorded in an ADR and in
  `store-submission.md`. **Claude** builds and tests; **Alessandro** decides if
  the result degrades a feature he uses.
* **Neutral writing-tools hint.** ADR-0027 lists the empty-document hint as
  neutral, but PR 8 says "Write or select some text first." still uses the
  error colour (`editor/writing-proposals.mjs` throws it as an error). After PR
  8 merges, make it a neutral hint with Generate disabled until there is text,
  and keep real errors in the error colour. **Claude.**

Exit criteria: `npm test` and `npm run test:browser` pass; an automated check
covers state recovery after a forced service-worker restart; the `tabs` ADR is
accepted; the hint renders in the neutral text colour in light and dark.

## M2 Brand refresh

Make Jot it! recognisable without leaving Chrome's visual family.

* **Prototype.** Two variants of the marker-yellow accent with dark ink text,
  shown on the side panel and editor in light and dark at 280, 360 and 1280px,
  with contrast checked by the token generator (yellow fills need dark text;
  yellow text on white fails contrast and is not used). **Claude.**
* **Reading font shortlist.** Two or three OFL faces for note content only, with
  file size after subsetting and a rendered sample of a real note. Interface
  text stays on Roboto. **Claude** proposes; **Alessandro** chooses.
* **Signature shape.** One Expressive shape on New note and Save file only;
  icon buttons stay circular. **Claude** proposes in the same prototype;
  **Alessandro** chooses.
* **Implement.** Token and CSS changes through `scripts/design-tokens.mjs`;
  ADR amending ADR-0016; `DESIGN_SYSTEM.md` to v4; font licence in the
  packaged notices; `prefers-reduced-motion` respected for any motion. The icon
  is not recoloured or redrawn. **Claude.**

Exit criteria: Alessandro picked a variant, font and shape; the token
staleness test passes; all text and focus indicators meet WCAG AA contrast in
both themes; the package size increase from the font is stated in the PR;
browser checks pass.

## M3 Keyboard and command registry

Owned by the "Make Jot it fully keyboard-driven" thread. The proposal is the
doc "Jot it! keyboard shortcut map (proposal)"
(https://claude.ai/artifact/7mZknhSZS1mDRhQqH7rN5s), approved by Alessandro on
2026-12-10 and bound provisionally in PR 10 (ADR-0030). It lands before the layout batches because they and the context menu read
from the registry it creates.

What the map contains:

* **Global keys, unchanged Chrome commands.** Open Jot it! Mod+Shift+Y, New
  note Mod+Shift+U, Export note Mod+Shift+K, Open library Mod+Shift+L. Every
  other stable action stays an unassigned Chrome command that can be bound in
  `chrome://extensions/shortcuts`.
* **Side panel keys, new, active when the panel has focus.** Command palette
  Mod+Shift+P; shortcuts help Mod+/ (or ? outside text fields); Escape closes
  the topmost overlay and returns focus. Export Mod+S, Save as Mod+Shift+S,
  jump to title and body with Mod+Shift+1 and 2 (Mod+Shift+3 was dropped: it
  is the macOS screenshot key; Open library focuses search), add the
  pending page selection with Mod+Shift+Enter. Formatting shared with Markdown
  files in the workspace: Bold Mod+B, Italic Mod+I, Heading Mod+Alt+1, bullet
  list Mod+Shift+8, numbered list Mod+Shift+7, inline code Mod+E, code block
  Mod+Shift+E, highlight Mod+Shift+H, timestamp Mod+;.
* **Date picker and library.** PageUp and PageDown change month, T today, N
  now, Enter confirms. The library list becomes one tab stop with arrow keys,
  Enter to open, P to pin, E to export, Delete to remove, Space and Mod+A in
  select mode, / or Mod+F for search.
* **Workspace additions.** Open file Mod+O, Save as Mod+Shift+S, Markdown
  preview Mod+Shift+V, split view `Mod+\`, previous and next document
  Alt+PageUp and Alt+PageDown, help from the palette or ?.
* **Discoverability.** Tooltips and `aria-keyshortcuts` show each key; the
  help overlay is generated from the same table and shows live global
  bindings from `chrome.commands.getAll()`; visible focus rings everywhere and
  predictable focus moves.

**One command registry.** The shortcut table becomes the registry for every
command: id, label, group, surfaces, key, and whether it is a Chrome command
or a context-menu item. Handlers, tooltips, the panel and workspace palettes,
the help overlay, the editor menus (Batch C) and the context menu (M5) all read
it, and a test fails if any of them lists a command the registry does not.
**Claude.**

Steps:

* Approve the map, including the ADR that partly supersedes ADR-0008 for
  in-panel keys. **Alessandro.**
* One PR off `main`, rebased after PR 8: registry, panel keymap, palette, help
  overlay, library navigation, date picker keys, workspace additions, focus
  fixes, ADR, spec and browser tests. **Claude.**
* About five minutes of real-keypress checking on his Mac, as part of the
  single build review: keyboard icon in the panel header (or Tools, then
  Keyboard shortcuts… in the editor), then **Test keys**, press each listed
  key once, then **Copy results** and paste the report in the project.
  **Alessandro.**

Keys to watch in that check. On 2026-07-10 Cmd+E did not reach the panel on
his machine because something else had it, and the proposal reuses Mod+E for
inline code; Mod+Shift+H is Chrome's Home page key on Mac; Cmd+Shift+Y can be
taken by a macOS Services shortcut when another app has a selection. Those
three get a fallback key if they fail. The earlier note editor was
contenteditable; the current one is CodeMirror, which is why panel keys are
expected to work now, but only the real check proves it.

Exit criteria: map approved; every action in the panel and editor reachable
without a mouse; the registry test passes; `keyboard-shortcuts.md` matches the
shipped map; the Mac check recorded with no unresolved collision.

## M4 Layout (Batches B and C)

* **Batch B, side panel.** Word count joins the footer and zoom moves to the
  overflow menu; the formatting toolbar never wraps (least-used tools go to a
  More menu below a width threshold); Library becomes a pressed toggle while
  New note stays the primary action; Select leaves the filter chips. One PR,
  amending ADR-0022 where needed. **Claude.**
* **Batch C, editor.** One ADR first, then three PRs: menus move into the
  header (amends ADR-0014 and ADR-0022, checked from 320 to 2048px); design
  system list rows replace the native list boxes in Projects, Snippets and
  Macros, with keyboard navigation; the command palette groups commands
  and shows their keys, read from the M3 registry. The menus move after the
  registry exists, so menu labels and shortcuts come from it too. **Claude.**
  Built as one PR under ADR-0035 (2026-12-11).
* **Writing font choice** (added 2026-12-11 by Alessandro, ADR-0034). Serif
  stays the default; Sans serif and Monospace can be chosen from the panel's
  Text size and font menu, the workspace status bar or either command
  palette. Code files stay monospace. Ships in the 2.0 build. **Claude.**
* Open point carried from the UX doc: Batch C changes menu positions for
  existing users. The release notes say so. **Alessandro** reviews the ADR.

Exit criteria: both batches merged; browser checks pass at every documented
width; no control wraps or overflows at 280px; menus and palette read the M3
registry.

## M5 Writing tools: verdict and context menu

* **Test set.** Decided 2026-12-10: Alessandro's own notes are not used; a
  substitute set stands in. 24 to 30 English and Italian passages from openly
  licensed real-world text, so the evaluation is not synthetic again:
  * Proofread: the pre-edit text of real typo and grammar fixes from English
    and Italian Wikipedia revision histories (CC BY-SA 4.0), so the errors are
    ones people actually made, with the post-edit text as reference.
  * Reorganize and Shorten: Wikipedia and Wikivoyage passages (CC BY-SA 4.0)
    and Markdown from MIT or Apache-2.0 READMEs and issue threads, reshaped
    into note form (bullets, headings, links, inline code, fenced code).
  * Each passage records its source URL, revision and licence. The set is
    committed under `docs/evaluations/` with attribution; CC BY-SA applies to
    those files only, not to the extension code.
  This tests real prose and real errors, but not Alessandro's own writing
  style; the review of the 2.0 build is where he judges that.
* **Run and score.** Same harness and rubric as the 2026-12-10 benchmarks,
  plus a pass threshold agreed before the run (proposal: Proofread fully
  correct on at least 90% of passages, no lost links or code, and Reorganize
  acceptable on at least 80%). **Claude.**
* **Verdict.** Per action: featured, or labelled experimental in the UI and
  listing. Shorten stays experimental unless it clears the bar.
  **Alessandro** decides on the results.

**Context menu.** Today the writing tools exist only in the editor's Tools
menu, and the model runs in a worker owned by the editor page
(`editor/writing-worker.mjs`). The right-click entry "Send selection to Jot
it!" is the only context-menu item. The plan:

* **Menu shape.** One Jot it! parent item with Send selection to Jot it!,
  Proofread, Reorganize and Shorten (each tool labelled experimental if M5
  says so). Items appear only for a text selection or in an editable field.
  The same Chrome context menu serves web pages and the extension's own pages,
  separated with `documentUrlPatterns` so each surface gets the commands that
  make sense there. That extension pages show these items in the native menu,
  including over CodeMirror, must be confirmed in the spike before building.
  **Claude.**
* **Where the model runs.** Decided 2026-12-10: an offscreen document hosts
  one model instance for the panel, the editor and web-page selections. It
  adds the `offscreen` permission and a line in the Store justification.
  **Claude** writes the ADR and moves the worker there.
* **Extension surfaces.** In the panel note and the editor, the command runs on
  the selection and opens the existing review with accept and reject, so
  undo and stale-source protection still apply. **Claude.**
* **Web pages, read-only text.** The menu passes `selectionText` (plain text,
  no Markdown) without host access. The result opens in the side panel for
  review with Copy and Add to note. No Page selections grant is needed for
  this. **Claude.**
* **Web pages, editable fields.** Decided 2026-12-10: 2.0 ships
  review-and-copy only. In-place replacement inside a page's field (a mail
  compose box, a form) needs a page script, `activeTab` and per-site testing,
  because rich web editors often ignore programmatic edits. It moves to 2.x.
* **Model not downloaded.** The items stay visible and lead to the Download
  model step in the panel, so the menu explains the feature instead of
  failing silently. **Claude.**
* **Keyboard and registry.** The menu items are generated from the M3
  registry, so each writing command also appears in both palettes and the
  help overlay, and can be bound as a Chrome command in
  `chrome://extensions/shortcuts` (the four suggested defaults are taken).
  **Claude.**

Exit criteria: results in `docs/evaluations/`; the UI labels and
`store-submission.md` copy match the verdict for each action; the context
menu works in the panel, the editor and on a web page selection in a native
Chrome check by Alessandro; `PRIVACY.md` and the permission justifications
cover the offscreen document and any `activeTab` use; selected page text is
processed on-device only.

## M6 Release candidate 2.0.0

* Bump to 2.0.0 in `manifest.json`, `package.json` and the lockfile; write
  the CHANGELOG entry including the moved menus. **Claude.**
* Update `store-submission.md`: description and screenshots captions for the
  new brand, writing tools per the M5 verdict, permission list per the `tabs`
  ADR. Recheck `PRIVACY.md` against runtime behaviour (Gate 3). **Claude.**
* `npm run package`, `npm test`, `npm run test:browser`, and the release smoke
  test on the packaged ZIP. **Claude** for automated checks.
* Gate 1 native QA on current Chrome stable from `GO_LIVE_PLAN.md` Phase 2,
  using the packaged ZIP, as the single build review. **Alessandro.**

Exit criteria: Gates 1 to 5 in `GO_LIVE_PLAN.md` checked with evidence;
no service-worker or panel console errors in the native pass.

## M7 Store launch

* Developer account, contact email and verification. **Alessandro.** Can
  start at any time; it has no code dependency.
* Screenshots (1280x800) and the 440x280 promo tile from the release
  candidate. **Claude** produces drafts from the packaged build with sample
  notes; **Alessandro** approves or replaces them with captures from his
  Chrome.
* Tag `v2.0.0`, which runs the release workflow. **Alessandro** confirms;
  Claude can push the tag after that confirmation.
* Upload, fill the privacy and permission sections from
  `store-submission.md`, submit, and record the submission in
  `GO_LIVE_PLAN.md` Phase 6. **Alessandro.**
* Post-launch install from the Store and smoke test (Phase 7). **Alessandro**,
  with Claude preparing a patch release if review feedback requires one.

Exit criteria: the extension is approved and published; listing, screenshots,
privacy answers and permission text match 2.0.0; the post-launch smoke test
passes.

## What Alessandro does, in one list

Before the build:

* Merge PR 8, and give a standing OK for merges into `release/2.0`.
* Approve the shortcut map and the ADR-0008 change.
* Decide whether to tag `v1.18.0` (optional).
* Open the developer account (any time).

On the build, in one review pass:

* Gate 1 native QA, Page selections grant and revoke, Download model without
  host access, the Mac keypress check, the context menu in panel, editor and
  on a web page.
* Confirm or change the provisional choices: accent variant, reading font,
  signature shape, Batch C menus, the `tabs` outcome, each writing tool's
  status.

After the review: approve screenshots and promo tile, confirm the `v2.0.0`
tag, submit.

## Risks

* **Store review of optional host access and the model download.** Covered by
  the justifications in `store-submission.md`; dropping `tabs` would shorten
  the install prompt further.
* **Batch C and keyboard work collide.** Both touch editor menus and the
  palette. Mitigation: the registry lands first (M3) and Batch C reads it.
* **Hugging Face CORS.** If Download model needs host access, the
  writing tools depend on Page selections, which is confusing. M0 finds out
  early.
* **Context menu on web pages.** Running the model on page text widens the
  Store's single-purpose and privacy questions. The listing must describe it as
  writing help for the user's own notes and selections, processed on-device.
* **Real-hardware shortcut failures.** Past schemes failed on a real Mac
  after passing synthetic tests; the single build review includes a
  real-keypress check before sign-off.
