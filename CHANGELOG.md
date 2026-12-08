# Changelog

User-facing changes to Jot it!, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions match
`manifest.json`. Releases before 1.9.0 are recorded only in the git history
and `docs/handoffs/log/`.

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

[1.11.3]: https://github.com/acattelan77/jotit/compare/v1.11.2...v1.11.3
[1.11.2]: https://github.com/acattelan77/jotit/compare/v1.11.1...v1.11.2
[1.11.1]: https://github.com/acattelan77/jotit/compare/v1.11.0...v1.11.1
[1.11.0]: https://github.com/acattelan77/jotit/compare/v1.10.0...v1.11.0
[1.10.0]: https://github.com/acattelan77/jotit/compare/1770028...8f257a9
[1.9.0]: https://github.com/acattelan77/jotit/commit/1770028
