# 2026-12-03 — Daily editor workflows

Agent/session: Codex

## What I did

Extended draft PR #1 on `feat/codemirror-workspace` with Quick Open, a command
palette, bookmarks, ten recent folders, and explicit external-file comparison
and reload. Version is 1.8.0. The user authorized proceeding without testing
now; implementation and automated verification are complete without requiring
their participation.

Dirty reload first persists an independent local-edit document. Recovery write
failure cancels reload with the original buffer intact. Dismissing a disk notice
does not bypass the existing byte-based save conflict guard. Automatic checks
only query permission; permission requests require an explicit action.

## Why

These are the accepted daily usability follow ups. See
[ADR-0013](../../decisions/0013-daily-navigation-and-external-file-checks.md) and
[daily workflows](../../specs/daily-editor-workflows.md). Navigation metadata uses
the existing IndexedDB state store; there are no new dependencies, database
upgrades, manifest permissions or runtime network calls.

## Verified

- Clean `npm ci`, offline bundle build, all 162 Node tests, syntax checks and
  `git diff --check` pass.
- All three headless Chrome for Testing 159 extension suites pass against the
  extracted `artifacts/jotit-1.8.0.zip` runtime package.
- Daily suite covers keyboard palettes and chained commands, picker user
  activation, filename indexing/cancellation, bookmark mapping/recovery, recent
  folders, read-only disk comparison, clean/dirty reload, recovery quota failure,
  dismissed-change save conflicts, denied permissions and missing/binary files.
- Full browser shutdown/relaunch with the same profile restores documents,
  bookmarks and recent folders. Light/dark/narrow layouts checked; suites assert
  no HTTP requests or console/page/CSP errors.
- Corrected a test timing race: Escape queues the native dialog close event, so
  the cancellation assertion now waits for worker termination.
- Picker methods use real origin-private file/directory handles. These checks do
  not establish native OS dialog or filesystem permission behavior.

## Docs updated

Architecture, glossary, roadmap, ADR/spec and indexes, README, privacy policy,
release checklist and this handoff. Regenerated the committed editor/worker
bundles. Updated the existing draft PR; publication remains separate.

## Left for next time

- Native Mac/Windows picker and cross-restart permission checks, hardware
  shortcuts, IME and accessibility remain release validation. Do not ask the
  user to perform these now; they said they cannot test.
- Macros, additional encodings and OS filesystem watchers remain future work.
- Keep the PR draft until release validation is completed. Local-edit recovery
  copies depend on browser storage and are not independent disk backups.
