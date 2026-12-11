# Feature Specs

Each file here describes the *expected behavior* of one feature area — what
it should do, including edge cases that are easy to accidentally regress.
These describe intended behavior, not implementation; for the "how," see
[`../architecture.md`](../architecture.md) and the code itself.

Consult the relevant spec before changing that feature. Update the spec in
the same change if you deliberately change the behavior it describes — an
unreviewed behavior change that leaves the spec stale is exactly the kind of
drift this doc structure exists to prevent (see
[`AGENTS.md`](../../AGENTS.md)).

## Index

| Spec | Covers |
|---|---|
| [draft-persistence.md](draft-persistence.md) | Autosave, draft restore on reopen, New note / clear |
| [keyboard-shortcuts.md](keyboard-shortcuts.md) | Chrome-managed shortcuts and command scope |
| [rich-text-editor.md](rich-text-editor.md) | Markdown editing, formatting toolbar, image paste and links |
| [page-selection-capture.md](page-selection-capture.md) | Capturing and inserting selected page text |
| [panel-detach-reattach.md](panel-detach-reattach.md) | Docked ↔ standalone window behavior |
| [context-title-suggestion.md](context-title-suggestion.md) | Auto-title, title lock |
| [date-time-picker.md](date-time-picker.md) | Meeting date/time controls |
| [export-and-save.md](export-and-save.md) | Save, Save As, Markdown/YAML output, attachments |
| [note-library.md](note-library.md) | Browsing/searching/reopening/bulk-exporting past saved notes |
| [editor-workspace.md](editor-workspace.md) | Full-tab text editing, local files, recovery, note copies |
| [folder-workspace.md](folder-workspace.md) | Folder tree/search, replacement preview/recovery, split/diff, text tools |
| [daily-editor-workflows.md](daily-editor-workflows.md) | Quick Open, commands, bookmarks, recent folders and external-file checks |
| [editor-interface.md](editor-interface.md) | Compact menus/icons, status controls, explorer visibility and responsive behavior |
| [editor-productivity.md](editor-productivity.md) | Markdown preview/resizing, snippets/templates, text tools, macros and projects |
| [local-writing-tools.md](local-writing-tools.md) | Optional local inference, model download, review/accept/reject and Markdown preservation |
| [note-backup.md](note-backup.md) | Portable note backups, additive restore and upgrade safety |
