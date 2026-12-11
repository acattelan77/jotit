# 0035. Editor menus in the header, design-system list rows, grouped palette

Status: Accepted, provisional until the 2.0 build review (amends 0014 and 0022)
Date: 2026-12-11

## Context

The UX review of 2026-12-10 (Batch C, "Jot it UX decisions") found three
structural problems in the full editor:

- Four rows of chrome (header, menu bar, tabs, document toolbar) took about
  190px before the first line of text. The menu bar held only File, Edit,
  View and Tools on the left and a Files toggle on the far right.
- Projects, Snippets and Macros used native `<select size>` list boxes: the
  operating system's blue selection and dense rows, the only native widgets
  left in the product.
- The command palette listed every command in one flat list without
  shortcuts, so it taught nothing.

Moving the menus changes where existing 1.x users find them; the release
notes say so. The owner asked for the 2.0 work to proceed without stopping for
approvals and to confirm choices on the final build, so this is provisional.

## Decision

- **Menus in the header.** File, Edit, View and Tools sit in the header after
  the brand, then Quick Open and the Projects, Commands and Notes buttons. From
  1100px everything fits one row and the separate menu bar is gone, about
  45px more for writing. Below 1100px the menus wrap to a second header row,
  which matches the old layout; below 700px labels collapse as before. Menu
  behaviour, focus handling and mirrors are unchanged
  ([0014](0014-compact-editor-interface.md)).
- **Files toggle at the start of the tab strip**, where the sidebar it opens
  sits, instead of the far right of the menu bar.
- **Design-system list rows.** `lib/list-box.mjs` replaces the four native list
  boxes (Projects, project Folders, Snippets, Macros) with a `role="listbox"`
  of rows styled like Quick Open and the library: 13px rows, `--accent-faint`
  for the selected row, one tab stop, `aria-activedescendant`, Up/Down,
  Home/End and type-ahead. It keeps a select-like interface (`value`,
  `options`, `change`) so the dialog controllers barely change.
- **Grouped palette.** Palette items carry a registry group. With an empty
  query the palette lists them under File, Edit, Format, View, Navigate,
  Library, Tools and Help headings in registry order, with shortcuts from
  `lib/shortcuts.mjs`; while filtering, results rank by match and show the
  group as detail text. The side panel palette uses the same grouping.

## Consequences

Wide editor windows gain a row of writing space, and the remaining native
list boxes are gone. Menus move for anyone used to 1.x, and between 700 and
1100px the header still takes two rows. The custom list box has to keep its
keyboard and screen reader behaviour in step with a native one by hand; a
browser check covers End, Home, the selected state and the active descendant.
No storage keys, messages, permissions or manifest fields change.
