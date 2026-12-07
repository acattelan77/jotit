# 0015. Additional editor languages from CodeMirror packages and legacy modes

Status: Accepted
Date: 2026-12-07
Amends: [0011](0011-codemirror-workspace.md)

## Context

The workspace shipped with nine languages. Users editing shell scripts,
XML/SVG, C/C++, Java, PHP, Go, Rust and config files saw them as plain text.
Options were: official `@codemirror/lang-*` packages (Lezer grammars),
`@codemirror/legacy-modes` (ported CodeMirror 5 stream modes), or
`@codemirror/language-data` (lazy-loads every language, far larger and built
around dynamic imports the offline bundle does not split).

## Decision

- Add pinned `@codemirror/lang-xml`, `lang-cpp`, `lang-java`, `lang-php`,
  `lang-go` and `lang-rust` for languages with official Lezer grammars.
- Add pinned `@codemirror/legacy-modes` and import only the `shell`, `toml`,
  `properties` (INI) and `dockerfile` modes, wrapped with `StreamLanguage`.
  Only imported modes are bundled.
- Keep the language list, filename detection and Markdown fence aliases in
  `editor/documents.mjs`; `editor/workspace.mjs` maps keys to packages.
- Do not use `@codemirror/language-data`.

## Consequences

`editor/dist/workspace.js` grows from about 0.76 MB to 1.16 MB, loaded
locally only by the editor tab. Legacy-mode languages get colouring but no
syntax-tree features (folding by structure, smarter indentation) that Lezer
grammars provide. Adding a language means a pinned package or legacy-mode
import plus entries in `LANGUAGES`/extension maps; no dynamic loading.
