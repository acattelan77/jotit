# 2026-12-07 — Shared CodeMirror notes and formatting

Agent/session: Codex

## What I did

- Replaced the panel's HTML editing surface with the bundled CodeMirror note
  editor. Shared the editor configuration, styling, formatting commands and
  disclosure-menu interactions with the workspace.
- Put the panel's note actions into one vertical menu and kept formatting
  visible in the note view. Added the workspace's Markdown toolbar next to
  Tools and a New Markdown document action in File.
- Kept existing Markdown drafts and library entries readable without migration.
  Restored local clipboard-image thumbnails and preserved Markdown body
  whitespace during export.

## Why

Quick notes should use the same editing surface as the workspace while
opening directly to the draft. See [ADR-0017](../../decisions/0017-shared-codemirror-notes.md).

## Verified

- Built the local editor assets with `npm ci` and `npm run build`.
- Ran all 170 unit tests and the four Chromium browser checks.
- Checked Markdown toolbar visibility and undo, draft restore, image paste,
  the vertical menu at 320 px and the Markdown export filename and content
  at the Downloads API boundary. Inspected the narrow sidebar capture.

## Docs updated

Updated architecture, glossary, decision records, the roadmap and the affected
editor, panel, draft, export, library and keyboard specs.

## Left for next time

Older draft caret offsets were measured in rendered text and restore
approximately in Markdown source. Native docked-panel chrome and the
platform's native Save as dialog remain manual release checks.
