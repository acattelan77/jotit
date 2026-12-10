# 2026-12-10 — Complete the five editor priorities

Agent/session: Codex

## What I did

Implemented the owner's full five-feature roadmap in order: Markdown preview,
local snippets/templates, 30 text transformations, editing macros, and named
projects with grouped folders. See
[editor-productivity.md](../../specs/editor-productivity.md) for user behavior
and limits and [ADR-0021](../../decisions/0021-offline-editor-productivity.md)
for the design. Preserved all pre-existing uncommitted Notes-return and silent
sidebar-autosave changes from entry 0004.

The preview uses the existing Markdown parser and a fixed safe DOM model.
Snippet placeholders use existing CodeMirror support; no dependencies were added.
Tools and macros preflight changes before a single undoable dispatch. Projects
atomically preserve the old session and select the target before reloading the
workspace. A separate loose workspace is retained. Project folder restoration
cancels previous search/index state and does not prompt for permission.

Added the roadmap browser suite to `npm run test:browser`, rebuilt committed
editor bundles, and built a separate local candidate without altering the
published 1.12.0 ZIP or any installed browser profile.

## Why

The owner explicitly authorized all five agreed priorities, beginning with
preview. Their local-first and explicit-file-save requirements still apply.
Project switching reloads to avoid carrying live editor/search state between
workspaces; text/settings persist, while undo history restarts. The shared
project validation helper ships under `lib/` because the native storage module
is also imported by the panel launcher.

## Verified

- Dependency installation (`npm ci`, offline cache), `npm run build`, all
  **206 unit tests**, and `git diff --check` pass. The build still notices
  44 packages; no new dependencies or remote requests.
- All **five Chromium suites** pass against source: existing editor, folder,
  daily-navigation and interface suites plus the new roadmap suite.
- Roadmap coverage: safe/live preview and 375px layout, persisted snippets and
  real Tab placeholder navigation, independent templates, transform undo and
  malformed-input protection, macro recording/rename/reload/playback/one undo,
  named/loose workspace preservation, grouped-folder selection, injected quota
  failure rolling back a switch, complete browser shutdown/relaunch, and revoked
  directory permissions with no automatic prompt. Pure macro tests reject a
  failing later step without applying earlier edits.
- Inspected `artifacts/roadmap-preview.png` and `artifacts/roadmap-projects.png`.
  Additional dark project capture is available. Screenshots are local artifacts,
  not shipped extension resources.
- Local ZIP integrity and byte equality of all **36 runtime files** with source
  and the extracted folder pass. This includes the new native import
  `lib/editor-projects.mjs`. The official ZIP's hash was checked unchanged.
- Candidate `artifacts/jot-it-roadmap-local.zip` SHA256:
  `11e73d0e471807d08ad88882f45ab8af4a371d5a67501160feccac153478c43f`.

## Docs updated

Architecture/module map and storage shapes, glossary, ADR-0021/index/backlinks,
roadmap, productivity/workspace/interface/folder specs, README, unreleased
changelog and release checklist. The prior 0004 documents remain intact.

## Left for next time

Implementation is local/uncommitted at version 1.12.0. Candidate ZIP:
`artifacts/jot-it-roadmap-local.zip`; unpacked directory:
`artifacts/jot-it-roadmap/`. Published release assets and earlier local candidates
are unchanged. A future release needs a version bump, commit and publication.

Native Mac/Windows pickers, actual permission prompts and actual Mac docked
sidebar UI remain hardware release checks. Automated folder tests use real OPFS
handles; the Notes-return harness still emulates docked context/sidePanel.open
as described in entry 0004. Additional encodings, keymap configuration, outlines,
formatters/linters and larger-file support are optional future candidates,
not incomplete parts of these five priorities.
