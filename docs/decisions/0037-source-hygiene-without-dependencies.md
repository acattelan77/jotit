# 0037. Check source hygiene without adding a formatter dependency

Status: Accepted
Date: 2026-12-11

## Context

The 2.0 review requests consistent lint/formatting in a PR separate from logic
changes. Existing sources use two-space indentation, double-quoted JavaScript
strings and semicolons, but there is no automated whitespace/syntax command.
A wholesale formatter pass would obscure the candidate fixes and historical
documents. The project already constrains new dependencies through ADR-0001.

## Decision

Add `.editorconfig` for editor whitespace defaults and `npm run lint`, using
only Node built-ins. Check maintained root, editor, panel, lib, scripts, test
and GitHub workflow sources for LF/final newline, trailing whitespace and tab
indentation; parse JavaScript with Node's syntax checker and JSON with
JSON.parse. Include new unignored files. Exclude generated editor/dist assets,
third-party notices, historical docs and design mockups from this command.
Wire it into the existing unit CI job before build/tests.

Expand densely packed writing transport/offscreen statements for readability
in this formatting-only PR. Preserve behaviour and verify generated bundles
and normalized minified JavaScript remain identical. No dependency, automatic
code rewriting or runtime/build step is added.

## Consequences

Contributors have one lightweight hygiene command and shared editor defaults.
This catches syntax/whitespace/JSON errors; it is not semantic linting, unused-
variable analysis or a comprehensive JavaScript style formatter. Future semantic
lint tooling needs its own dependency/convention assessment. Existing two-space
style is retained without reformatting the repository or historical evidence.
