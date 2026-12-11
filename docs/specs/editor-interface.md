# Spec: Editor interface

## Layout and discovery

[ADR-0022](../decisions/0022-writing-first-layout.md) separates four purposes:
navigation, note/document details, editing controls and explicit file actions.
Both surfaces use shared Material tokens, Roboto, pill navigation/file buttons,
circular secondary icons and grouped formatting controls. Save as and Save file
remain visible at the bottom; saving to disk stays distinct from silent recovery.

### Sidebar

Chrome supplies the docked brand header, so the app does not repeat it. Detached
windows retain one internal Jot it! brand. New note and Library are labeled at
the top; Open editor and Detach/Reattach remain adjacent icons with hover/focus
labels. No navigation command is hidden in a sandwich menu.

Note title is an editable heading whose label is screen-reader only; the
"Untitled note" placeholder names it. Lock title is a circular padlock toggle
(open at rest, closed and engaged when locked) backed by a visually hidden
checkbox that keeps the stored title-lock behavior. One calendar/date/time
button opens the existing picker; Use current time is inside that picker.
See [date-time-picker.md](date-time-picker.md). The formatting bar sits below
metadata/capture, directly above the source. Its groups are Text style, Lists,
Code and highlighting, followed by an icon-only Timestamp action with a tooltip. The bar
never wraps: below 300px of bar width (460px on coarse pointers) Code and
highlighting and Timestamp move into a More formatting menu button (arrow keys,
Home/End, Escape returns focus), in both the panel and the workspace
([ADR-0033](../decisions/0033-side-panel-layout-batch-b.md)). One footer row
below the source holds the counts, a Text size button whose menu holds zoom,
then Save as/Save file. Below 420px only the word count shows; below 340px
Save as and Library are icon-only. The footer has no format label and no
destination/version display. Pressed toggles use a neutral fill; marker tints
mark actions (New note, Save file).
Library hides current-note metadata, source and file actions while open.

### Full editor

The app bar has one brand, the native File/Edit/View/Tools menus, Quick Open,
Projects, Commands and Notes. From 1100px they share one row; below that the
menus take a second header row
([ADR-0035](../decisions/0035-editor-header-menus-and-list-rows.md)). The
explorer toggle starts the tab strip. New file, Open file and Open library
appear once, inside File.
Open library opens the existing searchable linked-note palette; identity and
synchronization are unchanged.
File → New file opens a name/type dialog; see [editor-workspace.md](editor-workspace.md).
[ADR-0023](../decisions/0023-preview-width-and-new-file-controls.md) amends the
workspace navigation placement in ADR-0022.

Document tabs identify the active note/file. The grouped Markdown formatting bar
and Find/Bookmark/Split/Preview controls sit directly below the tabs, next to the
writing area. Formatting availability still follows `.md`/`.markdown` filenames;
syntax highlighting alone does not enable note formatting. Code documents show
their document tools without a blank formatting group. A comparison temporarily
hides source formatting. Advanced menu commands, Tools snippets/macros/text
transformations and the command palette remain available. Apply transformation
is text only. Experimental AI writing was removed in 2.1.0; see
[ADR-0041](../decisions/0041-remove-experimental-ai-writing.md).

The bottom footer separates document settings (position, language, indentation,
encoding, wrapping and zoom) from Save as/Save file. File menu entries mirror
these visible action buttons. No routine saved/recovery label is shown; errors
and explicit file-save feedback remain. Layouts wrap and stack at narrow widths.

Each tab keeps its icon, accessible dirty indicator and scroll visibility;
scratch documents do not repeat their filename in a second row. Relative file
paths and split-pane labels remain useful document context. Explorer collapse
changes visibility without closing folders or documents. Text zoom remains
shared across both surfaces and persists locally, from 75% to 200%. The writing font
(Serif, Sans serif or Monospace) is shared the same way: the panel sets it in
its Text size and font menu, the workspace in a status bar select. It applies
to note text, Markdown and plain-text documents and the preview; code files
stay monospace ([ADR-0034](../decisions/0034-writing-font-choice.md)).

### Writing width

Markdown and plain text open in a centered 816px page with reading margins and
soft wrapping, on a subtle canvas. View → Writing width, the command palette,
or the ruler's width label opens presets (Narrow 640px, Standard 816px, Wide
1040px, Full width) and a custom 480–1200px slider in 8px steps. Changes apply
immediately and are remembered across editor restarts and project switches.
Reset to standard returns to 816px. Storage errors are visible; note text is kept.

Drag either ruler edge to resize symmetrically around the center. Arrow keys
adjust by 8px (Shift: 80px), Home/End use the bounds, and Enter/double-click
resets. A cancelled gesture restores the previous width. Ruler handles hide
when a pane is too narrow to resize, or Full width is selected; the width
dialog remains reachable. Narrow panes fit automatically without changing
the saved preference. Each split pane and Markdown preview fits independently.

