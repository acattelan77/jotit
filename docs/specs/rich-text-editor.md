# Spec: Markdown note editor

The docked panel and detached window open directly to the active note in
CodeMirror, with no first-run autosave banner. The writing surface uses the shared writing-font choice below, no
line-number gutter or focus outline (the workspace keeps line numbers), a faint neutral active line and light/dark colours, with wrapping on to
fit the panel. The title heading, compact date control, padlock title-lock toggle and pending capture
sit above the document.
The footer shows counts for the current selection or body, and a Text size
and font menu with the shared [text zoom controls](editor-interface.md#layout-and-discovery)
and the writing font (Serif by default, Sans serif or Monospace; stored as
`editorFont` and shared with the workspace, ADR-0034).
Selection and active-line colours follow the shared
[editor interaction rules](editor-interface.md#interaction-and-accessibility).

## Formatting

Both editing surfaces use the same nine controls.

| Control | Markdown |
|---|---|
| Bold, italic and highlight | `**text**`, `*text*` and Obsidian-style `==text==` |
| Heading | A level-two heading on the selected lines |
| Bullet and numbered list | Prefixes on the selected lines |
| Inline code | Backticks with a delimiter long enough for the selected text |
| Code block | A fenced block around the selected lines |
| Timestamp | Local time as `HH:MM — ` |

Formatting operates on the current selection or caret and joins CodeMirror
undo history. Ctrl/Cmd+B and Ctrl/Cmd+I work in Markdown editors.
The sidebar toolbar sits directly above the writing area, below metadata and
pending capture. Text style, lists and code/highlighting are grouped; Timestamp
is icon-only with a tooltip and accessible name. Writing first navigation and bottom file actions are
specified in [editor-interface.md](editor-interface.md#layout-and-discovery).
The **Open editor** icon continues
the same Markdown note in the workspace and closes the sidebar after import;
see [editor-workspace.md](editor-workspace.md). Ctrl/Cmd+S exports the
current note. See [export-and-save.md](export-and-save.md).

## Code blocks

Clipboard text pastes into the Markdown source at the selection or caret.
The code block command and page capture use a fence long enough to enclose
any backticks in the text. Page capture inserts a fenced block followed by
a source link. See [page-selection-capture.md](page-selection-capture.md).

## Images

Pasted supported clipboard images use inline data URLs in Markdown and
display as thumbnails in the panel. Images copied as HTML references
retain their remote URLs for export. Export resolves those references and
writes the attachments alongside the note. See [export-and-save.md](export-and-save.md).

## Links

Ctrl/Cmd+click follows an HTTP, HTTPS or mailto Markdown link. Markdown
markup remains visible during editing.
