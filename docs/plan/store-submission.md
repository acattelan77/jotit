# Chrome Web Store submission pack

Draft listing copy, permission justifications and privacy-form answers for the
first Chrome Web Store submission. `GO_LIVE_PLAN.md` owns the gates and
checklist; this file owns the text that goes into the dashboard. Recheck it
against the manifest and `PRIVACY.md` before every submission.

Updated for 2.1.0 on December 11, 2026 after removing experimental AI writing
([ADR-0041](../decisions/0041-remove-experimental-ai-writing.md)). This remains
draft dashboard copy; neither this document nor a local package is Store submission.

## Store risks

- Optional HTTP(S) host access still needs justification for Page selections and
  remote-image attachment export. Basic notes and right-click capture work without it.
- Present the full editor and optional advanced workspace tools as supporting the
  same note-taking/writing purpose. Projects, macros and folder replacement stay
  secondary; there is no AI/model download or offscreen host.
- Supply current screenshots, a hosted privacy policy URL and remaining asset
  rights evidence before submission. The README still marks the Store URL pending.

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
- `contextMenus`: the Jot it! → Send selection to Jot it! action on selected page text
  (`lib/context-menu.js`, `background.js`).
- Optional host access `http://*/*`, `https://*/*` (granted from **Page
  selections**):
  - the dynamically registered selection helper that offers a pending
    **Add selection** while Jot it! is open for the tab;
  - `scripting.executeScript` targets for the case above;
  - fetching web images that the user pasted into a note, at export time, so
    they can be saved as attachments (`fetchRemoteAttachmentBlob`). Without
    access, images from hosts without CORS headers stay as links.
- CSP `connect-src http: https:`: explicit remote-image export fetches only.
  `script-src` is `'self'`; no remote script, JavaScript eval, inline script or
  WebAssembly exception is required.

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

Private by design
* No account, no analytics, no tracking. Notes stay in your browser until you
  export them.

## Single-purpose statement

Jot it! is a note-taking tool: it lets users write, capture and organize notes
about the pages they browse and save them as local Markdown files. The full
editor edits those same notes.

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
- **contextMenus:** Provides Jot it! → Send selection to Jot it! on selected page
  text. Only the selection Chrome passes on the click is used; nothing is written
  back to the page. No page-access grant is needed for this action.
- **Optional host permissions:** Requested only when the user turns on Page
  selections. A small script on web pages then notices text the user selects
  and, only while Jot it! is open for that tab, offers it as a pending "Add
  selection" action. Nothing is inserted until the user clicks. The same
  access lets export save images the user pasted into a note. No page content
  is sent anywhere. Turning the setting off removes the access.

**Remote code:** No. All runtime JavaScript, editor languages and the folder
worker are packaged. No executable/model download or inference service is included.
User-requested image exports fetch image bytes, not code.

## Privacy practices form

Data handling below is local to the device; nothing is transmitted to the
developer. Whether purely local handling counts as "collection" in the form is
not settled by this audit. The conservative choice is to declare what the
extension stores:

- **Website content:** yes (selected page text the user explicitly adds through
  the context menu or optional Page selections; page titles).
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
