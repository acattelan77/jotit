# Spec: Editor interface

## Layout and discovery

The app bar contains the brand, Quick Open file search, command palette, Projects and
Notes. A compact action row contains File, Edit, View and Tools menus, explorer
toggle, Library button and frequent edit controls. Library sits between the
folder toggle and File. It opens a searchable note list in the navigation
dialog; selecting a note opens or reuses its linked Markdown document.
See [editor-workspace.md](editor-workspace.md).
New document, Open file and Save are not
duplicated on the toolbar; they are reached through the File menu, Mod+S and the
command palette. Language, indentation and wrapping are
per-document controls in the status bar. Routine file-save and local-recovery
labels are omitted; failures still appear as persistent error messages.
The status bar has − and + controls for text zoom from 75% to 200%.
Clicking the percentage resets it to 100%. Zoom applies to the writing area
in both split panes and comparison views. The sidebar shares the setting,
which persists locally across reloads.

File offers new Markdown documents, opening, projects, recent folders,
saving and replacement recovery. Edit
offers finding, line navigation, bookmarks and copying selections to notes.
View offers explorer, split, Markdown preview, comparison, wrapping and disk checks.
Tools opens snippets/templates and macro recording/library, and exposes
undoable transformations with an explanation of selection/document scope.
Apply transformation uses a text-only button.
The command palette also exposes the standard workspace operations.
A vertical divider after Tools separates the shared Markdown formatting
controls. The toolbar follows the active document in split view and appears
for `.md` and `.markdown` files. Changing syntax highlighting alone leaves
the toolbar availability tied to the file format. At narrow widths the
formatting controls can wrap to another row.

Tab icons and a small dirty indicator distinguish documents without a text
bullet in the filename. Unsaved status has an accessible description. Keep the
active tab visible after activation and container resizing. Single scratch
documents do not repeat their filename in a second row. Folder files may show
their relative path; split panes retain their identifying labels.

The explorer toggle opens a folder when none is selected, using the original
click activation. Otherwise it hides/shows the existing explorer without closing
the folder or documents. Selecting/reconnecting a folder shows its explorer.
Explorer collapse is temporary, not a persisted folder or document setting.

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
At narrow widths, menu panels remain within the viewport and infrequent toolbar
actions remain reachable through their menus. Tabs scroll within their strip;
the page and action row must not overflow horizontally. Folder/split stacking
retains a useful writing area.

## Verification

`scripts/check-interface-browser.mjs` verifies menu keyboard/focus behavior,
single-menu/outside dismissal, disabled/pressed mirrors, picker activation,
explorer collapse, active-tab visibility and widths from 375 to 2048px. It
captures light, dark, narrow and menu views and asserts no runtime/CSP errors or
network requests. Existing file/folder/recovery suites access the real menus
before interacting with relocated controls.


## Productivity controls

Preview has an eye icon beside Split, mirrored in View. Projects has an app-bar
button (icon only on narrow screens), a File entry and palette entry. A compact
folder selector appears for grouped project folders and states the search scope.
Snippet, macro and project managers use labeled native dialogs, error regions,
keyboard-accessible controls and responsive stacked fields. See
[editor-productivity.md](editor-productivity.md) for their behavior.
