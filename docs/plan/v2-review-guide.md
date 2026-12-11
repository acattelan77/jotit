# Jot it! 2.0.0: build review guide

Historical 2.0 plan/review: the AI milestone is superseded by
[ADR-0041](../decisions/0041-remove-experimental-ai-writing.md) for 2.1.0.
Use the [current release checklist](../../RELEASE_CHECKLIST.md) and README
for the retained feature set and verification commands.


The single review of the 2.0 build, per `v2-plan.md` ("Delivery: one 2.0
build"). It merges Gate 1 native QA, the checks headless tests cannot do, and
the provisional choices to confirm. Work through it on your Mac in current
Chrome stable, then reply with what to change. Fixes go to `release/2.0` and
produce a new build. After that come the PR from `release/2.0` to `main`,
screenshots, the `v2.0.0` tag and Store submission (M7), each with your
confirmation.

## 1. Load the build

1. Unzip `jot-it-2.0.0.zip` (in the project files under `builds/`).
2. Use a fresh Chrome profile, so the install prompt and first-run state are
   real. If you load it in your usual profile instead, remove 1.x first.
3. Open `chrome://extensions`, turn on Developer mode, choose Load unpacked
   and pick the unzipped `jot-it-2.0.0` folder.
4. Note the install prompt text: it should mention reading browsing history
   (`tabs`, kept by ADR-0032) and not website data.
5. Keep the service worker console open (Inspect views: service worker) for
   the whole review. Any red error is a finding.

## 2. What is new to look at first

* **Brand** (ADR-0028): marker-yellow main actions, ink text, Literata in
  notes, marker-tip shape on New note and Save file. Check light and dark.
* **Side panel layout** (ADR-0033, Batch B): one footer row with word count,
  Text size and font ("Aa"), Save as and Save file; the formatting bar keeps
  one row and moves four tools into More when narrow. Drag the panel to its
  narrowest and widest.
* **Editor menus and palette** (ADR-0035, Batch C): File, Edit, View and
  Tools now sit in the editor header next to the Jot it! name (on a second
  header row below 1100px), which moves them from where 1.x users found them.
  Projects, Snippets and Macros use Quick Open style list rows with arrow
  keys and type-ahead, and the command palette groups commands by menu with
  their shortcuts.
* **Writing font** (ADR-0034): switch Serif, Sans serif and Monospace in the
  panel and check the editor follows.
* **Selection on the active line**: select a word on the line with the
  cursor, in the panel and the editor, focused and after clicking a toolbar
  button. The selection must stay visible.

## 3. Keyboard (ADR-0030)

1. In the panel press Cmd+/ (or ? outside the note) to open Keyboard
   shortcuts. Every action should be listed.
2. Choose **Test keys** and press each binding marked new. Each one that
   arrives gets a tick. Write down any that do not: those keys get replaced.
3. Repeat in the editor with ? and Test keys.
4. In `chrome://extensions/shortcuts` confirm the four defaults (Open,
   New note, Save note, Open library) and that the rest can be assigned.
5. Use the panel for a few minutes without the mouse: new note, write, format,
   open the library, open a note, save, open the date picker.

## 4. Right-click menu and writing tools (ADR-0031)

Headless Chrome cannot open the native context menu, so this is checked only
here.

1. On a normal web page, select a sentence and right-click. Expect a Jot it!
   submenu with Send selection to Jot it!, Proofread, Reorganize and Shorten,
   each writing tool marked "(experimental)".
2. Send selection to Jot it!: the text goes into the note with the page link,
   with **Page selections** off.
3. Proofread on the page selection: the side panel opens with a review. The
   first time it offers Download model (about 1.75 GB). Download, then check
   the word-by-word changes, Copy and Add to note. The page itself must not
   change.
4. In the panel note, select text and right-click: the Jot it! submenu shows
   the three writing tools. Run Reorganize, then Accept, then Cmd+Z to undo.
5. In the editor, select text and right-click: same three tools. Run Shorten
   and Reject.
6. Run one tool from the panel and one from the editor back to back: the
   model should load once (no second download or long reload).
7. Try an Italian passage: the review should pick Italian.
8. Click Stop while a suggestion is running: the text stays unchanged.

## 5. Gate 1 native QA

Work through the Behavior section of
[RELEASE_CHECKLIST.md](../../RELEASE_CHECKLIST.md), which mirrors Phase 2 of
[GO_LIVE_PLAN.md](../../GO_LIVE_PLAN.md). The items most likely to differ on
real Chrome:

* **Page selections**: turn it on, accept Chrome's prompt, and without
  reloading the page confirm selecting text shows Add selection. Turn it off
  and confirm new selections are not offered.
* **Model download without page access**: with Page selections off, Download
  model must still complete (it depends on Hugging Face allowing the
  request).
* **Background worker sleep** (ADR-0029): detach the panel, leave Chrome idle
  for a few minutes (or stop the service worker from `chrome://extensions`),
  then close the detached window. The docked panel should come back.
* Export with frontmatter and attachments, Save as, library search and
  Export all, detach and reattach.

## 6. Writing-tools evaluation (decides "experimental")

All three tools ship labelled experimental until this runs and passes
(ADR-0031). It needs WebGPU and access to Wikipedia, Wikivoyage and Hugging
Face, so it runs on your Mac, not in the cloud session.

1. Clone the repository and check out `release/2.0`.
2. Run `npm ci`. If Playwright reports a missing browser, run
   `npx playwright install chromium`.
3. Run `npm run eval:writing`. It downloads the model once (about 1.75 GB)
   and runs 28 passages; expect a few minutes.
4. Commit the results it writes under `docs/evaluations/` (or send them in
   the project). Claude then writes the manual review, reruns the scorer and
   sets each tool to featured or experimental, with the listing copy to match.

The protocol and thresholds are in
[writing-real-text/README.md](../evaluations/writing-real-text/README.md).

## 7. Provisional choices to confirm

Each workstream's choices, the alternatives and how to change them are in
[v2-review-choices.md](v2-review-choices.md): brand, Batch B, Batch C, writing
tools, writing font. Also confirm keeping `tabs`
([ADR-0032](../decisions/0032-keep-tabs-permission.md)), which keeps the
"Read your browsing history" install warning.

## 8. Reply with

* Keys that did not arrive in Test keys.
* Anything broken, with the surface (panel, editor, web page) and the console
  error if there was one.
* Each provisional choice: keep or change.
* Whether to tag `v2.0.0` and merge to `main` once fixes are in. Before the
  tag, the CHANGELOG heading gets its date.
