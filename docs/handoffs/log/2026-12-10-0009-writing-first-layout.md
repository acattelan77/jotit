# 2026-12-10 — Writing first in both editing surfaces

Agent/session: Codex

## What I did

Implemented the owner's selected Writing first design and aligned the full
editor with the same navigation/context/editing/file-action hierarchy.
See [ADR-0022](../../decisions/0022-writing-first-layout.md) and the
[interface spec](../../specs/editor-interface.md) for the current design.

- Docked sidebar relies on Chrome's brand header; detached windows retain one
  internal brand. Labeled New note/Library and Open editor/Detach icons stay
  above the note; Save as/Save file are below writing and hidden in Library.
- Added a labeled title, native Lock title checkbox retaining the stored lock,
  one compact calendar/date/time trigger, expanded/current-value accessibility,
  and Use current time inside the existing picker. Done/Escape return focus.
- Shared formatting now groups text/list/code controls and labels Timestamp.
- Full editor exposes labeled New document/Library/Open file navigation, keeps
  advanced menus and picker-safe mirrors, places editing tools below tabs, and
  uses bottom settings plus labeled file actions. Fixed medium-width Tools-menu
  overflow and separated an accidentally joined MergeView/statusbar CSS rule.
- Updated release/design guidance and marked the older v3.1 static screens as
  historical rather than maintaining a contradictory second live UI spec.

## Why

The owner selected Writing first after finding duplicated branding, mixed action
purposes and ambiguous metadata controls confusing. Existing persistence,
linked notes, explicit file saves, permissions and native command behavior remain.
No dependencies, message/storage protocols or schema changes were introduced.

## Verified

- `npm ci` from the offline cache, `npm run build`, all **206 unit tests**,
  all **five Chromium suites**, syntax checks and `git diff --check` pass.
- Extended browser coverage checks labeled navigation and bottom file actions,
  320–2048px layout/menu containment, at least 200px useful writing area, silent
  autosave, actual export/picker activation, date persistence/focus/now-month
  reset, native checkbox persistence, Library footer visibility and detached
  brand/reattach controls with the same restored note.
- Existing suites still pass linked-note launch/return, real tab removal,
  recovery, file fidelity/conflicts, folder replacements and restoration,
  split/comparison, preview, snippets, macros and named projects/restarts.
- Inspected light/dark sidebar, detached panel and Markdown/code editor captures
  under `artifacts/writing-first-*`. Tests use isolated profiles; no installed
  Chrome profile is modified. Native Mac/Windows prompts/docked closing remain
  the established hardware release checks.
- Built and validated `artifacts/jot-it-writing-first-local.zip`: all 36 runtime
  files match the working source and extracted `artifacts/jot-it-writing-first/`.
  SHA256: `eef9f6a4e17008a362b8786fbe7273d79d109ec88625bb5c22e116b76fdf5713`.

## Docs updated

Architecture/glossary, ADR-0022 and affected ADR backlinks/index, roadmap,
interface/Markdown/date/workspace/export/shortcut specs, README, design system,
historical screen labeling, unreleased changelog and release checklist.

## Left for next time

Local/uncommitted at version 1.13.1. No release, tag, push or installed-extension
update was requested in this turn. The owner's earlier Stop on installation
still applies. A release needs its own version bump and committed packaging;
the published 1.13.1 assets and existing local release ZIP remain unchanged.
