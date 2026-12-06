# 2026-12-03 — Editor UI and UX redesign

Agent/session: Codex

## What I did

Redesigned the editor for the user's UI/UX request on the existing PR #1 branch.
Version 1.8.1 replaces the flat button wall with a compact app bar, central file
search, File/Edit/View/Tools menus, authored outline SVGs, frequent-action toolbar
and per-document status controls. Added temporary explorer collapse, clearer
dirty tabs, automatic active-tab visibility and removed the duplicate scratch
filename row. The original note panel remains a separate interface.

## Why

Every feature previously had equal visual weight and consumed several rows.
The new hierarchy exposes frequent actions and keeps all others in menus and
the existing command palette. See
[ADR-0014](../../decisions/0014-compact-editor-interface.md) and
[interface specification](../../specs/editor-interface.md).

## Verified

- Clean dependency installation/build, all 162 Node tests, syntax checks and
  whitespace checks pass. Generated runtime assets are committed.
- All four Chromium suites pass against the extracted
  `artifacts/jotit-1.8.1.zip`. Existing suites now open the actual menus before
  accessing relocated controls.
- New interface suite checks keyboard focus/arrows/Escape, one open menu,
  outside dismissal, disabled/pressed mirrors, native-picker user activation,
  explorer collapse without changing text, accessible icon names and active-tab
  visibility at 375, 480, 768, 1280 and 2048px. No page/toolbar overflow.
- Light/dark, menu and narrow screenshots inspected. Screenshot capture disables
  finite animations so theme transitions do not produce misleading colors.
- Existing explicit-save/conflict, folder replacement/recovery, split/diff,
  quota/permission and full browser restart flows pass; no HTTP requests or
  console/page/CSP errors.

## Docs updated

ADR/spec and indexes, architecture, glossary, roadmap, README, release checklist
and this handoff. No new dependency, permission or storage migration; local SVG
code is bundled and the font was already packaged.

## Left for next time

Native Mac/Windows picker/permission, hardware shortcut, IME and screen-reader
checks remain release work. The user previously said they cannot test now; no
user test is required to complete this implementation. Keep the existing PR
draft pending release validation; store publication remains separate.
