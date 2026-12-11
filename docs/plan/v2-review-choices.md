# Jot it! 2.0: provisional choices to confirm on the build

Each 2.0 workstream records here the choices it made without stopping for the
owner, per `v2-plan.md` ("Choices without stopping the line"). Alessandro
confirms or changes each one while reviewing the 2.0 build. Keep one section
per workstream; give the recommended option taken, the alternatives, and how
to change it.

## M2 Brand (ADR-0028)

* **Accent variant: B, ink and marker.** Yellow only as fills (Save file, New
  note tint, selection, pressed states); ink text and focus in light mode,
  yellow accent in dark mode. Alternative A used an olive-gold accent for
  links, icons and the filled button; it lost the marker look. To change: the
  accent and primary rows in `scripts/design-tokens.mjs`, then `npm run tokens`.
* **Reading font: Literata** for note content (panel title and note, Markdown
  documents, preview). Alternatives sampled: Source Serif 4 (more neutral) and
  iA Writer Quattro (typewriter feel, close to a known writing app's look).
  To change: `--font-reading` and the `@font-face` rules in `theme.css`.
* **Signature shape: marker-tip pill** (`18px 18px 18px 6px`) on New note and
  Save file. Alternative: plain pill, or a fully squared 12px rectangle. To
  change: `--shape-signature` in `theme.css`.
* **What to look at:** whether yellow buttons read as primary without feeling
  loud, whether Literata is comfortable at your usual zoom, and whether the
  tip corner reads as intentional.

## M4 Batch B, side panel layout (ADR-0033)

* **Text size behind a footer button.** Zoom moved from its own row into a
  menu above an "Aa" Text size button. Alternative: a More (three dots) footer
  menu holding zoom and Save as. To change: the `.text-size` block in
  `sidepanel.html` and `mountTextSizeMenu` in `lib/editor-zoom.mjs`.
* **Narrow thresholds.** Character count hides below 420px, Save as and
  Library labels below 340px, and the formatting bar moves four tools into
  More below 300px of bar width. To change: the media and container queries
  marked ADR-0033 in `sidepanel.css` and `lib/editor-surface.css`.
* **Neutral pressed state** for Library and the workspace toggles, and a
  neutral active line, instead of yellow. Alternative: keep yellow and change
  New note to a plain outlined button instead. To change: the
  `aria-pressed` rules marked ADR-0033 and `.cm-activeLine` in
  `editor/source-editor.mjs`.
* **What to look at:** whether you miss the zoom row, whether the More
  formatting menu is easy to find in a narrow panel, and whether an open
  Library is now obvious at a glance.

## M5 Writing tools and right-click menu (ADR-0031)

* **All three tools labelled experimental.** The real-text evaluation has not
  run yet (it needs a WebGPU machine and access to Wikipedia and Hugging Face;
  see `docs/evaluations/writing-tools-real-text.md`). Alternative: feature
  Proofread on the earlier synthetic evidence (8 of 8 planted errors fixed),
  which the plan's rule does not allow. To change: run `npm run eval:writing`,
  then `WRITING_TOOL_STATUS` in `lib/writing-commands.js`.
* **Panel review display.** Word diff for Proofread; clean suggestion with a
  Show changes switch for Reorganize and Shorten. Alternative: always the
  diff. To change: the `checked` default in `panel/writing-review.mjs`.
* **Language.** Detected from the passage (English or Italian), browser
  language as tie-break, changeable in the review. Alternative: always the
  browser language. To change: `detectWritingLanguage` callers.
* **Add to note.** Inserts the suggestion at the cursor as plain Markdown
  followed by the page link. Alternative: a quote or code block like Send
  selection. To change: `addToNote` in `sidepanel.js`.
* **file: pages.** Web-page commands also appear on local files opened in
  Chrome. To change: the `page` patterns in `lib/writing-commands.js`.
* **What to look at:** right-click a selection on a web page, in the panel
  note and in the editor, and check that the Jot it! submenu appears in each
  (headless tests cannot open Chrome's native menu); that a web-page command
  opens the side panel; and whether the suggestions are useful on your own
  English and Italian text.

## Writing font choice (ADR-0034)

* **One global writing font**, shared by the panel and the workspace, not per
  note. Default Serif (Literata); Sans serif uses Roboto, Monospace the system
  monospace stack. Code files always stay monospace. Alternative: a per-note
  font stored with each note. To change the default: `DEFAULT_FONT` in
  `lib/editor-font.mjs`.
* **Where it lives:** the panel's Text size and font menu (footer "Aa"
  button) and a Font select in the workspace status bar; also "Writing font"
  in both command palettes.
* **What to look at:** switch a note with code to Monospace and back, and
  check the choice follows you between the panel and the editor.

## M4 Batch C, editor layout (ADR-0035)

* **Menus in the header, one row from 1100px.** Below that they take a second
  header row. Alternative: an overflow menu for File to Tools at narrow
  widths. To change the breakpoint: the `max-width: 1099px` block marked
  ADR-0035 in `editor/editor.css`.
* **Files toggle at the start of the tab strip.** Alternative: keep it at the
  end of the header.
* **List rows** in Projects, Snippets and Macros, selected row in the marker
  tint like the library's current note.
* **Palette groups** follow the registry order File, Edit, Format, View,
  Navigate, Library, Tools, Help.
* **What to look at:** whether you find the menus quickly in the header,
  and whether the grouped palette helps or feels long.

