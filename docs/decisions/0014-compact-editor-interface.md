# 0014. Compact editor interface and local icons

Status: Accepted
Date: 2026-12-03
Extends: [0011](0011-codemirror-workspace.md), [0013](0013-daily-navigation-and-external-file-checks.md)
Amended by: [0016](0016-shared-generated-material-theme.md) (Roboto and shared theme tokens replace Inter and the editor palette)

Layout amended by [0022](0022-writing-first-layout.md): navigation, editing
and file actions follow the owner-approved Writing first design.
Menu placement amended by [0035](0035-editor-header-menus-and-list-rows.md): File, Edit, View and Tools sit in the header; Files toggle starts the tab strip.

## Context

The growing flat toolbar makes everyday editing difficult to scan, consumes
writing space and becomes several rows of equally weighted buttons. The user
requested a UI/UX redesign with icons.

## Decision

- Organize less frequent actions into native File/Edit/View/Tools disclosure
  menus. Keep file search, commands, notes and frequent editing actions directly
  accessible. Move per-document language, indentation and wrapping into the
  status bar. Provide menus for toolbar actions hidden at narrow widths.
- Add a small bundled `interface.mjs` presentation controller. It owns authored
  inline SVG icons, menu focus/dismissal, action mirrors, temporary explorer
  visibility and active-tab scrolling. File operations and persistence remain
  owned by the existing controllers.
- Menu mirrors synchronously invoke the existing action buttons so picker
  commands keep user activation. Mirror disabled/pressed states from the source
  controls. Extend batch-operation locking to header and status-bar controls.
- Use native disclosure/button semantics, Tab plus optional arrow navigation,
  Escape focus restoration, outside-click/focus dismissal and one open menu.
  Do not claim ARIA menu semantics without a complete menu interaction model.
- Use a locally packaged Inter font, outline icons, color tokens and reduced
  motion support. SVGs are decorative; icon buttons have accessible names and
  tooltips. No new dependency, remote asset, CSP exception or manifest permission.

## Consequences

The editor gains more writing space and a clearer action hierarchy. Some
infrequent actions take a menu selection; the searchable command palette stays
available. Collapsing the explorer only changes presentation, not the folder
handle or recovery session. Native OS/assistive-technology validation remains a
release check, supplemented by automated menu, keyboard and viewport checks.
