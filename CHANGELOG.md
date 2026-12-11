# Changelog

User-facing changes to Jot it!, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions match
`manifest.json`. Releases before 1.9.0 are recorded only in the git history
and `docs/handoffs/log/`.

## [2.1.1] — 2026-12-11

GitHub release only.

### Fixed

- Single-pane full-tab Markdown/text notes use the browser page scrollbar rather
  than a scrollbar inside the writing page. Navigation/tools and file actions stay
  visible; source-relative scroll recovery and independent multi-pane views remain.
- Added space between Saved items and New item in Snippets and templates, with
  matching list/button widths on desktop and narrow layouts.

## [2.1.0] — 2026-12-11

GitHub release only.

### Removed

- Experimental AI Proofread, Reorganize and Shorten, their download/review UI,
  offscreen host, model runtime and inference dependencies. The offscreen
  permission and WebAssembly CSP exception are no longer requested.
- AI-only benchmarks, model compilation and review-test fixtures. Historical
  evaluation reports remain available for previous releases.

### Unchanged

- The full-tab editor and its text/file features, including projects, macros and
  folder replacement. These remain secondary workspace tools behind the core
  browser note-taking workflow.

### Fixed

- Deleting the active note now clears its draft and editor state, including in
  bulk deletion, so New note and reloading do not retain a deleted-note conflict.
  Pending saves are drained and a failed deletion keeps the note available.
- Repeated Save, Save As, library-row and bulk exports preserve existing Markdown
  and image files. Image links use the actual collision-suffixed attachment names.

## [2.0.2] — 2026-12-11

GitHub release only.

### Changed

- The centered editor writing surface and Markdown preview extend to the bottom
  of their panes without a page-ending gap above the status bar.
