# 0022. Writing first across the sidebar and workspace

Status: Accepted
Date: 2026-12-10
Amends: [0014](0014-compact-editor-interface.md), [0016](0016-shared-generated-material-theme.md), [0019](0019-direct-note-commands-and-editor-library.md)
Menu placement amended by [0035](0035-editor-header-menus-and-list-rows.md): File, Edit, View and Tools sit in the header; Files toggle starts the tab strip.

Single-pane prose scrolling and sticky controls are amended by [0042](0042-page-scrolling-for-notes.md).

## Context

The owner found the sidebar header confusing and selected the Writing first
mockup. Chrome already supplies the docked brand header; repeating it and
mixing navigation, exports, title locking and date actions with formatting
obscured their different purposes. The owner also requested matching logic
and style in the full editor.

## Decision

- Separate navigation at the top, note/document details, editing controls beside
  the source and explicit file actions at the bottom. Keep existing commands
  available. Native File menus and the command palette stay. Workspace
  navigation placement is amended by [0023](0023-preview-width-and-new-file-controls.md).
- Rely on Chrome's brand header when docked. Keep one internal brand in detached
  windows and the workspace. Label New note/Library and bottom Save as/Save file;
  use icons/tooltips for secondary workspace navigation.
- Use a ~~labeled title, native Lock title checkbox~~ (amended by
  [0027](0027-ux-ownership-polish.md): placeholder title and padlock toggle) and one compound date trigger.
  Keep the existing custom picker and commands; put Use current time inside it.
  Expose expanded state, selected date/time and keyboard focus restoration.
- Share grouped text/list/code formatting and a Timestamp action through
  the existing formatting toolbar module and editor-surface stylesheet. Keep
  established tokens, fonts, editor behavior and source-based Markdown. The
  original visible Timestamp label is superseded by the concurrent owner request
  recorded in [0024](0024-local-gemma-writing-review.md); its tooltip/name remain.
- Move the editor's formatting/local tools below its document tabs and its
  Save as/Save file actions to the footer. ~~Opening, Library and New document
  are labeled navigation actions.~~ Placement superseded by
  [0023](0023-preview-width-and-new-file-controls.md): use File menu entries.
  Preserve file picker user activation and all
  disabled-state mirrors/mutation locks.
- Treat the old v3.1 static screens as historical references rather than a second
  live UI specification. The interface spec and actual shared components own the
  current layout; browser checks produce light/dark presentation captures.

## Consequences

The command placement in ADR-0019 is superseded; its note identity, Library
integration and remembered destination behavior remain. Metadata and settings
use no new storage keys or messages. No dependencies or permissions are added.
Save still explicitly exports/writes a file; autosave remains silent and local.
The footer uses some vertical space, while removing duplicate branding and form
chrome returns it to writing. ~~On narrow screens tool groups wrap, keeping every
formatting command available.~~ Amended by
[0033](0033-side-panel-layout-batch-b.md): the bar never wraps; the least-used
tools move into a More formatting menu at narrow widths. Native Mac/Windows prompts remain release checks.
