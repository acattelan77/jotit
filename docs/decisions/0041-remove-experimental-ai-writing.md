# 0041. Remove experimental AI writing and keep the full editor

Status: Accepted
Date: 2026-12-11
Supersedes: the AI feature/build/privacy exceptions in [0024](0024-local-gemma-writing-review.md),
[0025](0025-smollm-writing-preservation.md), [0031](0031-offscreen-writing-model-and-context-menu.md)
and [0040](0040-source-built-writing-wasm.md).
Amends: [0001](0001-static-unbundled-extension.md), [0004](0004-local-first-no-telemetry.md).

## Context

The product review recommends a local browser research scratchpad: write beside
pages, capture selected evidence, find notes again and export Markdown. The owner
accepted removal of experimental AI writing while explicitly retaining the full-tab
editor and other features. Projects, macros and folder replacement remain secondary
workspace capabilities. The model's large opt-in download, GPU requirements and
unestablished real-text quality do not support the core capture/retrieval job.

## Decision

- Remove Proofread, Reorganize and Shorten from panel/editor menus, palettes,
  shortcuts and web-page context menus. Remove model download/review UI, workers,
  client/proposal/diff code, the offscreen host, generated model binaries/notices,
  WebLLM and its unused transitive dependencies, and AI-only evaluation/build tools
  and tests. Preserve historical evaluation reports and ADRs with archived context.
- Remove the `offscreen` permission and the `wasm-unsafe-eval` CSP exception.
  Retain `contextMenus` for Send selection, `scripting` and optional HTTP(S) access
  for page selections/remote-image exports, and the other existing permissions for
  their current purposes. Keep `connect-src http: https:` for user-requested images.
- Keep the selection-only Jot it! submenu in background, using shared
  `lib/context-menu.js` command/menu data also read by the shortcut registry. Chrome supplies selected
  text without a host grant. Keep its acknowledged queue/routing from ADR-0036;
  discard queued old AI requests rather than accidentally inserting them as notes.
- Keep the full-tab editor, note synchronization, recovery, preview/width/fonts,
  language support, snippets, deterministic text tools, folders/search/replacement,
  projects and macros. Keep their interactions and storage unchanged; describe
  advanced workspace capabilities after the core note flow in public copy.
- Make no note/recovery/preferences/identity migration. The removed AI cache is
  independent of notes. This version does not read or delete legacy model caches;
  Chrome may retain them until cache/extension data is removed. Do not clear notes
  or uninstall just to reclaim a legacy cache.
- Package the next local version as 2.1.0, including the preceding active-note
  deletion and export collision fixes. A local installer is not GitHub or Store
  publication, nor an update to an already loaded installation.

ADR-0024's unrelated timestamp icon placement remains in force. ADR-0031's
selection capture survives as described above; its AI host/review protocol is
retired. The recorded WASM provenance in ADR-0040 remains historical evidence
for previous releases, not a current build requirement.

## Consequences

The extension no longer loads or downloads a language model and requires no GPU
for its features. Builds and tests retain CodeMirror and the folder worker, but
need no AI runtime/toolchain/fixtures. Package size and permission surface shrink.
Existing AI users lose those experimental actions; they retain their notes and
workspace documents. Reintroducing AI requires a new decision and evidence of its
value and quality, rather than silently restoring retired dependencies or CSP.
