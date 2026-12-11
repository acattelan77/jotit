# Chrome Web Store submission pack

Draft listing copy, permission justifications and privacy-form answers for the
first Chrome Web Store submission. `GO_LIVE_PLAN.md` owns the gates and
checklist; this file owns the text that goes into the dashboard. Recheck it
against the manifest and `PRIVACY.md` before every submission.

Audited against version 1.17.3 (commit `fa73b39`) on 2026-12-10 and updated
for 1.18.0, which makes host access optional
([ADR-0026](../decisions/0026-optional-page-access.md)). Rechecked for 2.0.0
on 2026-12-11: new `offscreen` permission and right-click writing tools
(ADR-0031), `tabs` kept (ADR-0032), panel state in session storage
(ADR-0029), keyboard commands and writing font in the listing.

## Store risks found in the audit

1. **Broad host access.** Resolved in 1.18.0. Up to 1.17.3 the manifest
   required `http://*/*` and `https://*/*` with a static content script, so
   the install prompt read "Read and change all your data on all websites".
   Both patterns are now `optional_host_permissions`, requested only from the
   panel's **Page selections** checkbox. The optional permission may still be
   questioned in review; the justification below covers it.
2. **Single purpose.** The package contains a note side panel, a full-tab
   text/code workspace and optional local writing tools. The listing must
   present all three as one note-taking and writing purpose, or a reviewer may
   read it as several unrelated tools.
3. **Large optional download.** The writing tools fetch about 1.75 GB of model
   weights from Hugging Face on explicit request. This is data, not code: the
   runtime JavaScript and the pinned WASM (`editor/dist/smollm3-3b.wasm`) are
   packaged and the worker's fetch gate allows only the pinned model files.
   Say so in the remote-code answer and the description.
4. **Hosted privacy policy.** The dashboard needs a public URL. The
   repository is public, so the GitHub URL of `PRIVACY.md` on `main` works.

## Permission map (what uses each permission)

- `sidePanel`: the docked notes UI (`manifest.json` `side_panel`,
  `chrome.sidePanel.open/close/setOptions` in `sidepanel.js` and
  `editor/workspace.mjs`).
- `storage`: draft, preferences, text zoom and writing font, pending
  context-menu selections, and the tabs and detached windows that show
  Jot it! (`chrome.storage.local` and `chrome.storage.session`).
- `downloads`: Markdown and attachment export through Chrome Downloads
  (`panel/export-service.mjs`).
- `tabs`: reading the active tab's title and URL for note context and
  `pages_visited`, and finding or reusing the extension's own editor tab
  (`lib/note-utils.js`, `editor/launch.mjs`, `editor/workspace.mjs`).
- `scripting`: registering `content-selection.js` for the granted origins
  (`registerContentScripts`) and injecting it into tabs that were already open
  before the grant (`ensureSelectionScript` in `background.js`).
- `contextMenus`: the Jot it! right-click submenu: Send selection to Jot it!
  and the writing tools on selected text (`lib/writing-commands.js`,
  `background.js`).
- `offscreen`: one offscreen document (reason `WORKERS`) hosts the optional
  on-device writing model so the side panel, the editor and the right-click
  menu share one copy (`offscreen.js`, ADR-0031).
- Optional host access `http://*/*`, `https://*/*` (granted from **Page
  selections**):
  - the dynamically registered selection helper that offers a pending
    **Add selection** while Jot it! is open for the tab;
  - `scripting.executeScript` targets for the case above;
  - fetching web images that the user pasted into a note, at export time, so
    they can be saved as attachments (`fetchRemoteAttachmentBlob`). Without
    access, images from hosts without CORS headers stay as links.
- CSP `connect-src http: https:`: the same image export fetch and the
  explicit model download. `script-src` is `'self' 'wasm-unsafe-eval'`; there
  is no remote script, `unsafe-eval` or `unsafe-inline`.

## Listing copy

**Name:** Jot it!

**Summary (132 characters max):**
Take quick Markdown notes in a side panel while you browse, then save them as
files. Private, local-first, no account.

**Category:** Productivity (choose the closest subcategory, likely Tools, in
the dashboard).

**Description:**

Jot it! keeps a notes panel beside the page you are reading, so you can write
during meetings, video calls and research without switching tabs.

Write and save
* Markdown notes with headings, lists, code blocks, highlights and a
  timestamp button.
* Every note with real content is saved to a local library automatically.
  Search, pin, sort and filter notes by the current site.
* Pick the writing font: serif, sans serif or monospace.
* Export a note as a Markdown file with YAML frontmatter (date, time and the
  pages you visited), plus image attachments, ready for Obsidian and similar
  tools.

