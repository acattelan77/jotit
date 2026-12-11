# 0033. One footer row, a formatting bar that never wraps, and neutral pressed states

Status: Accepted, provisional until the 2.0 build review (amends 0022 and 0028)
Date: 2026-12-11

## Context

The UX review of 2026-12-10 (Batch B, "Jot it UX decisions") found four layout
problems in the side panel that Batch A ([0027](0027-ux-ownership-polish.md))
left for a separate change:

- The note stacked a stats row (counts and zoom) above a footer whose first
  item was a "Markdown" label. Notes are always Markdown, so the label carried
  no information, and the two rows took about 30px from writing.
- At 280px the formatting bar wrapped, leaving Timestamp alone on a second line.
  [0022](0022-writing-first-layout.md) accepted wrapping as the price of
  keeping every command visible.
- New note (an action) and pressed Library (a view) used the same tonal fill,
  and after the 2.0 brand ([0028](0028-marker-and-ink-brand.md)) both were
  marker yellow, so with the library open they were almost the same button.
- Select, a mode, sat among the filter chips and stayed available in an empty
  library.

The owner asked for the 2.0 work to proceed without stopping for approvals and
to confirm choices on the final build, so this decision is provisional.

## Decision

- **One footer row.** The panel footer holds the counts on the left, then a
  Text size button, Save as and Save file. The Markdown label is removed. Zoom
  (75% to 200%, shared with the workspace) moves into a small menu that opens
  above Text size; it takes focus on open and closes on Escape (focus returns
  to the button), an outside click, or Tab out. The workspace keeps its inline
  zoom in the status bar. Below 420px only the word count shows (the footer's
  tooltip has both counts); below 340px Save as and Library become icon-only
  with their accessible names unchanged.
- **The formatting bar never wraps.** The bar is a size container. Below 300px
  of bar width (460px on coarse pointers, where buttons are 44px), the Code and
  highlighting group and Timestamp leave the bar for a More formatting menu
  with icons, labels and shortcuts from the command registry
  ([0030](0030-command-registry-and-key-test.md)). The menu is a WAI-ARIA menu
  button: Enter, Space or the arrow keys open it, arrows wrap, Home and End
  jump, Escape closes and returns focus. Mouse use keeps the editor selection.
  The same rule applies to the workspace's formatting bar, which now takes the
  free space in its row instead of pushing the document actions onto a second
  line. This amends 0022's "groups wrap".
- **Pressed is neutral.** A pressed toggle (Library in the panel; Split,
  Preview, Bookmark and similar in the workspace) uses
  `--surface-ghost-active` with ink text. Marker tints stay with actions: New
  note keeps its tonal fill, Save file its filled button. Filter chips keep
  their selected fill and check mark. This amends 0028's pressed states.
- **Select is an icon button** (checklist icon, "Select notes") after Import
  and Export all, shown only when the library has notes. Its behaviour and the
  bulk bar are unchanged.
- **Neutral active line.** The current line in CodeMirror is a 4% ink tint
  instead of `--accent-faint`. In marker yellow it read as a Highlight mark,
  which is also a formatting command. This amends 0028.

## Consequences

The note gains a footer row of height at every width, and no panel control
wraps at 280px. Four formatting commands are one click further away at
narrow widths; their shortcuts are unchanged and shown in the menu. Zoom is
one click further away in the panel, which suits a setting changed rarely.
Character counts are hidden on narrow panels except in the tooltip. Browser
checks cover 280, 320, 380 and 520px for the footer, the bar and the header.
No storage keys, messages, permissions or manifest fields change.