Bounded prose pages always wrap visually; Word wrap indicates this and is
disabled. Full width restores the document's own wrapping preference and manual
toggle. Code documents retain full-pane layout, with no prose ruler. Changing
language updates both layout and effective wrapping. Resizing does not replace
editor states, alter source/selection/undo, or write note/file content. This
is a continuous writing page, not pagination or exported document margins.
The source and preview surfaces reach the bottom of their panes, meeting the
status bar without a bottom canvas gap or page-ending border.
The line-number column sizes to the document's digit count, with compact side
padding; fold and bookmark controls retain their separate columns.
Storage and ownership are recorded in [ADR-0039](../decisions/0039-adjustable-writing-width.md).

### Vertical scrolling

A single full-tab Markdown or plain-text document grows with its content and
uses the browser page scrollbar, outside the writing page. There is no vertical
scroll range inside that note. Navigation, tabs/tools, the ruler and file/settings
footer remain visible while scrolling. Caret scrolling leaves space for these
controls. Full-width unwrapped text can still scroll horizontally.

Code documents, split panes, preview and comparison retain independent editor
viewports. Switching back restores the note's source-relative scroll offset,
as do document switches and recovery after reload. The side panel is unchanged.
Ownership and the decision are recorded in
[ADR-0042](../decisions/0042-page-scrolling-for-notes.md).

## Interaction and accessibility

Native disclosure menus use ordinary buttons/selects. Enter/Space and Tab work
natively. Arrow Up/Down from a summary opens the menu and focuses its first/last
action. Within button lists, arrows wrap, Home/End reach the first/last control.
Selects retain their native arrow behavior. Escape closes and returns focus to
the summary. Opening another menu, clicking outside, or moving focus outside
closes existing menus. Choosing an action closes its menu before dispatch.

Mirrored menu actions share the source action's disabled/pressed state and
preserve picker user activation. File-mutation locks include the header and
status-bar controls. Bookmarks/wrapping/split toggles retain state across their
toolbar and menu presentations.

Icons are decorative SVGs with accessible button names and hover tooltips.
Keep visible keyboard focus, light/dark palettes and reduced-motion behavior.
Text selections use distinct focused and inactive editor-selection tokens in
both writing surfaces. The active-line fill is translucent because CodeMirror
draws its selection layer beneath text lines; it must not obscure selected text.
Selections remain distinguishable on that line in light/dark mode and after
focus moves to a toolbar or another control.
At narrow widths, menu panels remain within the viewport and infrequent toolbar
actions remain reachable through their menus. Tabs scroll within their strip;
the page and action row must not overflow horizontally. Folder/split stacking
retains a useful writing area.

## Verification

`scripts/check-interface-browser.mjs` verifies menu keyboard/focus behavior,
single-menu/outside dismissal, disabled/pressed mirrors, picker activation,
explorer collapse, file creation/types/validation/cancellation, active-tab
visibility and widths from 320 to 2048px. It
captures light, dark, narrow and menu views and asserts no runtime/CSP errors or
network requests. Existing file/folder/recovery suites access the real menus
before interacting with relocated controls.

`scripts/check-writing-layout-browser.mjs` checks page geometry/gutter alignment,
native presets/slider, actual ruler dragging and keys, text/caret/undo preservation,
auto-fit, mixed code/prose split view and preview, full-profile restart, failed
preference writes and stale initial reads. Long-note checks cover page scroll,
caret visibility, reload recovery and transitions through code, split, preview
and comparison views. It also checks no network or CSP errors.

The core editor browser suite checks selection geometry and composited colour
contrast on the active line in the sidebar and workspace, focused/unfocused and
light/dark. Captures and measurements are written to `artifacts/selection-visibility/`.


## Productivity controls

Preview has an eye icon beside Split in the document toolbar, mirrored in View.
Its focusable divider supports pointer dragging and keyboard resizing; see
[editor-productivity.md](editor-productivity.md#markdown-preview). Projects has an app-bar
button (icon only on narrow screens), a File entry and palette entry. A compact
folder selector appears for grouped project folders and states the search scope.
Snippet, macro and project managers use labeled native dialogs, error regions,
keyboard-accessible controls and responsive stacked fields. Their saved-item,
project and folder lists are design-system list rows (`lib/list-box.mjs`): one
tab stop, Up/Down, Home/End and type-ahead, selected row in `--accent-faint`.
In Snippets and templates, Saved items and New item share a column, with a
12px gap below the list and matching widths at desktop and narrow sizes.
The Projects list and its creation buttons share one column with 12px vertical
gaps and matching widths, including when the manager stacks on narrow screens.
On desktop, the Projects box spans the name and folder fields, ending level
with the Folders box. Creation and folder-action buttons align in two rows
below the boxes. Narrow screens retain the natural column-by-column order.
The command palette (panel and editor) groups commands under registry group
headings with their shortcuts when the query is empty, and shows the group as
detail text while filtering. See
[editor-productivity.md](editor-productivity.md) for their behavior.
