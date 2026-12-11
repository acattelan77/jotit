# Roadmap & Backlog

Single place to answer "what's currently being worked on, what's next, and
what's known-broken-but-not-urgent." Keep this current — it's the first
thing an agent checks before picking up work (see
[`AGENTS.md`](../../AGENTS.md)). Stale entries here are worse than no
entries; if you finish or abandon something, update this file in that same
change.

## Now

Writing-surface polish: source and Markdown preview now continue to the bottom
of their panes without a page-ending gap or border above the status bar.
Line-number columns fit the digit count with compact padding, retaining fold
and bookmark controls.

Adjustable workspace writing width merged in PR #29 for GitHub 2.0.1: centered
816px prose pages, ruler drag/keys, presets/custom width and remembered preference,
with automatic fitting in narrow/split/preview layouts. See
[ADR-0039](../decisions/0039-adjustable-writing-width.md) and
[interface spec](../specs/editor-interface.md#writing-width). Release candidate verification passed all 231 unit tests and ten browser
drivers against its 56-file runtime ZIP. GitHub publication uses the version-tag
workflow. Published 2.0.0 is unchanged.

GitHub 2.0.2 integration: PR #31 writing-surface/gutter polish and PR #32
source-built SmolLM3 WASM with recorded build inputs/licences and real-model
verification ([ADR-0040](../decisions/0040-source-built-writing-wasm.md)).
The owner authorized merging, combined verification and GitHub publication;
Chrome Web Store submission remains excluded.

Projects manager spacing polish: the list and creation buttons now share a
12px-spaced column with aligned widths on desktop and narrow screens. Desktop
box bottoms and both creation/folder-action button rows align across columns.

Review PRs [#19](https://github.com/acattelan77/jotit/pull/19)–[#24](https://github.com/acattelan77/jotit/pull/24)
are integrated into `release/2.0`; combined verification and conflict resolutions
are recorded in the [merge handoff](../handoffs/log/2026-12-11-0035-v2-review-integration.md).
After #24, all 228 unit tests and nine browser suites passed again; PR #25
integrated the verified release into main. On 2026-12-11 the owner explicitly
accepted the unresolved S3 WASM licensing/provenance uncertainty for GitHub
2.0.0 publication with the current binary. The decision and remaining evidence
gap are recorded in the [security assessment](../security/v2-assessment.md).
Chrome Web Store submission is not authorized; its gates remain open.

Release-check fix: writing browser fixtures now load from the test checkout,
so all nine suites can run against a runtime-only ZIP. Rebuilding an existing
tag uses the current workflow's fixture and regression without moving the tag
or changing the packaged runtime; see `RELEASE_CHECKLIST.md`.

Jot it! 2.0 is the first Chrome Web Store release. Milestones, owners and exit
criteria are in [v2-plan.md](v2-plan.md) (2026-12-10).

M5 writing tools (2026-12-11, ADR-0031): the model runs in one offscreen
document shared by the panel, the editor and a new Jot it! right-click menu
(Send selection, Proofread, Reorganize, Shorten). Web pages get
review-and-copy in the side panel; the panel and editor get the usual review
with accept and undo. Open: the [real-text evaluation](../evaluations/writing-tools-real-text.md)
has not run (needs WebGPU plus access to Wikipedia and Hugging Face), so all
three tools are labelled experimental; the native right-click check is part of
the 2.0 build review.

Local writing tools now use SmolLM3 3B in 1.17.3 (1.16.0 shipped Gemma): Tools → Local writing
tools, with English/Italian Reorganize, Proofread and experimental Shorten, explicit model
download, read-only review and guarded accept/reject. Reorganize retains passage
wording. See [spec](../specs/local-writing-tools.md) and ADR-0024/0025. Quality remains
experimental; inline autocomplete is not included. Completed
[Qwen/SmolLM](../evaluations/writing-model-benchmark.md) and
[Gemma/SmolLM](../evaluations/gemma-smol-writing-benchmark.md) benchmarks recommend
SmolLM3 3B for the Markdown-first prototype. The migration retains review,
stale-source protection and undo, and blocks accepting lost Markdown link targets
or changed code blocks/inline code. Shorten stays experimental; structural checks
cannot establish semantic equivalence. Longer/varied real-world passages remain
an evaluation gap.

The sidebar and workspace share CodeMirror and Markdown formatting. The
sidebar opens directly to the draft with Writing first navigation: labeled
New note/Library, Open editor/Detach icons, and bottom Save as/Save file buttons. The formatting bar sits at the top of the writing area, below the
note title and date. Notes, Markdown and plain text use the shared writing-font
choice (Serif by default); code files remain monospace. See
[ADR-0017](../decisions/0017-shared-codemirror-notes.md).
Both writing surfaces share a persistent text zoom control.
The sidebar's Open editor icon continues the same Markdown note in the
workspace and closes the sidebar after import; body edits synchronize to the
library and matching draft. New workspace documents default to Markdown.
The editor offers New file with a name/type chooser and Open library inside
File, a resizable Markdown preview remembered per workspace, source-local formatting/tools
and bottom file actions. The sidebar has no destination/version display.
See [ADR-0022](../decisions/0022-writing-first-layout.md) and
[ADR-0023](../decisions/0023-preview-width-and-new-file-controls.md).

CodeMirror workspace, folder workflows and daily navigation implemented on `feat/codemirror-workspace`.
The 1.8.1 editor redesign adds compact menus/icons, status controls and a
collapsible explorer; see [editor-interface.md](../specs/editor-interface.md).
See [editor-workspace.md](../specs/editor-workspace.md) and
[ADR-0011](../decisions/0011-codemirror-workspace.md). Release validation and
Chrome Web Store publication remain separate from implementation.

Chrome Web Store readiness: the 2026-12-10 audit mapped every permission to
its code and drafted listing copy, permission justifications and privacy-form
answers in [store-submission.md](store-submission.md). 1.18.0 makes host access
optional behind the panel's **Page selections** checkbox (ADR-0026). Open:
screenshots, native Gate 1 QA and a native check of the grant flow.

Jot it! is keyboard-driven in the 2.0 line
([ADR-0030](../decisions/0030-command-registry-and-key-test.md)): command
registry, panel keymap and palette, Keyboard shortcuts dialog with a key test,
library arrow navigation, date picker keys and workspace additions. Panel and
workspace keys are provisional until the owner's Mac key test in the 2.0
review.

## Next (suggested, unordered — pick based on what you're actually asked to
do; this isn't a mandate)

- 2.0 work follows [v2-plan.md](v2-plan.md).

## Agreed feature priorities — 2026-12-10

The product owner approved this order after comparing the editor with Sublime
Text and Notepad++, and explicitly added richer text tools. On 2026-12-10 the
owner authorized the full five-feature implementation. All five shipped in
[GitHub release 1.13.0](https://github.com/acattelan77/jotit/releases/tag/v1.13.0); see [editor-productivity.md](../specs/editor-productivity.md) and
[ADR-0021](../decisions/0021-offline-editor-productivity.md). Chrome Web Store
publication and native hardware checks remain separate.

1. **Implemented: Markdown preview** — a local preview alongside the source; keep untrusted
   markup and remote content safe and respect the local-first policy.
2. **Implemented: Snippets and templates** — reusable note/document structures and text
   expansions with placeholders, stored locally.
3. **Implemented: Richer text tools** — extend the existing sort/deduplicate/trim/JSON tools
   with additional case conversions, join/split/number lines, encoding/decoding
   and table cleanup. Transformations should stay undoable and preserve bytes
   on explicit file saves.
4. **Implemented: Editing macros** — record and replay repeatable editing actions, with a
   clear undo boundary. File writes and native command execution need separate
   decisions rather than being silently included in a recorded macro.
5. **Implemented: Named projects** — saved groups of folders, documents and editor settings.

Additional candidates: configurable keymaps, outlines/symbol navigation,
formatters and linters, more encodings and larger-file support. Native terminals,
build commands and OS-level Git integration would need a companion application
or another explicit architectural decision. These additional candidates are
not part of the five-feature implementation.

Fenced code syntax highlighting is already implemented through CodeMirror
(ADR-0015/0017), so it is no longer an outstanding proposed feature.

## Editor follow ups

- Mac/Windows native picker, cross-restart permission, international input,
  accessibility and hardware shortcut validation remain release checks.
- Implemented in 1.8.0: Quick Open, command palette, bookmarks, ten recent folders,
  explicit external-file comparison/reload and preserved local-edit recovery copies.
  See [daily-editor-workflows.md](../specs/daily-editor-workflows.md).
- Keep native Mac/Windows verification recorded separately from automated
  checks; the browser suites do not replace native-device validation.
- Additional file encodings remain future work; editing macros are implemented.
- Implemented in 1.7.0: lazy folder tree/filter/exclusions, cancellable regex
  search, replacement preview/full diff, persisted originals and recovery,
  independent split panes, document comparison and undoable text tools. See
  [folder-workspace.md](../specs/folder-workspace.md) and
  [ADR-0012](../decisions/0012-folder-search-and-replacement-recovery.md).

## Known issues / tech debt backlog

Ordered roughly by how much a change is likely to accidentally interact with
each — not by strict priority. When you fix one, move it to a "Resolved"
section below with the date and a one-line pointer to the fix, don't just
delete it (keeps the history legible instead of silently vanishing).

1. **Hand-rolled YAML frontmatter serialization** (`toYamlString` is just
   `JSON.stringify`) — fine for the current flat-scalar/flat-list usage, will
   break silently if a future field needs real structure. See
   [ADR-0003](../decisions/0003-hand-rolled-markdown-conversion.md).
2. **Version metadata kept in sync by hand** — `package.json` and
   `manifest.json`. A repository-integrity test fails if they drift. The
   visible sidebar version was removed on 2026-12-10, eliminating the third
   copy. The manifest/package/lockfile versions remain the release metadata;
   do not maintain another current-version value in this backlog.
   See `GO_LIVE_PLAN.md`/`RELEASE_CHECKLIST.md` for the manual bump steps.
3. **CSP console warning when overwriting coloured code** — replacing a
   selection of syntax-coloured text makes Chrome's contenteditable try to keep
   the colour with an inline `style` attribute, which the editor's
   `style-src` CSP blocks (logged as a console error). Harmless — CodeMirror
   redraws the line — but it is noise in the console and in browser checks,
   which switch to plain text before overwriting coloured content.

## Security assessment follow-ups

The [2.0 assessment](../security/v2-assessment.md) found no confirmed high or
critical vulnerability. The source-built replacement WASM has recorded source,
licence and inference evidence in the [build record](../evaluations/source-built-writing-wasm.md)
(S3); previously published supplier binaries retain their evidence gap. Rights/source
evidence for app/inline icons remains pending (S6). Content-script storage isolation, passive-message validation
and HTTP attachment policy remain scoped hardening/product follow-ups.
The Roboto OFL notice is now included with the packaged fonts.

## Resolved

- **2.0 candidate bug fixes** — merged into `release/2.0` on 2026-12-11
  ([#19](https://github.com/acattelan77/jotit/pull/19)). Queued selections survive
  worker restart; the queue retains unacknowledged clicks and routes them to the source window
  (ADR-0036). Failed popup creation restores the docked panel best effort;
  closing Keyboard shortcuts preserves focus moved by a newer command.

- **2.0 candidate housecleaning** — merged into `release/2.0` on 2026-12-11
  ([#21](https://github.com/acattelan77/jotit/pull/21)).
  Removed the unused legacy Markdown↔HTML converters/DOM test shim and two
  unused background bindings. Current editing/preview use CodeMirror (ADR-0017/0021).
  Removed an unreferenced screenshot/icon, tightened artifact/secret ignores,
  and aligned current README, glossary and specs with the candidate.

- **2.0 source hygiene** — merged into `release/2.0` on 2026-12-11
  ([#22](https://github.com/acattelan77/jotit/pull/22)).
  Editor defaults and dependency-free `npm run lint`/CI checks cover maintained
  source syntax and whitespace; writing transport statements are expanded
  without changing behaviour. See ADR-0037.

- **Portable note backup/restore for upgrade safety** — 2026-12-11, explicitly
  approved during the 2.0 review and merged into `release/2.0`
  ([#23](https://github.com/acattelan77/jotit/pull/23)). Library JSON backups
  preserve exact note data and the live draft; validated additive restore keeps
  conflicts and protects the current note. See the [backup spec](../specs/note-backup.md)
  and ADR-0038. Identity is unchanged; native Store migration remains release QA.

- **Active-line text selection visibility** — 2026-12-11, unreleased on
  `release/2.0`. Distinct focused/inactive selection colours and a translucent
  active-line fill keep selected text visible. The marker-and-ink palette is
  retained; the core browser suite covers both surfaces, themes and focus states.

- **Background state lost on service-worker eviction** — 2026-12-11, on
  `release/2.0`. `detachedWindows` and `openPanelTabs` are mirrored to
  `chrome.storage.session` by `lib/panel-session-state.js`; `debugLogs` stays
  in memory. See [ADR-0029](../decisions/0029-panel-state-in-session-storage.md).

- **Local artifact and documentation hygiene** — 2026-12-10. Removed superseded
  builds, obsolete isolated browser/model caches and redundant captures/summaries.
  Retained the current release and small evaluation evidence; documented ongoing
  retention in [development.md](../development.md). Consolidated the side-panel
  module map in the glossary, repaired spec indexes and removed stale template,
  shortcut-scope and version-copy wording.

- **Preview resizing and file controls** — 2026-12-10, released in 1.15.0.
  Draggable/keyboard preview widths persist per workspace. File → New file
  offers name/type selection; Open library lives in File, and duplicate
  New/Open navigation buttons are removed. See ADR-0023 and the editor specs.
- **Writing first sidebar and editor** — 2026-12-10, released in 1.14.0.
  Removed duplicate docked branding, clarified metadata and grouped formatting;
  placed navigation above and file actions below writing. See ADR-0022.

- **Text-only transformation button** — 2026-12-10, released in 1.13.1. Removed
  the wand icon from Apply transformation at the owner's request.

- **Notes returns to the sidebar; silent autosave** — 2026-12-10. Notes opens
  the docked panel in the current window, restores the active linked note and
  closes only the editor tab after acknowledgement and recovery saving.
  Failures keep the editor open. Removed autosave success text.
  See [ADR-0020](../decisions/0020-return-to-notes-sidebar.md).

- **Direct sidebar commands and editor Library** — 2026-12-10. Removed the
  destination/version footer and note menu; all six commands are header icons
  with hover/focus labels. Added searchable Library access in the editor,
  opening/reusing linked notes. See
  [ADR-0019](../decisions/0019-direct-note-commands-and-editor-library.md).

- **Continue the same note in the editor** — 2026-12-09. Added the sidebar
  Editor button, durable import before closing, linked-note body synchronization
  and conflict protection. New documents default to Markdown. Removed routine
  file/recovery footer labels while retaining failure reporting and dirty tabs.
  See [ADR-0018](../decisions/0018-edit-the-same-note-in-the-workspace.md).

- **Autosave onboarding banner removed** — 2026-12-09, at the product
  owner's request. Removed the banner, dismissal handling and unused styles.
  See [rich-text-editor.md](../specs/rich-text-editor.md).

- **Editor browser checks failed on macOS** — fixed 2026-12-07. The checks
  pressed `Control+…`, but the app's CodeMirror `Mod-…` shortcuts are Cmd on
  macOS, so undo, palette and document-end presses did nothing (and the folder
  and daily checks timed out waiting). They now press Playwright's
  `ControlOrMeta+…`; all four `npm run test:browser` checks pass on macOS.

- **Save to a remembered folder** — shipped 2026-10-23. The original footer
  control was removed on 2026-12-10; previously saved destinations remain
  effective. Save reports
  permission/write errors instead of using the silent Downloads fallback
  that got the 2026-07-10 folder setting removed. See
  [ADR-0010](../decisions/0010-remembered-save-folder.md) and
  [export-and-save.md](../specs/export-and-save.md#remembered-save-folder).

- **Context-menu "Send selection to Jot it!"** — shipped 2026-08-03.
  Right-clicking selected page text offers a menu item that forwards the
  selection (as `CONTEXT_MENU_SELECTION` via the service worker) straight
  into the note editor as a code block with source link, opening the panel
  first if needed. Added the `contextMenus` permission. See
  [architecture.md](../architecture.md#sending-a-selection-via-the-browser-context-menu).

- **Inline-style CSP warnings from rich-text editing** — fixed 2026-07-29.
  The editor now forces browser editing commands into semantic markup mode
  (`styleWithCSS = false`) and strips any transient `style` attributes from
  restored or edited editor content. The manifest CSP remains strict
  (`style-src 'self'`, no `unsafe-inline`); see
  [rich-text-editor.md](../specs/rich-text-editor.md).

- **Blank lines accumulated between list items after reopening a note from
  the Library** — fixed 2026-07-15. The Markdown restore converter no longer
  turns list-item separators into `<br>` elements inside `<ul>`/`<ol>`, and
  it collapses separators already persisted by the old round-trip behavior.
  Bullet and numbered list round trips are covered by regression tests; see
  [rich-text-editor.md](../specs/rich-text-editor.md).

- **Native side-panel modules and encapsulated state** — fixed 2026-07-11.
  `sidepanel.js` is now a native-module entry point over cohesive state,
  storage, date/time, date-picker, and export-service modules. The extension
  remains static, dependency-free, and unbundled; module behavior and import
  integrity are covered by Node tests. This supersedes the former single-file
  decision; see [ADR-0009](../decisions/0009-native-sidepanel-modules.md).

- **Repository review correctness and debt fixes** — fixed 2026-07-11.
  Autosaves are serialized, persist a newly-created library id back into the
  draft, preserve pin metadata, and retain image-only notes. Per-note export
  history is now explicit rather than temporarily swapping live global state;
  remote images are fetched once and use their validated MIME extension.
  Image metadata and export-package construction are shared, the dead
  `PANEL_STATE`/`DETACH_PANEL` paths and no-op content-script lifecycle sends
  are removed, the title-restore focus race is guarded until initialization,
  and repository-integrity tests now catch missing DOM ids and manifest files.

- **Chrome-managed keyboard shortcuts for stable Jot it! commands** — shipped
  2026-07-11. The extension now declares four suggested defaults (Open, New,
  Export, Library) and exposes the remaining stable toolbar, date, selection,
  and library actions as user-assignable commands in
  `chrome://extensions/shortcuts`. The service worker forwards commands to an
  already-open panel rather than relying on the page-level `keydown` layer
  that repeatedly failed on the product owner's real machine. File import and
  per-library-row actions remain direct UI controls because they require a
  file-picker gesture or a specific row target. See
  [keyboard-shortcuts.md](../specs/keyboard-shortcuts.md) and
  [ADR-0008](../decisions/0008-chrome-extension-commands.md).
- **Usability-review fixes: onboarding hint, paste default, keyboard
  shortcuts, and library pin/sort/filter/multi-select/import** —
  shipped 2026-07-10, following a structured product usability review (five
  personas, blockers/quick-wins/feature-gap analysis). All items from that
  review's blockers and quick-wins sections were implemented, plus the
  review's higher-ROI feature gaps:
  - First-run onboarding originally explained autosave-to-library in a
    dismissible banner; removed 2026-12-09 at the product owner's request.
  - **Paste no longer defaults to a code block** — reverts the
    2026-07-10 "Paste defaults to code block" entry below for plain-text
    clipboard paste specifically (`insertPastedTextAsPlainText` replaces
    `insertPastedTextAsCodeBlock` in the paste listener); ordinary prose
    was looking broken (unexpectedly monospaced) to first-time users with
    no explanation. Captured page selections (`insertSelectionWithLink`)
    are unaffected — that code-block treatment was for a different reason
    (a quoted external source with a link back to it) and stays. See
    [rich-text-editor.md](../specs/rich-text-editor.md).
  - **Native `prompt()` for links briefly replaced** with an in-panel
    dialog (`#linkDialog`) matching the Material 3 UI — then the toolbar
    Link button itself was removed a few minutes later the same day, once
    it became clear in a real browser that a 10-icon toolbar overflowed
    the panel at its actual width. See the follow-up entry directly below
    for what actually shipped.
  - **Global keyboard shortcuts added**: Cmd/Ctrl+S (Save), Cmd/Ctrl+Shift+S
    (Save As), Cmd/Ctrl+Alt+N (New note — not plain Alt+N, see the macOS
    dead-key note in architecture.md), Alt+L (Library), Escape (closes
    the library, then the date picker, in that priority order). See
    [architecture.md](../architecture.md#keyboard-shortcuts).
  - **Insert-timestamp toolbar button** — plain-text `HH:MM —` at the
    caret, for the meeting-notetaker persona.
  - **Library search placeholder/hint** made explicit about what's
    searched (title, body, visited pages) instead of just "Search saved
    notes...".
  - **Library row action buttons enlarged** 28px → 36px (touch-target
    quick win).
  - **Pin, sort (recently updated/created, title A–Z), and a "this site"
    filter** added to the library. See
    [note-library.md](../specs/note-library.md).
  - **Multi-select + bulk delete** added to the library (previously
    one-confirm-per-note only).
  - **Import a previously-exported `.md` file** back into the library —
    the one feature gap the review flagged as actually threatening the
    "local-first, no cloud backup" trade-off, since it's the only way back
    in after storage eviction/uninstall/machine switch. Deliberately
    scoped to round-tripping this app's own export format, not a general
    Markdown importer. See [note-library.md](../specs/note-library.md).
  - Deliberately **not** built, per the review's own "skip for now" call:
    a manual dark-mode toggle (already auto-follows
    `prefers-color-scheme`) and word-count goals/reading time (scope
    creep away from "quick notes").
  - Verified in a real browser: plain-text paste renders as prose not
    code; Cmd+S exports without triggering the browser's own Save Page dialog;
    Cmd+Alt+N clears the note; Alt+L / Escape open and close the library;
    pin reorders the list and survives a reload; sort-by-title and the
    site filter both produce correct results; multi-select bulk-delete
    removes exactly the selected notes; a round-tripped import (export
    format → parsed back in) preserves title, date/time, body markdown
    (including a bold span and a link), and page history exactly; no
    console errors across the whole pass; all 79 existing unit tests still
    pass unchanged (none of this touched `lib/note-utils.js`).
- **Follow-up same-day fixes from direct user feedback on the above** —
  shipped 2026-07-10, a few minutes after the entry directly above, from
  the product owner reacting to screenshots of the shipped result rather
  than from the original usability review:
  - **Context/title suggestion removed entirely** ("that feature is not
    needed") — the "Use last: `<value>`" button, `contextByHost` storage
    key, and every function/listener that maintained it
    (`updateContextSuggestion`, `rememberContextForHost`,
    `debouncedRememberContext`) are gone. `getCurrentHost()` was kept — the
    library's "this site" filter depends on it independently and has no
    relation to the removed feature. See
    [context-title-suggestion.md](../specs/context-title-suggestion.md).
  - **Toolbar Link button removed** ("remove the link icon to leave room
    for the clock") — the 10-icon toolbar (with the timestamp button added
    minutes earlier) visibly overflowed the panel at its real width. The
    entire link-dialog feature from the entry above (`#linkDialog`,
    `openLinkDialog`/`closeLinkDialog`/`confirmLinkDialog`, its CSS, its
    Escape-chain entry) was removed as dead code along with the button,
    rather than left unreachable. There is no toolbar link-insert control
    anymore — see [rich-text-editor.md](../specs/rich-text-editor.md#links)
    for what still creates a link (page-selection insertion, or typing
    literal `[text](url)` Markdown which converts on the next reload).
  - **A keyboard shortcut for every remaining toolbar command**, shown on
    hover ("Add shortcut for the commands in the toolbar and show the
    shortcut on hover over the icons"): Cmd/Ctrl+E (inline code),
    Cmd/Ctrl+Shift+H (heading), Cmd/Ctrl+Shift+K (code block),
    Cmd/Ctrl+Shift+8/7 (bullet/numbered list — matching Google Docs),
    Cmd/Ctrl+Shift+9 (highlight), Cmd/Ctrl+Shift+; (timestamp). Digit- and
    semicolon-based combos check `event.code` rather than `event.key`
    (Shift+8's `key` is `"*"`, not `"8"`, and that's layout-dependent) —
    see [architecture.md](../architecture.md#keyboard-shortcuts).
  - Verified in a real browser: the toolbar (9 icons, post-Link-removal)
    fits with zero horizontal overflow at the real ~380px side-panel
    width, confirmed both by a forced-width DOM check
    (`scrollWidth`/`clientWidth`) and a visual zoom screenshot; every new
    shortcut triggers its formatting action; no console errors; `node
    --check` on all five JS files passes; all 79 existing tests still pass.
- **Toolbar-command shortcuts remapped from Cmd/Ctrl+Shift+<digit/letter/;>
  to Cmd/Ctrl+Alt+<letter>** — fixed 2026-07-10, after the entry directly
  above shipped and the user tested it on their actual machine (not a
  synthetic-event test harness). Two real collisions surfaced that no
  amount of `dispatchEvent(new KeyboardEvent(...))` testing could have
  caught, because a synthetic dispatch skips real hardware/OS/browser
  capture entirely: **Cmd+E didn't reach the page at all** — it was
  already bound to something else on the user's machine, which activated
  instead — and **Cmd+Shift+; simply did nothing**. Remapped every
  non-Bold/Italic toolbar shortcut to Cmd/Ctrl+Alt+<letter>: H (heading), U
  (bullet list), O (numbered list), C (inline code), K (code block), M
  (highlight), T (timestamp) — the same low-collision pattern New note
  already used successfully (Cmd/Ctrl+Alt+N), and letter-based rather than
  digit/punctuation-based (sidesteps the `event.code`-vs-`event.key`
  workaround the old scheme needed). See
  [architecture.md](../architecture.md#keyboard-shortcuts).
  Verified this time with **real keypresses** in a real browser (not
  synthetic events): all seven new shortcuts correctly triggered their
  formatting action, Bold/Italic unaffected, no external app activated, no
  console errors. Lesson for future shortcut work: synthetic-event testing
  proves the JS branch logic is correct, but cannot prove a key combo
  actually reaches the page on a real machine — that requires an actual
  keypress test, ideally on hardware that isn't a fresh/empty test profile.
- **All keyboard shortcuts removed except Bold/Italic** — fixed 2026-07-10,
  immediately after the entry directly above. Despite that fix being
  verified with real keypresses, the user reported on further testing that
  every shortcut still failed except Cmd/Ctrl+B and Cmd/Ctrl+I — both the
  global app shortcuts (Save/Save As/New note/Library) and the just-remapped
  Cmd/Ctrl+Alt+<letter> toolbar shortcuts. Rather than attempt a third
  scheme, removed all of it at the user's explicit direction ("remove all
  shortcuts. they don't work. only cmd+b and cmd+i work"):
  - `notesInput`'s keydown handler now only checks Bold/Italic.
  - The `document`-level keydown handler reverted to its original,
    pre-2026-07-10 form: Escape closes the date picker, nothing else. The
    library-closing Escape behavior and the Save/Save As/New note/Library
    toggle bindings are gone.
  - Every toolbar/header button's `title`/`data-label`/`aria-label` reverted
    to a plain description with no shortcut hint, except Bold and Italic
    (kept, since those two were confirmed working).
  - Working theory for why only Bold/Italic survived three attempts: Chrome
    contenteditable regions have built-in native handling for Cmd+B/Cmd+I
    regardless of any page-level JS listener, so those two never actually
    depended on this app's own keydown handler reaching the DOM the way
    every other command did. Not confirmed, just the most likely
    explanation given the pattern.
  - See [architecture.md](../architecture.md#keyboard-shortcuts) for the
    consolidated writeup replacing the two sections the two earlier entries
    added. Save/Save As/New note/Library remain fully usable via their
    existing header icon buttons — only the keyboard-shortcut convenience
    layer is gone, not the underlying functionality.
- **Notes are saved to the library automatically — no explicit Save
  required** — shipped 2026-07-10, same day as the note library itself (see
  the entry directly below), superseding that entry's original "only on
  explicit Save/Save As" design per explicit product-owner direction. See
  [ADR-0007](../decisions/0007-autosave-to-library.md). The same debounced
  autosave that already wrote the draft now also keeps the library entry
  up to date (gated on real content, so an auto-filled title alone doesn't
  spawn an empty entry — `hasRealNoteContent()`); Save and Save As are now
  pure disk-export actions with no library involvement at all. Removed two
  "discard unsaved changes?" confirmation dialogs (New note, opening a
  different library entry) since nothing is lost under this model — one
  final synchronous flush write happens right before either action
  (`flushLibrarySync()`). A one-time migration sync also runs in `init()`
  for a draft restored with real *body* content (deliberately checked
  directly rather than via `hasRealNoteContent()`'s title fallback — testing
  found that `init()` isn't a safe context to trust the title signal in, see
  known-issue #10 below). Verified in a real browser: typing alone (no Save
  click) creates a library entry; a reload with only a title and no body
  does not spawn an entry; Save/Save As leave the library entry count and
  content untouched (confirmed exactly one download fires, entry count
  unchanged); New note and opening another entry both correctly preserve
  the just-edited note via the flush, with zero `window.confirm` calls;
  deliberately typing a title with no body still correctly creates an
  entry (the intended exception to "body required").
- **Note library — storage + browsable list + bulk export** — shipped
  2026-07-10. IndexedDB-backed ([ADR-0006](../decisions/0006-note-library-via-indexeddb.md),
  now Accepted), a toggle view (`#libraryView`) with search, open, and
  delete, and a bulk "Export all notes" command reusing the normal per-note
  export path in a loop. One deliberate deviation from the original spec:
  images are stored inline in the Markdown text (same shape as the draft),
  not as separate Blobs — simpler, and IndexedDB's realistic multi-hundred
  -MB-to-GB capacity makes the base64 overhead a non-issue. Verified in a
  real browser: save/re-save-updates-same-entry, search matching body text
  not just titles, open-and-reload round-trip, delete, and both bulk-export
  paths (directory picker and the throttled `chrome.downloads` fallback)
  producing correct per-note folder structure with each note's own
  `pages_visited` frontmatter (not a leaked shared one — a real bug caught
  and fixed during implementation, see
  [note-library.md](../specs/note-library.md)). Details in
  [architecture.md](../architecture.md#note-library-indexeddb) and
  [note-library.md](../specs/note-library.md).
- **No automated test coverage / CI was a no-op** — fixed 2026-07-10. Added
  `test/note-utils.test.js`: 79 tests covering `lib/note-utils.js` (filename
  building, URL/image normalization, and both directions of the
  Markdown↔HTML converter, including a round-trip suite and a hand-rolled
  DOM shim so the `htmlToMarkdown` direction stays testable without adding a
  jsdom dependency — consistent with [ADR-0001](../decisions/0001-static-unbundled-extension.md)).
  `.github/workflows/ci.yml` already ran `node --test`; it now actually
  verifies something. Caught a real, previously-unnoticed bug in the
  process: blockquotes (`> quoted text`) never actually rendered, because
  the `>` → `&gt;` HTML-escape ran before the blockquote regex ever saw the
  literal `>` — confirmed by reverting the fix and watching the test fail.
  Fixed with the same stash/restore pattern already used for code
  protection (see the [ADR-0003](../decisions/0003-hand-rolled-markdown-conversion.md)
  update). This resolves the old known-issue "CI is a no-op" and the "add
  unit tests" backlog item — both removed from their prior sections.
- **Docked panel note changed while switching tabs** — fixed 2026-07-10.
  Normal docked opens now prefer window-scoped side-panel presentation, tab
  activation no longer creates tab-specific panel options, note titles stop
  auto-following active tabs once the editor has content, and visited-page
  history is persisted in `noteDraft` so one Markdown note can accumulate
  sources across multiple articles/tabs.
- **Code blocks + text highlighting** — shipped 2026-07-09. Toggleable
  toolbar buttons for fenced code blocks (`<pre><code>`) and
  Obsidian-style `==highlight==` (`<mark>`), both round-tripping to/from
  Markdown. Along the way, fixed two real contenteditable bugs (empty
  code-block placeholder text losing its tag on select-and-type; Enter
  inside a code block splitting into a new paragraph instead of a line
  break within it) and a latent Markdown-converter bug (code containing
  `**`/`==` getting spuriously bolded/highlighted by later regex passes —
  now protected via a stash/restore mechanism). Syntax highlighting
  (colorizing by language) was explicitly out of scope — see the
  remaining item above. Details in
  [rich-text-editor.md](../specs/rich-text-editor.md).
- **"Saved locally" toast flashing a button shape during fade-out** — fixed
  2026-07-09. `is-ambient`/`is-error` classes were removed in the same tick
  as `is-visible`, snapping the toast back to its default pill styling
  mid-transition. Fixed by deferring the class removal until after the CSS
  transition completes. (`sidepanel.js`, `showToast`.)
- **`pages_visited` frontmatter unreadable/not clickable in Obsidian** —
  fixed 2026-07-09. Was emitted as nested `title`/`url` YAML objects, which
  Obsidian's Properties panel can't type and falls back to raw JSON text
  for. Changed to a flat list of `"[title](url)"` markdown-link strings,
  which Obsidian renders as real clickable links. See
  [ADR-0003](../decisions/0003-hand-rolled-markdown-conversion.md) and
  [export-and-save.md](../specs/export-and-save.md).
- **Paste defaults to code block** — shipped 2026-07-10. Pasted plain text
  wraps in `<pre><code>` via `insertPastedTextAsCodeBlock` (reuses
  `insertBlockElement`). If caret is already inside a code block, text
  appends to it instead of nesting. Image paste handled separately upstream.
- **Selection insertion → code block** — shipped 2026-07-10. The "Add
  selection" button now inserts captured text as a code block with the
  clickable source link as its own paragraph below, matching paste behavior.
- **Clickable links via Cmd/Ctrl+Click** — shipped 2026-07-09. Links in the
  contenteditable editor open via `chrome.tabs.create` (falling back to
  `window.open`) on Cmd/Ctrl+Click, matching Notion/Docs convention.
- **Image paste & export** — shipped 2026-07-09. Clipboard images (data-URI
  or remote) are inserted; `buildObsidianImageExport` rewrites them to
  `attachments/<note>-image-N.<ext>` at export time. Notes with images
  export as a folder.
- **Editor word/character count** — shipped 2026-07-09. Live stats bar
  below the editor using `Intl.Segmenter` for word boundaries.
- **Material 3 design system (v3)** — shipped 2026-07-10 (replacing v2 warm
  theme). Chrome-native palette (cool neutrals, `#0b57d0` accent), Roboto
  font self-hosted, circular icon buttons, flat tonal fills, consistent
  Material 3 shape scale. See `design-system/design-system/DESIGN_SYSTEM.md`.
- **Shared generated theme (v3.1)** — shipped 2026-12-07. One `theme.css`
  for panel and editor, colours generated from Material 3 tonal palettes
  (`npm run tokens`), Roboto in both, matching icon buttons/menus/brand/status
  bar, panel header More menu and note heading. See ADR-0016.
