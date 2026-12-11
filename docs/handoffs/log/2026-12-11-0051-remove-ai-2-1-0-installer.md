# 2026-12-11 — Remove experimental AI and prepare 2.1.0 installer

Agent/session: Codex

## What I did

- Removed the experimental AI actions, offscreen host, model runtime, unused
  inference dependencies, generated binaries/notices and AI-only tooling/tests.
  Shared selection-menu data now lives in `lib/context-menu.js`; capture and its
  acknowledged queue remain, with stale AI requests discarded safely.
- Retained the full-tab editor and all non-AI features. README presents projects,
  macros and folder replacement as additional workspace tools after the note flow.
- Set manifest/package/lock version to 2.1.0, including the preceding active-note
  deletion and export collision fixes. Runtime commit: `736597b` on
  `codex/remove-ai-writing-tools`. Final follow-up changes only documentation.
- Generated `artifacts/jot-it-2.1.0.zip` and its unpacked directory. The package
  holds 49 runtime files, roughly 1 MB. Ignored package/check receipts and logs
  use the `artifacts/2.1.0-` prefix; the receipt owns the final SHA-256.
- Removed five superseded root-level ZIPs and two temporary maintenance helpers
  after the replacement package passed. Preserved published-release comparison
  copies, historical evidence, private note/installation backups, existing
  unpacked folders and unrelated untracked handoffs.

## Why

The owner accepted AI removal while explicitly retaining the full editor and
secondary workspace capabilities. [ADR-0041](../../decisions/0041-remove-experimental-ai-writing.md)
records the architecture/dependency/permission changes and amends prior AI decisions.
No notes, recovery, preferences or extension identity migration is introduced.
Legacy model caches are not automatically deleted; see [privacy](../../../PRIVACY.md#earlier-model-caches).

## Verified

- `npm ci --offline`, `npm run build`: passed; dependency installation dropped
  the retired inference packages. Generated editor notices cover 44 packages.
- `npm run lint`: passed for 97 maintained files. Local Markdown targets and
  `git diff --check` passed; rebuild output matches committed runtime.
- `npm test`: 216 tests, 41 suites passed. Regressions cover AI-free manifest,
  dependencies and bundles, selection menu/routing and queued legacy requests,
  plus the earlier deletion/export fixes. Package tests passed after committing.
- `JOTIT_EXTENSION_PATH=.../artifacts/jot-it-2.1.0 npm run test:browser`: all eight
  drivers passed against the actual extracted ZIP in isolated Chrome profiles.
  Includes deletion/New note/reload, export collision/image bytes, full editor,
  folder replacement/recovery, macros/projects, preview/layout, shortcuts and
  backup/restore. Native pickers and some browser APIs are substituted.
- ZIP entries match checkout runtime bytes. No offscreen page, AI worker or WASM
  binary is packaged. The six required permissions remain, and script CSP is
  self-only. Final documentation-only commit does not change those runtime bytes.

## Docs updated

README, privacy, changelog, architecture, glossary, relevant specs, roadmap,
store submission/release/development guides, review/positioning follow-up notes
and ADR-0041. Historical AI ADRs/evaluations are marked retired; links to removed
source are pinned to historical revisions. Release workflow uses each tag's own
packaging list so rebuilding an older version retains its required AI files.

## Left for next time

No push, version tag, GitHub/Store publication or personal Chrome update was
performed. Existing installed folders and notes were not modified. Native browser
menus, permission/file dialogs and physical keys still need platform acceptance;
public screenshots, Store URL and project/remaining asset-license decisions remain
separate launch work. Preserve installation path/profile and back up notes before
updating an existing unpacked installation (README instructions).