Capture from the page
* Right-click a selection and choose "Send selection to Jot it!" to add it
  with a link back to the source.
* Optional: turn on Page selections and Chrome asks for access to web pages.
  Then any text you select while Jot it! is open can be added with one click.

Keep writing in a full editor
* Open the same note in a full-tab Markdown and text editor with preview,
  folders, search and replace, snippets and text tools.

Use it from the keyboard
* Every action has a shortcut or is one search away in the command palette.
  Press ? in the panel to see them all.

Optional local writing help (experimental)
* Reorganize, proofread or shorten a passage with a small language model that
  runs on your own GPU. Nothing is sent to a server. The model (about 1.75 GB)
  is downloaded only when you click Download model, and you review every
  change before accepting it.
* Right-click selected text, in your note or on any web page, and choose
  Jot it! to proofread, reorganize or shorten it. On web pages you get a
  suggestion to copy or add to your note; the page itself is not changed.
<!-- Listing copy follows the writing-tools verdict (ADR-0031): drop
"(experimental)" from the heading only for tools whose WRITING_TOOL_STATUS is
"featured" after the real-text evaluation. -->

Private by design
* No account, no analytics, no tracking. Notes stay in your browser until you
  export them.

## Single-purpose statement

Jot it! is a note-taking tool: it lets users write, capture and organize notes
about the pages they browse and save them as local Markdown files. The full
editor and the optional local writing tools edit those same notes.

## Permission justifications (dashboard text)

- **sidePanel:** Shows the notes editor in Chrome's side panel next to the
  page the user is reading.
- **storage:** Saves the current draft and the user's preferences on the
  device so notes survive closing the panel.
- **downloads:** Saves notes as Markdown files, with their image attachments,
  when the user exports.
- **tabs:** Reads the active tab's title and URL to prefill the note title,
  record the pages visited in the exported note and filter the library by
  the current site. Titles and URLs are stored only on the device, in the
  user's notes. The permission is needed because the panel stays open while
  the user switches tabs, which `activeTab` does not cover (ADR-0032).
- **scripting:** Registers the selection helper on the sites the user allowed
  through the optional Page selections setting, and adds it to tabs that were
  already open, so selected text can be added without reloading the page.
- **contextMenus:** Provides the right-click Jot it! menu: send selected text
  to the note, or get an on-device Proofread, Reorganize or Shorten
  suggestion for it in the side panel. Only the selected text Chrome passes on
  the click is used; nothing is written back to the page.
- **offscreen:** Runs the optional on-device writing model in one hidden
  extension page, so the side panel, the editor and the right-click menu share
  one copy of the model instead of loading it several times. It makes no
  network requests besides the model download the user starts.
- **Optional host permissions:** Requested only when the user turns on Page
  selections. A small script on web pages then notices text the user selects
  and, only while Jot it! is open for that tab, offers it as a pending "Add
  selection" action. Nothing is inserted until the user clicks. The same
  access lets export save images the user pasted into a note. No page content
  is sent anywhere. Turning the setting off removes the access.

**Remote code:** No. All JavaScript and the WebAssembly runtime are packaged.
The optional writing tools download model weights (data) from Hugging Face
only after an explicit user action; the packaged runtime only accepts the
pinned model files.

## Privacy practices form

Data handling below is local to the device; nothing is transmitted to the
developer. Whether purely local handling counts as "collection" in the form is
not settled by this audit. The conservative choice is to declare what the
extension stores:

- **Website content:** yes (selected page text the user adds or sends to a
  writing tool through the context menu, or adds through the optional Page
  selections; page titles). Writing suggestions are computed on the device.
- **Web history:** yes (URLs of pages visited while writing a note, stored in
  the note's frontmatter).
- All other categories (personal identity, health, financial, authentication,
  personal communications, location, user activity): no.

Certify all three statements: data is not sold to third parties, not used or
transferred for purposes unrelated to the single purpose, and not used for
creditworthiness or lending.

**Privacy policy URL:**
https://github.com/acattelan77/jotit/blob/main/PRIVACY.md

**Support URL:** https://github.com/acattelan77/jotit/issues

## Still needed from the owner

- Screenshots (1280x800 or 640x400) from the packaged extension, and a
  440x280 small promo tile.
- Developer account, contact email and verification in the dashboard.
- Gate 1 native QA on current Chrome stable (Phase 2 of `GO_LIVE_PLAN.md`).
- Native check of the Page selections grant flow (see
  `RELEASE_CHECKLIST.md`); the headless checks cannot accept Chrome's prompt.
