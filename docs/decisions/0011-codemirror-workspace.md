# 0011. CodeMirror in a separate full tab workspace

Status: Accepted
Date: 2026-12-03
Amends: [0001](0001-static-unbundled-extension.md), [0008](0008-chrome-extension-commands.md), [0009](0009-native-sidepanel-modules.md)

The optional local writing prototype is amended by
[0024](0024-local-gemma-writing-review.md), covering bundled inference/WASM and
explicit model-data downloads without sending note text to a server.

## Context

The requested Notepad++ style editor must remain a Chrome extension. Notes use
HTML/Markdown conversion and note metadata; that path cannot preserve arbitrary
source files. A mature editing component supplies selection, history, parsing,
search, and accessibility behavior without rebuilding those facilities.

## Decision

- Add a separate `editor.html` workspace using CodeMirror 6. Keep the existing
  note editor and its storage formats. Copies between these document types are
  explicit and independent. [ADR-0017](0017-shared-codemirror-notes.md) extends
  CodeMirror to the panel while retaining the separate document types.
  [ADR-0018](0018-edit-the-same-note-in-the-workspace.md) supersedes independent
  copying for the sidebar's Editor action; ordinary files and selection copies
  remain separate documents.
- Permit pinned npm dependencies and an esbuild step for the workspace only.
  Commit the generated bundle and third party license notices so loading the
  unpacked extension still needs no build. Panel modules remain native modules.
- Package all executable code locally. No CDN, remote parsers, telemetry,
  application server, or additional manifest permissions.
- Add `style-src 'nonce-jotit-codemirror'` alongside `'self'`; pass that nonce
  to `EditorView.cspNonce` for CodeMirror's generated styles. Script policy and
  the ban on `unsafe-inline` remain intact. This is a fixed package marker,
  not a random security secret: it authorizes the component's style elements
  and does not make arbitrary HTML safe. The workspace inserts names and
  contents as text and never renders imported HTML.
- Keep workspace/session/file handles in a separate IndexedDB database, with
  a Web Lock held for the workspace lifetime. Use a durable inbox for inbound
  copies, acknowledging only after session persistence. Recovery writes are
  independent of explicit file writes.
- CodeMirror editing shortcuts apply inside its focused view, including
  Mod+S. This extends ADR-0008 only for the new workspace. Existing panel
  commands and their Chrome-managed shortcuts are unchanged. Buttons remain
  available for every workspace action because platform shortcuts can conflict.

## Consequences

[ADR-0021](0021-offline-editor-productivity.md) extends the workspace with the
authorized offline preview, snippet, text-tool, macro and project features.

We reuse tested editing behavior while preserving note semantics and offline
installation. Maintainers must run `npm ci`, build, and check in regenerated
assets after workspace changes. CI verifies the bundle matches the source.

Browser file permissions still apply. The initial file support is bounded to
10 MiB UTF-8 files with uniform LF or CRLF endings. Invalid UTF-8, binary,
mixed endings, and legacy CR are rejected before editing to avoid silent
conversion. File comparison before writing detects external changes but cannot
provide an atomic compare-and-swap against another native application's write.
Recovery is best effort browser storage; it is not a disk backup. Folder
workspaces, multi-file replacement, split views, diffs, and macros are follow-up
features rather than part of this first release.
