# 2026-12-11 — 2.0 housecleaning

Agent/session: Codex

## What I did

Removed the unused Markdown/HTML conversion functions, private converter
helpers and DOM test shim (51 obsolete tests), two unused background bindings,
an unreferenced historical screenshot and an unused reference icon. Retained
all runtime icons/fonts/bundles, used mockup reference assets, ADR numbering
and plan documents. Every direct dependency has an active source/build use;
no dependency was removed speculatively. No stale TODO/FIXME marker was found.

Tightened ZIP/browser-output/local-secret ignores. A tracked-file common
credential-pattern scan produced no matches; no ZIP was tracked. This is not
a complete history or entropy-based secret audit.

## Why

ADR-0017 already replaced HTML round-tripping with direct Markdown editing;
ADR-0021 owns the current safe preview. Keeping the old converter and hundreds
of shim lines obscured that decision. Corrected stale README and current docs
for the actual candidate, font defaults, offscreen permission, project label,
remembered save folder and session-persisted background state.

## Verified

216 remaining unit tests passed; the current preview/editing, note persistence,
export and safety tests remain. npm run build produced identical bundles and
notices and verified the pinned WASM offline. All eight browser drivers passed. No editor source or dependency changed.

## Docs updated

README, AGENTS quick map, architecture, glossary, Markdown editor spec,
ADR-0003 supersession annotation/index, roadmap resolved entry and unreleased
2.0 changelog. Historical handoffs/ADRs remain historical context.

## Left for next time

Security assessment is separate draft PR #20, bug fixes #19. Lint/format has its
own PR. Native-device review, real-model evaluation and asset provenance gates
remain open; cleanup does not claim release approval. No tag/main merge.

## Upgrade-review documentation follow-up

Corrected additional note-library spec drift found while checking migration:
autosave flush before export, File → Open library, shared export construction,
removed context-suggestion references and Markdown import's actual limitations.
Portable backup/restore itself is separate PR #23; this cleanup does not claim
that feature is present on its branch. The library comment now describes its
cursor order without claiming the UI has only one sort. No logic change.
