# Jot it! 2.0 plan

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

Assumptions I made, which Alessandro can change: intermediate 1.x versions are
not tagged or released on GitHub unless he asks (each milestone is checked by
loading the branch unpacked); ADR numbers are taken at merge time, not reserved
here; the release stays local-first with no new runtime dependency.

## Milestones at a glance

| Milestone | Depends on | Main owner |
|---|---|---|
| M0 Baseline | none | Alessandro |
| M1 Foundations | M0 | Claude |
| M2 Brand refresh | M0 | Claude, choices by Alessandro |
| M3 Layout (Batches B and C) | M2 tokens | Claude |
| M4 Keyboard | shortcut map now; finalised after M3 | Claude, map approved by Alessandro |
| M5 Writing tools: verdict and context menu | M0, M1 `tabs` spike; real text from Alessandro | Claude, verdict by Alessandro |
| M6 Release candidate 2.0.0 | M1 to M5 | Claude, Gate 1 by Alessandro |
| M7 Store launch | M6 | Alessandro |

M1, M2 and M5 can run in parallel. M3 waits for the brand tokens so layout work
is reviewed in the final colours once. M4's shortcut map can be agreed now, but
the editor menus move in Batch C, so menu and palette shortcuts are finalised
after M3. Screenshots come last, from the release candidate.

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

## M3 Layout (Batches B and C)

* **Batch B, side panel.** Word count joins the footer and zoom moves to the
  overflow menu; the formatting toolbar never wraps (least-used tools go to a
  More menu below a width threshold); Library becomes a pressed toggle while
  New note stays the primary action; Select leaves the filter chips. One PR,
  amending ADR-0022 where needed. **Claude.**
* **Batch C, editor.** One ADR first, then three PRs: menus move into the
  header (amends ADR-0014 and ADR-0022, checked from 320 to 2048px); design
  system list rows replace the native list boxes in Projects, Snippets and
  Macros, with keyboard navigation; the command palette shows each command's
  group and shortcut from the same source the menus use. **Claude.**
* Open point carried from the UX doc: Batch C changes menu positions for
  existing users. The release notes say so. **Alessandro** reviews the ADR.

Exit criteria: both batches merged; browser checks pass at every documented
width; no control wraps or overflows at 280px; the palette and menus read
shortcuts from one source, enforced by a test.

## M4 Keyboard

Owned by the "Make Jot it fully keyboard-driven" thread.

* Shortcut map proposal, reviewed now. **Claude** drafts; **Alessandro**
  approves.
* Panel and command-level shortcuts (Chrome commands, ADR-0008) can be
  implemented once the map is approved, because Batch B does not move panel
  commands. **Claude.**
* Editor menu and palette shortcuts, focus order and landmarks are finalised
  after M3, because Batch C moves the menus and rebuilds the list dialogs.
  **Claude.**
* Real-keypress test on Alessandro's Mac and, if available, Windows. Earlier
  shortcut schemes passed synthetic tests and failed on real hardware (see the
  roadmap's resolved entries from 2026-07-10). **Alessandro.**

Exit criteria: every action in the panel and editor is reachable without a
mouse; no new shortcut collides with Chrome or macOS defaults on his machine;
`keyboard-shortcuts.md` matches the shipped map; the real-keypress check is
recorded.

## M5 Writing tools: verdict and context menu

* **Test set.** 20 to 30 passages of Alessandro's own English and Italian
  notes, covering Reorganize, Proofread and Shorten, with Markdown links, code
  and lists. Passages stay out of the repository unless he clears them;
  the repository gets the rubric and the scores. **Alessandro** supplies or
  approves the passages.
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
* **Where the model runs.** The panel and web pages have no model today.
  Options: an offscreen document that hosts the model for all surfaces (adds
  the `offscreen` permission, one more line in the Store justification), or
  routing every request to the editor tab (no new permission, but it opens
  the editor). Recommendation: the offscreen document, recorded in an ADR,
  because it keeps one model instance and works with the panel alone. **Claude**
  writes the ADR; **Alessandro** accepts the extra permission or not.
* **Extension surfaces.** In the panel note and the editor, the command runs on
  the selection and opens the existing review with accept and reject, so
  undo and stale-source protection still apply. **Claude.**
* **Web pages, read-only text.** The menu passes `selectionText` (plain text,
  no Markdown) without host access. The result opens in the side panel for
  review with Copy and Add to note. No Page selections grant is needed for
  this. **Claude.**
* **Web pages, editable fields.** Replacing text inside a page's field (a mail
  compose box, a form) needs a script in the page. With `activeTab`, a
  context-menu click grants that for the one tab without broad host access,
  which ties this to the M1 `tabs` spike. Rich editors in web apps often
  ignore programmatic edits, so this is the least reliable part. Proposal:
  2.0 ships review-and-copy on web pages, and in-place replacement in
  editable fields follows in 2.x unless the spike shows it works on the sites
  Alessandro uses. **Alessandro** decides after the spike.
* **Model not downloaded.** The items stay visible and lead to the Download
  model step in the panel, so the menu explains the feature instead of
  failing silently. **Claude.**
* **Keyboard.** Each writing command is also a Chrome command (user-assignable
  in `chrome://extensions/shortcuts`; only four can have suggested defaults,
  and those are taken) and appears in the editor palette. The shortcut-map
  thread includes them. **Claude.**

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
  using the packaged ZIP. **Alessandro.**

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

* M0: merge PR 8; Page selections and model-download native checks; decide on
  tagging `v1.18.0`.
* M1: accept or reject any degradation from dropping `tabs`.
* M2: choose the accent variant, reading font and signature shape.
* M3: review the Batch C ADR.
* M4: approve the shortcut map; real-keypress check.
* M5: supply or approve real passages; decide each tool's status; accept or
  reject the `offscreen` permission; decide on in-place replacement in web
  page fields; native check of the context menu.
* M6: Gate 1 native QA.
* M7: developer account (any time); approve screenshots and promo tile;
  confirm the `v2.0.0` tag; submit.

## Risks

* **Store review of optional host access and the model download.** Covered by
  the justifications in `store-submission.md`; dropping `tabs` would shorten
  the install prompt further.
* **Batch C and keyboard work collide.** Both touch editor menus. Mitigation:
  the order in M3 and M4, and one shortcut source.
* **Hugging Face CORS.** If Download model needs host access, the
  writing tools depend on Page selections, which is confusing. M0 finds out
  early.
* **Context menu on web pages.** Running the model on page text widens the
  Store's single-purpose and privacy questions. The listing must describe it as
  writing help for the user's own notes and selections, processed on-device.
* **Real-hardware shortcut failures.** Past schemes failed on a real Mac
  after passing synthetic tests; M4 requires a real-keypress check before
  sign-off.
