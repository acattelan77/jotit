# 2026-12-11 — Browser page scrolling and snippet spacing

Agent/session: Codex

## What I did

On `codex/page-scroll-and-snippet-spacing`, addressed the owner's two UI requests:

- Single-pane full-tab Markdown/text documents grow with their content and use
  the actual browser page scrollbar. Header, document tools/tabs, ruler and footer
  stay visible; search panels and caret scrolling avoid those sticky controls.
- Preserved source-relative scroll offsets across reload, document changes and
  transitions through code, split, preview and comparison. Code/multi-pane views
  retain independent scrolling; the side panel is unchanged. Pending restores
  and hidden comparison sources cannot overwrite the saved source position.
- Snippets and templates now has a 12px gap between Saved items and New item,
  with matching widths at desktop and narrow sizes. Other manager controls stay.
- Rebuilt the workspace bundle and added geometry/recovery checks to existing
  browser drivers. Updated the large-text recovery assertion to check page scroll.

## Why

The centered note previously carried its own vertical scrollbar. The owner asked
for browser scrolling instead, and supplied a screenshot of the snippet creation
button touching the saved-items list. [ADR-0042](../../decisions/0042-page-scrolling-for-notes.md)
amends the earlier presentation decisions without changing storage or messages.

## Verified

- `npm ci --offline`, `npm run build`: passed; a second offline rebuild produces
  identical generated runtime bytes. No dependency or permission changes.
- `npm run lint`: passed for 97 files; `npm test`: 216 tests in 41 suites passed.
- `npm run test:browser`: all eight drivers passed. The final writing-layout
  rerun also verifies that Find stays between the sticky toolbar and footer.
- Long-note checks assert page scrolling with no internal vertical scroll range,
  end-caret visibility, exact recovered text, reload, tab changes and transitions
  through preview, split and comparison. Existing large-file virtualization,
  linked-note, deletion/export, folder, productivity, shortcut and backup checks
  remain passing, with no runtime/CSP errors or network requests.
- Snippet geometry checks cover 1000px and 375px widths. Inspected the narrow
  dialog and long-note captures. Native OS scrollbar visibility preferences and
  browser file/permission dialogs are not established by headless checks.
- Ignored receipts: `artifacts/page-scroll-*.log`,
  `artifacts/snippet-spacing-*.png` and `artifacts/writing-width/page-scroll.png`.

## Docs updated

Architecture, editor-interface spec, ADR-0042/index and amendments to 0022/0039,
roadmap and Unreleased changelog. No release/version bump is part of these fixes.

## Left for next time

The changes are prepared for a draft PR; the published 2.1.0 package and personal
Chrome installation were not replaced. No notes, recoveries or existing unpacked
folders were migrated/deleted. Preexisting local-only handoffs remain untouched.
