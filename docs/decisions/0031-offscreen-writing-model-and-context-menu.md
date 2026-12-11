# 0031. One offscreen writing model, and writing commands in the right-click menu

Status: AI superseded by 0041; selection capture retained
Date: 2026-12-11

AI feature/runtime decisions superseded for 2.1.0 by
[0041](0041-remove-experimental-ai-writing.md). This record documents earlier releases.
Selection-only capture and its acknowledged queue are retained; the AI host/review protocol is retired.

## Context

Until 1.18 the writing tools (Proofread, Reorganize, Shorten) lived only in
the editor's Tools menu, and the model ran in a worker owned by the editor
page. The 2.0 plan (M5) adds a Jot it! right-click menu so the tools work
where the person is writing: in the side panel note, in the editor and on
selected web page text. Two pages each owning a worker would load two copies
of a 1.75 GB model into GPU memory, and the service worker cannot run WebGPU
work or a module worker itself.

Alessandro decided on 2026-12-10 that the model runs in an offscreen document
shared by the panel, the editor and the menu, and that on web pages 2.0 is
review-and-copy only, with in-place replacement in page fields deferred to 2.x.

## Decision

* **Offscreen host.** `offscreen.html` and `offscreen.js` host one
  `editor/dist/writing-worker.js`. The service worker creates the document on
  demand (`WRITING_HOST_ENSURE`, reason `WORKERS`); pages never create it.
  Pages connect with a runtime port named `jotit-writing` and keep the
  existing `{id, command, payload}` protocol. The host relays requests and
  replies by port and request id, accepts ports only from the extension's own
  pages, and stores nothing. `stop` terminates the shared worker and rejects
  every pending request, as cancelling did before. This adds the `offscreen`
  permission.
* **Menu.** One "Jot it!" submenu per surface, generated from
  `lib/writing-commands.js`, which holds the entries in the ADR-0030 registry
  shape; `lib/shortcuts.mjs` spreads them into `COMMANDS` (new surface
  `page` for Send selection), so the panel palette, the registry tests and
  the menu read the same list. It is a classic script so the service worker
  can load it with `importScripts`. Web pages (http, https, file) get Send selection to Jot it!,
  Proofread, Reorganize and Shorten, only for a text selection. The
  extension's own pages get the three tools for a selection or in an editable
  field. Experimental tools carry "(experimental)" in the label.
* **Web pages.** The command passes `selectionText` (plain text) from the
  menu click to the side panel through the existing selection queue, with an
  `action` field. The panel opens a compact review with Copy and Add to note.
  Nothing is written back to the page, and no host access or Page selections
  grant is needed.
* **Extension pages.** The service worker broadcasts `RUN_WRITING_COMMAND`
  with the clicked page URL. The panel or editor document with that path and
  focus runs the command on its selection, or on the whole note when nothing
  is selected, through the usual review: the panel's new compact review with
  a word diff, or the editor's existing dialog. Accept stays one undo step,
  refused for a changed note or lost Markdown links and code.
* **Keyboard.** `writing-proofread`, `writing-reorganize` and
  `writing-shorten` are unassigned Chrome commands forwarded to the panel;
  both palettes list the three tools.
* **Status label.** `WRITING_TOOL_STATUS` in `lib/writing-commands.js` is the
  one switch between featured and experimental for menus, the panel and the
  editor. It follows the real-text evaluation in
  `docs/evaluations/writing-real-text/`.

### Provisional choices for the 2.0 review

1. All three tools are labelled experimental until the real-text evaluation
   has run and passed (the set and harness are committed; see the evaluation
   report for why it has not run yet).
2. The panel review shows a word diff for Proofread and the clean suggestion
   for Reorganize and Shorten, with a Show changes switch.
3. The language is detected from the passage (English or Italian), with the
   browser language as tie-break, and can be changed in the review.
4. Add to note inserts the suggestion at the cursor followed by the page link,
   like Send selection, but as plain Markdown rather than a code block.
5. Web-page commands also appear on `file:` pages.

## Consequences

One model load serves every surface, and the menu works without host access.
The offscreen document stays alive while it hosts the worker; Unload model or
Stop terminates the worker and frees GPU memory, while the small document
remains until Chrome closes it. Stopping in one page also stops work started
in another, which is acceptable for a single-user tool with one model.

Chrome's native context menu cannot be opened in headless tests, so browser
checks send the same messages the menu click sends and unit tests check the
generated items. That extension pages, including the side panel and
CodeMirror editors, show these items in the native menu is checked by hand in
the 2.0 build review.

Replacing text inside web page fields is not possible in 2.0. It needs a page
script, `activeTab` and per-site testing, because rich web editors often
ignore programmatic edits.