- Editor line-number columns fit their digits with less empty space.
- Build the local writing-model WASM from pinned licensed sources, with recorded
  compiler inputs, licence notices and real-model compatibility checks. Model
  weights and writing behavior are unchanged. See the [build record](https://github.com/acattelan77/jotit/blob/v2.0.2/docs/evaluations/source-built-writing-wasm.md).

## [2.0.1] — 2026-12-11

GitHub release only. The bundled writing-model WASM is unchanged from 2.0.0;
its redistribution/build-provenance evidence gap remains unresolved. See the
[security assessment](https://github.com/acattelan77/jotit/blob/v2.0.1/docs/security/v2-assessment.md#github-201-follow-up--2026-12-11).

### Added

- A centered, adjustable writing page for Markdown and plain text in the editor.
  Drag the ruler edges or use View → Writing width for presets and a custom width.
  The default is 816px; your choice is remembered and fits smaller panes automatically.

## [2.0.0] — 2026-12-11

GitHub release only. Items marked provisional remain subject to the 2.0 build review
([docs/plan/v2-review-guide.md](docs/plan/v2-review-guide.md)).

### Added

- Back up notes and Restore backup in Library and the panel command palette.
  One portable file preserves note text, inline images, metadata and the active
  draft. Restore keeps existing notes and saves differing versions separately.

- Keyboard first: every panel and editor action has a key or is in the
  command palette, from one shared command list. The Keyboard shortcuts
  dialog (Cmd/Ctrl+/ or ? in the panel) lists every key and has a Test keys
  mode that shows which keys actually reach Jot it! on your computer. The
  new panel and editor keys are provisional.
- A Jot it! right-click menu. On a web page selection: Send selection to
  Jot it!, Proofread, Reorganize and Shorten. In the side panel note and the
  editor: Proofread, Reorganize and Shorten on the selected text. On web pages
  the suggestion opens in the side panel to copy or add to your note; the
  page itself is not changed.
- Proofread, Reorganize and Shorten are also commands in the panel and editor
  palettes. The panel shows Proofread changes word by word.
- Choose the writing font for notes: Serif (default), Sans serif or
  Monospace, from the panel's Text size and font menu, the editor's status
  bar or the command palette. The choice is shared by the panel and the
  editor; code files always stay monospace.

### Changed

- Removed unused HTML-conversion code left behind by the shared Markdown editor.

- The editor's File, Edit, View and Tools menus moved into the header next to
  the Jot it! name, and the Files button now starts the tab row. On wide
  windows this removes a whole toolbar row; below 1100px the menus sit on a
  second header row as before.
- Projects, Snippets and Macros use the same list rows as Quick Open instead
  of the system list boxes, with arrow keys, Home/End and type-ahead.
- The command palette groups commands by menu and shows their shortcuts.
- New look for 2.0 (provisional): marker-yellow main actions and selection
  with dark ink text, the Literata reading font for note content, and a
  marker-tip shape on New note and Save file. Markdown markup in the editors
  follows the same colours in light and dark.
- The panel, the editor and the right-click menu share one copy of the local
  writing model, loaded once in a background extension page (new `offscreen`
  permission). All three writing tools are labelled experimental until the
  real-text evaluation runs.
- The side panel footer is one row: word count, Text size (zoom now opens from
  this button), Save as and Save file. The "Markdown" label is gone.
- The formatting bar no longer wraps on narrow panels or editor windows:
  Inline code, Code block, Highlight and Insert timestamp move into a More
  formatting menu, with their shortcuts shown.
- Library and other pressed toggles use a neutral grey fill, so an open Library
  no longer looks like the New note button. The current line is a faint grey
  instead of yellow, so it is not mistaken for a highlight.
- Select in the library is an icon button next to Import and Export all, and
  only shows when there are notes.
- The side panel note drops the line-number gutter, the visible "Note title"
  label and the dotted focus box; Lock title is a padlock toggle.
- The empty library is centred, with an Import action.
- In the editor, View menu toggles show a check when on, Delete actions in
  dialogs sit apart on the left, the header has a labelled Commands button,
  and the default project is called "No project".

### Fixed

- The Projects dialog uses consistent spacing and aligns its boxes and action
  buttons across columns, while keeping a stacked layout on narrow screens.

- Closing Keyboard shortcuts no longer steals focus from a later keyboard action.

- Queued right-click selections survive a background-worker restart and stay
  queued until an initialized panel in the source window accepts them.
- If a detached window cannot be created, the docked panel is restored best effort.

- Closing a detached window reattaches the docked panel, and page selections
  still reach an open panel, after Chrome has put the extension's background
  worker to sleep.
- Text selections remain visible on the active line in both the sidebar and
  full editor, in light/dark mode and when the editor loses focus.
- The full editor and its dialogs now render at the intended 13px Roboto scale.
  Chrome shrinks text in extension pages to 75% by default, which made dialog
  buttons, labels and the Projects button about 10px.
- Local writing tools has an icon in the Tools menu, and Projects, Snippets and
  Saved macros no longer reuse other items' icons.
- The Tools menu opens under its button instead of being pushed to the window edge.
- Small text in the status bars, folder sidebar, Quick Open, menu shortcuts and
  side panel counts is raised to at least 11-12px; the zoom buttons are larger.
- Library rows keep the pin with the other row actions, so titles align with
  the search field instead of leaving an empty gap.

### Known limitations

- The bundled local-writing WASM retains an unresolved redistribution-licence
  and build-provenance evidence gap. The project owner explicitly accepted this
  uncertainty for this GitHub release; this does not establish licence compliance.
  See the [security assessment](https://github.com/acattelan77/jotit/blob/v2.0.0/docs/security/v2-assessment.md).
- The writing tools have not been evaluated on real text yet and can change
  meaning; review every suggestion before accepting or copying it.

## [1.18.0] — 2026-12-10

### Changed

- Jot it! no longer asks for access to all websites at install. Capturing
  selected page text is now opt-in: turn on **Page selections** in the panel
  and Chrome asks for access first. Turning it off removes the access.
- Exporting a note keeps a web image as a link, instead of failing, when the
  site does not let the extension download it. With **Page selections** on,
  web images are saved as attachments as before.
- The right-click **Send selection to Jot it!** item works without page access.

## [1.17.3] — 2026-12-10

### Changed

- Local writing tools use SmolLM3 3B in place of Gemma 3 1B, with an explicit
  optional download of about 1.75 GB. Review, accept/reject and one-step undo remain.
- Shorten is explicitly marked experimental, with a reminder to check lost
  conditions, dates and nuance.

### Added

- Markdown preservation checks block accepting proposals that lose link/image
  destinations or change/remove code blocks and inline code. Unsafe proposals
  remain visible for review and rejection; original text remains untouched.

### Known limitations

- Writing tools remain a prototype. Shorten can omit conditions, dates or nuance
  even when Markdown checks pass; review meaning before accepting.

## [1.16.0] — 2026-12-10

### Added

- Optional local Gemma 3 1B writing prototype: Reorganize, Proofread and Shorten
  in English/Italian, with explicit model downloading, read-only review,
  accept/reject and one-step undo. Notes never leave the device.

### Changed

- Timestamp is icon-only in both writing surfaces; tooltip and accessible name remain.

### Known limitations

- Local writing tools remain a prototype. Gemma 3 1B can introduce grammar errors
  or alter meaning; review every suggestion before accepting it. Reorganize
  retains original passage wording, though its grouping can be imperfect.
- First use requires an optional model-data download of about 601 MB and a
  WebGPU device with shader-f16 support. There is no cloud fallback.

## [1.15.0] — 2026-12-10

### Added

- Resize Markdown preview by dragging its divider or using the keyboard;
  preferred widths are remembered per workspace.
- Choose the file type and name when creating a file, including Markdown,
  plain text, JSON and other code/data types.

### Changed

- Removed duplicate New document/Open file navigation buttons in the editor.
- Moved Library into the File menu and renamed it Open library.

## [1.14.0] — 2026-12-10

### Changed

- Writing first layout in the sidebar and editor: labeled navigation above,
  grouped editing tools beside the document, and Save as/Save file below.
- Removed duplicate docked branding; detached windows retain one app header.
- Clarified note metadata with a labeled title, Lock title checkbox and one
  date/time trigger. Use current time is inside the picker.
- Grouped shared formatting controls and labeled Timestamp in both editors.

## [1.13.1] — 2026-12-10

### Changed

- Removed the wand icon from Apply transformation; the button uses text only.

## [1.13.0] — 2026-12-10

### Added

- Live offline Markdown preview beside the source, with safe links, task lists,
  tables and inline images; remote images remain placeholders.
- Local snippets and document templates with editable Tab-through placeholders.
- Richer text tools for case/lines, JSON, URL/Base64/HTML and CSV/TSV tables,
  with preflight validation and one-step undo.
- Saved editing macros with recording, rename/delete, caret-relative playback
  and one-step undo; playback validates all steps before changing text.
- Named projects with grouped folders, separate document/settings recovery,
  and safe switching back to the original loose workspace.

### Fixed

- Notes returns to the docked sidebar with the current linked note and closes
  the editor only after successful restoration and recovery saving.
- Removed the "Saved locally" autosave message; explicit save confirmations
  and errors remain.

## [1.12.0] — 2026-12-10

### Added

- Continue the sidebar note in the full editor with **Open editor**. The
  sidebar closes after the note is ready, and body edits stay synchronized
  with the original library note. Reopening the note reuses its editor tab.
- Open **Library** directly from the editor, between the folder icon and
  File. Search saved notes by title, body or source page and continue editing
  the same Markdown note.

### Changed

- New note, Library, Open editor, Save, Save as and Detach are icon buttons
  alongside Jot it!, with command labels on hover and keyboard focus.
- New documents and page-selection copies default to Markdown.
- Removed the autosave introduction, sidebar destination/version footer,
  and routine file/recovery labels in the editor. Autosave, dirty tab
  indicators and error reporting remain available.
- Previously remembered save destinations remain effective after removing
  the footer controls. Save as still chooses a destination for each export.

### Fixed

- Conflicting note edits keep local text and report a conflict instead of
  silently overwriting changes from another editing surface.
- A failed editor launch keeps the sidebar and its text open.
- Closing Library or another navigation dialog with Escape no longer lets
  a delayed focus change interrupt the next command.

## [1.11.3] — 2026-12-08

### Added

- Zoom the writing area from 75% to 200% in the sidebar and full editor.
  Click the percentage to reset to 100%. Both editors share the setting
  and restore it after a reload.

## [1.11.2] — 2026-12-07

### Changed

- Notes and workspace documents in Markdown or Plain text mode use Roboto
  in the writing area. Code and data modes use monospace for alignment.

## [1.11.1] — 2026-12-07

### Fixed

- Moved the sidebar formatting bar directly above the writing area, below
  the note title and date.

## [1.11.0] — 2026-12-07

### Added

- The full editor has nine Markdown formatting controls beside Tools, including
  headings, lists, code blocks, highlighting and timestamps. File also offers
  **New Markdown document**.

### Changed

- The sidebar opens directly to a Markdown note in CodeMirror, with the same
  squared writing surface as the full editor.
- Formatting stays visible while writing. The vertical note menu groups
  library access, Markdown export and other note actions.
- Notes autosave to the library. **Save .md** exports the note, including its
  Markdown body and any attachments.

## [1.10.0] — 2026-12-07

One shared look for the side panel and the editor.

### Changed
- **Side panel and editor share one Material 3 theme**: the same colours,
  font (Roboto), corner shapes, icon buttons, menus and status bar, in light
  and dark. Colours are generated from Chrome's own blues and greys.
- **Simpler side panel header**: New note, Library, Editor and a More (⋮)
  menu. Save .md, Save as…, Copy note to editor and Detach/Reattach moved
  into More; the "Open editor ↗ / Copy note to editor" buttons are gone.
  Exporting a file now takes two clicks, since notes already save to the
  library automatically.
- **The note's title and date read as its heading**, with the note body as
  the only card. The footer is now a status bar, like the editor's.
- **Library**: a rounded search field, a lighter sort menu, filter chips that
  show a ✓ when on, and borderless note rows. Save and Delete appear when you
  hover over or tab to a row (always shown on touch screens). The note that's
  currently open is highlighted, and the header reads "Jot it! | Library".
- **Date picker**: round day cells, the selected day filled, today outlined,
  and larger time buttons.
- The intro tip is rewritten for the new layout, and the page-selection
  action "Edit text ↗" is renamed "Open in editor".
- The editor now uses Roboto instead of Inter; the unused Inter font was
  removed from the package.

### Fixed
- When the editor tab was active, the side panel took its title (for example
  "● Untitled 1.txt — Jot it!") as the note's title. The panel now ignores
  Jot it's own pages.
- The date picker's controls are no longer squashed to 26px tall.

## [1.9.0] — 2026-12-07

### Added
- Editor syntax colouring for XML, Shell (Bash), C/C++, Java, PHP, Go, Rust,
  TOML, INI/Properties and Dockerfile, with filename detection.
- Fenced code blocks in Markdown documents are coloured in their language.

[1.12.0]: https://github.com/acattelan77/jotit/compare/v1.11.3...v1.12.0
[1.11.3]: https://github.com/acattelan77/jotit/compare/v1.11.2...v1.11.3
[1.11.2]: https://github.com/acattelan77/jotit/compare/v1.11.1...v1.11.2
[1.11.1]: https://github.com/acattelan77/jotit/compare/v1.11.0...v1.11.1
[1.11.0]: https://github.com/acattelan77/jotit/compare/v1.10.0...v1.11.0
[1.10.0]: https://github.com/acattelan77/jotit/compare/1770028...8f257a9
[1.9.0]: https://github.com/acattelan77/jotit/commit/1770028
