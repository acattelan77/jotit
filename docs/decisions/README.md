# Architecture Decision Records

ADRs capture *why* the codebase looks the way it does, so a future agent
doesn't "helpfully" undo a deliberate choice without realizing it was
deliberate. Numbered chronologically, never renumbered or deleted.

## When to write one

Any change that a future contributor might reasonably reverse without this
context: build tooling, dependency additions, storage/data-model shape,
message-passing protocol, module boundaries, privacy/telemetry stance,
cross-cutting conventions. Bug fixes and feature additions that don't change
one of those don't need an ADR — put that context in the relevant
`docs/specs/*.md` or a handoff entry instead.

## How to write one

1. Copy [`TEMPLATE.md`](TEMPLATE.md) to `NNNN-short-slug.md`, next number in
   sequence.
2. Fill in Context / Decision / Consequences. Be honest about tradeoffs —
   the point is to save the next agent from re-litigating this blind, not to
   justify the choice unconditionally.
3. Link it from [`AGENTS.md`](../../AGENTS.md) if it's foundational enough
   that every agent should know it up front (most aren't — only add the ones
   that would otherwise get silently violated).
4. If it reverses an earlier ADR, set that ADR's status to `Superseded by
   NNNN` and link both ways. If it only reverses *one* decision point of a
   multi-point ADR (the rest still holds), don't mark the whole ADR
   superseded — annotate the specific point in place (e.g.
   `~~old text~~` + a pointer to the new ADR) and note "decision N
   superseded by NNNN" in the index instead, so the parts that are still
   true don't read as obsolete.

## Index

| # | Title | Status |
|---|---|---|
| [0001](0001-static-unbundled-extension.md) | Static, unbundled extension — no build step, no dependencies | Accepted (workspace exception in 0011) |
| [0002](0002-storage-local-shared-state.md) | `chrome.storage.local` as the only cross-context shared state | Accepted |
| [0003](0003-hand-rolled-markdown-conversion.md) | Hand-rolled Markdown↔HTML conversion and YAML frontmatter serialization | Accepted (HTML conversion superseded by 0017; YAML retained) |
| [0004](0004-local-first-no-telemetry.md) | Local-first, no telemetry, no external servers | Accepted |
| [0005](0005-single-file-sidepanel-controller.md) | Single-file `sidepanel.js` controller instead of split modules | Superseded by 0009 |
| [0006](0006-note-library-via-indexeddb.md) | Local note library, stored in IndexedDB, scoped to the panel document | Accepted (decision 2 superseded by 0007) |
| [0007](0007-autosave-to-library.md) | Note library entries are created automatically on autosave, not only on explicit Save/Save As | Accepted |
| [0008](0008-chrome-extension-commands.md) | Chrome extension commands for configurable shortcuts | Accepted |
| [0009](0009-native-sidepanel-modules.md) | Native modules for cohesive side-panel responsibilities | Accepted |
| [0010](0010-remembered-save-folder.md) | Save writes to a remembered folder chosen with File System Access | Accepted |
| [0011](0011-codemirror-workspace.md) | CodeMirror in a separate full tab workspace | Accepted |
| [0012](0012-folder-search-and-replacement-recovery.md) | Worker folder search and journaled replacement recovery | Accepted |
| [0013](0013-daily-navigation-and-external-file-checks.md) | Daily navigation metadata and explicit external-file reloads | Accepted |
| [0014](0014-compact-editor-interface.md) | Compact editor menus, local icons and presentation controller | Accepted |
| [0015](0015-additional-editor-languages.md) | Additional editor languages from CodeMirror packages and legacy modes | Accepted |
| [0016](0016-shared-generated-material-theme.md) | One shared, generated Material 3 theme for the panel and the editor | Accepted (brand amended by 0028) |
| [0017](0017-shared-codemirror-notes.md) | Share the CodeMirror editor between notes and the workspace | Accepted |
| [0018](0018-edit-the-same-note-in-the-workspace.md) | Continue the sidebar note in the workspace | Accepted (amends 0011 and 0017) |
| [0019](0019-direct-note-commands-and-editor-library.md) | Direct note commands and Library access in the editor | Accepted (placement superseded by 0022) |
| [0020](0020-return-to-notes-sidebar.md) | Return from the workspace to the docked Notes sidebar | Accepted (amends 0018) |
| [0021](0021-offline-editor-productivity.md) | Offline editor productivity features | Accepted (amends 0003 and 0011) |
| [0022](0022-writing-first-layout.md) | Writing first across the sidebar and workspace | Accepted (amends 0014, 0016 and 0019; workspace navigation placement superseded by 0023) |
| [0023](0023-preview-width-and-new-file-controls.md) | Remember preview width and choose new-file types in File | Accepted (amends 0021 and 0022) |
| [0024](0024-local-gemma-writing-review.md) | Optional local Gemma writing tools with explicit review | Accepted timestamp placement; AI superseded by 0041 |
| [0025](0025-smollm-writing-preservation.md) | Use SmolLM3 with structural Markdown checks before acceptance | Superseded by 0041 |
| [0026](0026-optional-page-access.md) | Ask for page access only when the user turns on Page selections | Accepted |
| [0027](0027-ux-ownership-polish.md) | Quieter note chrome and consistent editor commands | Accepted (amends 0022) |
| [0028](0028-marker-and-ink-brand.md) | Marker and ink brand on the Material 3 token system | Accepted, provisional (amends 0016; pressed states and active line amended by 0033) |
| [0029](0029-panel-state-in-session-storage.md) | Keep panel bookkeeping in session storage | Accepted (amends 0002) |
| [0030](0030-command-registry-and-key-test.md) | One command registry, in-panel keys, and a real key test | Accepted, keys provisional until the 2.0 review (partly amends 0008) |
| [0031](0031-offscreen-writing-model-and-context-menu.md) | One offscreen writing model, and writing commands in the right-click menu | AI superseded by 0041; selection capture retained |
| [0032](0032-keep-tabs-permission.md) | Keep the tabs permission for 2.0 | Accepted (provisional) |
| [0033](0033-side-panel-layout-batch-b.md) | One footer row, a formatting bar that never wraps, and neutral pressed states | Accepted, provisional (amends 0022 and 0028) |
| [0034](0034-writing-font-choice.md) | A writing font choice for note text, serif by default | Accepted, provisional (extends 0028) |
| [0035](0035-editor-header-menus-and-list-rows.md) | Editor menus in the header, design-system list rows, grouped palette | Accepted, provisional (amends 0014 and 0022) |
| [0036](0036-acknowledged-context-menu-queue.md) | One acknowledged context-menu queue in the service worker | Accepted (amends 0031) |
| [0037](0037-source-hygiene-without-dependencies.md) | Check source hygiene without adding a formatter dependency | Accepted |
| [0038](0038-portable-note-backups.md) | Portable, additive note backups for safe upgrades | Accepted (amends 0006/0007) |
| [0039](0039-adjustable-writing-width.md) | Center prose in an adjustable writing page | Accepted (amends 0011/0023 presentation) |
| [0040](0040-source-built-writing-wasm.md) | Build the writing WASM from recorded licensed sources | Superseded by 0041 (historical provenance) |
| [0041](0041-remove-experimental-ai-writing.md) | Remove experimental AI writing and retain the full editor | Accepted; supersedes AI decisions in 0024/0025/0031/0040 |
| [0042](0042-page-scrolling-for-notes.md) | Browser page scrolling for single-pane prose | Accepted; amends 0022/0039 presentation |
| [0043](0043-repository-checks.md) | Check JavaScript and release assets before every push | Proposed |
