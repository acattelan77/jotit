# 0027. Quieter note chrome and consistent editor commands

Status: Accepted (amends 0022)
Date: 2026-12-10

## Context

The owner asked for a full UX review with ownership of usability decisions.
Rendering every surface showed chrome that competed with writing in the side
panel and a few inconsistencies in the editor:

- The note's visible "Note title" label repeated the "Untitled note"
  placeholder, and the Lock title checkbox was the only checkbox in the panel
  chrome, although the design system specifies a padlock toggle.
- The panel note showed a line-number gutter. Notes are prose; the gutter costs
  about 20px of a 360px panel.
- CodeMirror's default dotted focus box appeared around both writing areas.
- Projects used three names (Projects, Workspaces, Loose workspace).
- View menu toggles did not show whether they were on; destructive dialog
  actions sat next to Close and the primary action; the Mac-only ⌘ glyph was
  the only header affordance for commands; a lone status-bar refresh button
  duplicated a View menu command.

## Decision

- Side panel: the title label is screen-reader only; Lock title is the
  design-system padlock toggle (a visually hidden checkbox keeps the stored
  behaviour and keyboard access); the note has no line-number gutter. Line
  numbers stay in the workspace, which edits code and long files.
- Both editors: no CodeMirror focus outline; the caret and active line show focus.
- Editor: the default project entry is "No project" (the glossary term Loose
  workspace is unchanged in code and docs); the list label is Projects and the
  action is Open project. View menu toggles show a trailing check when on.
  Delete actions in Snippets, Macros and Projects are left-aligned, apart from
  Close and the primary action. The header shows a labelled Commands button.
  Check files for changes lives in the View menu and command palette only.
- Library empty state is centred with the circular badge and an Import action.

This amends the "labeled title, native Lock title checkbox" and line-number
choices in [0022](0022-writing-first-layout.md).

## Consequences

The panel gains a line of vertical space and reads as one writing surface.
People who referred to note lines by number lose that in the panel; the
workspace still shows them. The padlock is icon-only, so its meaning relies on
the tooltip and accessible name. Tests that click the status-bar refresh
button reach it through the View menu alias.
