# 0042. Scroll single-pane prose with the browser page

Status: Accepted
Date: 2026-12-11
Amends: [0039](0039-adjustable-writing-width.md), presentation in [0022](0022-writing-first-layout.md).

## Context

The owner requested the browser scrollbar instead of a vertical scrollbar inside
the centered note. Moving only the visible scrollbar would leave the note as an
independently scrolling editor. The full-tab workspace also supports code, split
panes, preview and comparison, which need their existing bounded viewports.

## Decision

- A single Markdown or plain-text workspace document uses the actual browser
  page scroll. The editor grows vertically, retaining CodeMirror virtualization;
  its internal scroller has no vertical overflow. Horizontal scrolling remains
  available for unwrapped lines at Full width.
- Keep the header, document controls, ruler and footer sticky while the page
  scrolls. Measure responsive header/control heights with ResizeObserver and
  nonce-backed CSSOM properties in the existing writing-layout controller.
  CodeMirror scroll margins keep the caret clear of this fixed visual chrome.
- Code, split, preview and comparison views keep independent editor scrolling.
  Switching views transfers the stored source-relative scroll offset between
  the page and editor, without changing text, selection, undo or recovery schema.
  The quick-note side panel keeps its existing scrolling behavior.
- Workspace orchestration owns scroll-mode selection and recovery; the existing
  writing-layout controller owns responsive presentation measurements. Capture
  page scrolling for recovery and avoid replacing stored positions while a
  restore is pending or the source is hidden by comparison.

## Consequences

The normal full-tab note uses one browser page scrollbar outside the paper.
Advanced multi-pane views still have independent scrollbars. Page scroll events
participate in local recovery; no new storage key, message, dependency, permission
or network behavior is introduced. Existing recovery offsets remain source-relative.
Large-file, long-note, caret, reload, tab-switch and pane-transition regressions
must continue to exercise CodeMirror's viewport rendering and actual scroll owner.
