# Spec: Markdown note editor

The docked panel and detached window open directly to the active note in
CodeMirror, with no first-run autosave banner. The writing surface uses Roboto, line
numbers, active-line highlight and light/dark colours, with wrapping on to
fit the panel. The title, date and pending capture sit above the document.
The status bar shows the Markdown format and counts for the current
selection or body. It also has the shared [text zoom controls](editor-interface.md#layout-and-discovery).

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
The sidebar toolbar sits directly above the writing area, below the title,
date and pending capture. Alongside Jot it!, the header exposes icon buttons
for New note, Library, Open editor, Save, Save as, and Detach panel. Detached
windows show Reattach instead of Detach. Each icon has a command label on
hover and keyboard focus; there is no note menu or destination/version footer.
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
