# Jot it!

Jot it! is a Chrome extension for taking quick notes in the browser side panel.
It keeps a local draft while you write, can detach into a small standalone
window, and exports clean Markdown files when you are done. It also includes a
full-tab text and code editor with syntax colouring for 20 languages, folder
search and replace, and local recovery copies, all working offline.

Version [2.0.0 is published on GitHub](https://github.com/acattelan77/jotit/releases/tag/v2.0.0).
Chrome Web Store submission remains separate. Build-review steps are in the
[2.0 review guide](docs/plan/v2-review-guide.md).

## What It Does

- Opens a note editor in Chrome's side panel from the toolbar icon or extension
  command.
- Can detach the side panel into a standalone popup window, then reattach it.
- Prefills the note context from the active page title and lets you lock or edit
  that title.
- Includes date and time controls for the note.
- Shares CodeMirror and Markdown formatting between the sidebar and workspace: bold, italic, heading, bullet list,
  numbered list, inline code, code block, highlight, and a one-click
  timestamp insert. Chrome-managed keyboard shortcuts are available for every
  stable action; four common actions have defaults and the rest can be assigned
  by the user.
- With **Page selections** turned on (Chrome asks for access to web pages first),
  detects selected page text while the side panel or detached window is open and
  offers an explicit **Add selection** action. You can also right-click selected
  text on any page and choose **Send selection to Jot it!**.
- Supports images explicitly pasted from the clipboard, including images copied
  from the web or from a local source, then exports them as Obsidian-friendly
  attachments.
- Autosaves the in-progress draft locally in Chrome.
- Automatically saves every note with real content to an in-extension library
  as you write — no explicit save action required. Browse, search, sort,
  pin, filter by site, reopen, export, delete (individually or in bulk), or
  import a previously-exported file, all from the library view.
- Exports notes as `.md` files through Chrome Downloads, with a Save As option.
  Notes with images are exported as a folder containing the note and an
  `attachments/` directory.
- Exports every saved note at once ("Export all") into a single chosen folder,
  or through Chrome Downloads if the folder picker isn't available.
- Saves note metadata as YAML frontmatter, including title, date, time, and
  pages visited.
- Opens a full-tab text and code editor for files on your computer, with syntax
  colouring, folders, search and replace, split view, and recovery copies. See
  [Text and code editor](#text-and-code-editor).

## Text and code editor

Click the **Open editor** icon in the side panel to open the full-tab workspace. The
**File** menu contains **New file…**, **Open file…** and **Open library**.
New file lets you choose the name and type (Markdown by default, plain text,
JSON and other code/data types). **Save as** and **Save file** sit at the bottom;
Ctrl/⌘+S saves. Document tabs
keep separate undo histories. The editor has line numbers, code folding,
multiple cursors, bracket matching, autocomplete, regex find/replace and go to
line. Language, indentation and wrapping are set per document in the status bar.
The next release adds a centered writing page for Markdown and plain text:
drag either ruler edge or use **View → Writing width** to adjust it. The default
is 816px; your choice is remembered and fits smaller panes automatically.
Bounded pages wrap prose; **Full width** restores the document's own wrap setting.

Use **View → Markdown preview** (the eye icon) for a live preview beside the
source. Drag the divider left/right to adjust its width; the workspace remembers
your choice. Focus it for arrow-key resizing; Enter resets equal widths.
**Tools → Snippets and templates** stores reusable text with Tab-through
placeholders; templates start a new document. Tools also offers 30 undoable text
transformations: case/line operations, JSON, URL/Base64/HTML and CSV/TSV tables.
**Tools → Local writing tools** offers local SmolLM3 3B Reorganize, Proofread
and Shorten in English/Italian. All three are experimental pending the real-text
evaluation. The panel and editor palettes and the **Jot it!** right-click menu
also offer these tools, sharing one model in an offscreen extension page.
First use optionally downloads about 1.75 GB;
your text stays on-device. Review the proposed revision and accept or reject it;
accepted changes can be undone. Proposals that lose Markdown link destinations
or change code blocks/inline code cannot be accepted. Meaning still needs review.
WebGPU/shader-f16 is required. See
[behavior and limitations](docs/specs/local-writing-tools.md).

Record editing macros from Tools, then rename and play them from Saved macros.
Playback is preflighted and can be undone in one step.

**Projects** saves named workspaces with documents, settings and groups of
folders. Choose one project folder for search/replacement, and switch back to
**No project** at any time. Switching preserves unsaved text
locally and reopens the editor; writing files remains an explicit Save action.
All five features work offline. See
[Editor productivity](docs/specs/editor-productivity.md) for behavior and limits.

### Languages

The language is detected from the file name, and you can change it from the
status bar. Each language gets syntax colouring in the light and dark themes:

| Language | File extensions |
|---|---|
| Markdown | `.md` `.markdown` |
| JavaScript | `.js` `.mjs` `.cjs` `.jsx` |
| TypeScript | `.ts` `.mts` `.cts` `.tsx` |
| JSON | `.json` |
| HTML | `.html` `.htm` |
| CSS | `.css` |
| XML | `.xml` `.svg` `.xsd` `.xsl` `.xslt` `.plist` `.rss` `.atom` |
| Python | `.py` |
| SQL | `.sql` |
| YAML | `.yml` `.yaml` |
| Shell (Bash) | `.sh` `.bash` `.zsh` `.ksh` `.bashrc` `.zshrc` `.bash_profile` |
| C / C++ | `.c` `.h` `.cpp` `.cc` `.cxx` `.hpp` `.hh` `.hxx` |
| Java | `.java` |
| PHP | `.php` `.phtml` |
| Go | `.go` |
| Rust | `.rs` |
| TOML | `.toml` |
| INI / Properties | `.ini` `.cfg` `.conf` `.properties` `.env` `.editorconfig` |
| Dockerfile | files named `Dockerfile` |

Other files open as plain text. In Markdown documents, fenced code blocks are
coloured when their tag names one of these languages or its extension
(` ```js `, ` ```bash `, ` ```python `, ` ```c++ `, …); other tags stay plain.

### Saving and recovery

Recovery copies save locally and restore open documents after reopening Chrome.
Recovery does not write to backing files. Save explicitly
to update a file. Changed files on disk trigger a conflict instead of being
overwritten. Supported files are UTF-8, up to 10 MiB, with uniform LF or CRLF
endings; BOM, whitespace and final-newline choices are preserved.

### Notes and the editor

Click **Open editor** in the sidebar header to continue the same Markdown note in
the full editor. The sidebar closes once the note is ready. Body edits stay in
sync with the original note and its library entry. New documents default to
Markdown. **Notes** returns to the docked sidebar with that note and closes the
editor tab after saving its session. Autosave runs without success messages.
Pending page selections have
an **Open in editor** action. In the workspace, select text and choose
**Edit → Copy selection to a note** to add it to the note library. Copies do not
stay linked to their source.

### Development

The checked-in bundle works offline with no server. Loading the unpacked
extension does not require installing Node or running a build. For development,
run `npm ci`, `npm run build`, and `npm test`; commit updated `editor/dist/`
files with source changes. For browser checks, install an extension-capable browser with
`npx playwright-core install chromium`, then run `npm run test:browser`
(or set `CHROMIUM_PATH` to an existing compatible executable). See
[workspace specification](docs/specs/editor-workspace.md) for behavior and limits.

## Folders and editing tools

**Open folder** adds a collapsible file browser. Filter by relative filename,
edit excluded directory names, or switch to **Search** for literal/regex search
across the folder. Cancel stops the search worker immediately. Large scans and
unsupported files are reported rather than silently treated as a complete scan.

**Preview replacements** shows selectable files, excerpts and full read-only
diffs. Apply saves original file bytes locally before changing anything and
refuses unsaved buffers or files changed since the preview. Use **Recover
replacements** to restore originals, including after an interrupted batch.
Recovery preserves later external edits by reporting a conflict. Backups use
extension-local browser storage and are not an external backup service.

**Split view** edits two independent documents; the focused pane owns Save and
the toolbar. **Compare** displays read-only snapshots of two open buffers.
Text tools sort/deduplicate lines, change case, trim trailing whitespace and
format/validate JSON, all with Undo. Tools do not implicitly save files.

Folder reads/writes require the browser's permission for the chosen directory.
See [folder workflows](docs/specs/folder-workspace.md) for search limits,
replacement/recovery behavior and platform release checks.

## Daily navigation

The editor uses compact **File**, **Edit**, **View** and **Tools** menus, with
icon shortcuts for frequent actions. The folder icon opens or hides the file
explorer. Language, indentation and wrapping live in the status bar. On narrow
windows, the menus keep every action available without a crowded toolbar.

**Quick Open** finds open documents and filenames in the selected folder;
**Commands** finds editor actions. Use Arrow Up/Down and Enter to choose, Escape
to close. Inside the editor, Ctrl/⌘+P opens Quick Open and Ctrl/⌘+Shift+P opens
Commands. **Recent folders** remembers your last ten selected folders locally.

**Bookmark line** marks the current line; **Bookmarks** lists marks across open
documents. F2/Shift+F2 navigate the focused document's marks, and Ctrl/⌘+F2 toggles
a mark. Marks follow edits and survive recovery without changing file contents.

Visible backing files are checked for outside edits while the workspace is idle.
**View → Check files for changes** refreshes that check. A change offers a read-only comparison or
an explicit reload. **Keep edits & reload** first preserves unsaved text as a
separate local-edit document; if that recovery write fails, reload is canceled.
**Keep editing** never allows Save to silently overwrite a changed disk file.
Missing/unsupported files and revoked permissions leave local edits untouched.

All features work offline. Automated browser suites cover Chromium flows and
restart recovery; native OS dialog/hardware verification remains a release check.
See [daily workflows](docs/specs/daily-editor-workflows.md).

## Install From GitHub

Requires Chrome 116 or newer.

### From a release (recommended)

1. Open the [latest release](https://github.com/acattelan77/jotit/releases/latest)
   and download `jot-it-<version>.zip`.
2. Unzip it. This creates a folder named `jot-it-<version>` containing only the
   files the extension needs.
3. Open Chrome and go to `chrome://extensions`.
4. Enable **Developer mode** in the top-right corner.
5. Click **Load unpacked** and select the unzipped folder, the one containing
   `manifest.json`.
6. Click the Jot it! toolbar icon to open the side panel.

### From the source code

1. Open the [GitHub repository](https://github.com/acattelan77/jotit) and
   select **release/2.0** in the branch selector to review 2.0.0.
2. Click the green **Code** button.
3. Click **Download ZIP**.
4. Unzip the downloaded file. This creates a folder such as
   `jotit-release-2.0`.
5. Open Chrome and go to `chrome://extensions`.
6. Enable **Developer mode** in the top-right corner.
7. Click **Load unpacked**.
8. Select the unzipped source folder, the one containing
   `manifest.json`.
9. Click the Jot it! toolbar icon to open the side panel.

Keep the unzipped folder on your computer. Chrome loads the extension from that
folder, so deleting or moving it can disable the extension.

Before moving to another extension folder/profile or a Store installation,
use **Library → Back up notes** and retain the JSON file. In the new copy,
choose **Restore backup**, verify your notes/images, and only then retire the
old installation. Restore keeps existing notes and saves conflicting versions
separately. Markdown Export all remains useful for Obsidian, but does not
preserve all note identities, metadata or inline image data on re-import.
See [note backup and upgrade safety](docs/specs/note-backup.md).

To update later, keep the same Chrome profile and **do not uninstall**. Download
the latest ZIP, unzip it, replace the **contents** of
the folder you already load from, then click **Reload** for Jot it! on
`chrome://extensions`. Chrome identifies an unpacked extension by its folder
path: loading a different folder installs a separate copy with an empty note
library.

## Install For Development

Requires Chrome 116 or newer.

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select this project folder.
5. Click the Jot it! toolbar icon to open the side panel.

## How To Use

1. Open Jot it! from the Chrome toolbar.
2. Write in the editor and use the toolbar for formatting.
3. Edit the context title if needed, or lock it to prevent page changes from
   replacing it.
4. Turn on **Page selections** once, then select text on a webpage while Jot it!
   is open and click **Add selection** to insert it with its page link.
5. Paste an image into the editor when you want it included with the note.
6. Use the bottom **Save file** button to export to Downloads (or a previously
   remembered folder), or **Save as…** to choose
   a destination folder when Chrome's folder picker is available. Notes with
   images export as a self-contained folder for Obsidian. Saving is
   export-only — the note is already kept in the library automatically as you
   type, whether or not you ever click Save.
7. Use **New note** to clear the current draft and start fresh.
8. Use the header's **Library** button to browse every note you've
   written. Search by title, body, or visited page; sort by
   recently updated, recently created, or title; filter to notes with a
   visited page on the site you're currently on; pin the notes you return to
   often; click a note to reopen it in the editor; use the per-row Save
   button to export a single note without opening it, or Delete to remove it
   from the library (this does not delete an already-exported file on disk).
   Use **Select** to check off several notes and delete them together. Use
   **Import** to bring a previously-exported `.md` file back into the
   library. Use **Export all** to export every saved note at once.
9. To view or customize keyboard shortcuts, open
   `chrome://extensions/shortcuts`. Jot it! suggests Cmd/Ctrl+Shift+Y to open
   the app, U for a new note, K to export, and L for the library. Open Jot it!
   first before using contextual shortcuts such as formatting or date controls.

## Data And Privacy

Jot it! is local-first. It does not send notes, selections, page titles, URLs,
or usage data to a server, and it does not include analytics or tracking.

Draft notes, pasted image data, title-lock preference, and debug preference
are stored in `chrome.storage.local`. The note library (every note you've
written, kept for browsing/search/reopen) is
stored in IndexedDB, on your device only. Exports are saved as Markdown files
and image attachments through Chrome's Downloads flow. See `PRIVACY.md` for
the full policy.

## Permissions

- `sidePanel`: shows the side-panel interface.
- `storage`: saves the local draft and preferences.
- `downloads`: exports Markdown files.
- `tabs`: reads the active tab title and URL for note context.
- `scripting`: injects the selection helper when needed.
- `contextMenus`: adds **Send selection to Jot it!** and the three writing
  tools to the **Jot it!** right-click menu.
- `offscreen`: hosts one optional local writing-model worker shared by the
  panel and editor.
- `http://*/*`, `https://*/*` (optional, requested only when you turn on
  **Page selections**): lets the selection helper run on web pages and lets
  export save pasted web images as attachments. Without it, those images stay
  as links.

## Project Files

- `manifest.json`: Chrome extension manifest and permission list.
- `background.js`: side-panel opening, detached-window coordination, and
  selection forwarding.
- `content-selection.js`: selected-text detector for web pages.
- `sidepanel.html`: extension UI structure.
- `sidepanel.css`: design system implementation and responsive styling.
- `sidepanel.js`: native-module entry point coordinating editor behavior,
  context, library UI, panel lifecycle, and Chrome commands.
- `panel/`: cohesive state, storage, date/time, date-picker, and export-service
  modules used by the side-panel entry point.
- `note-library.js`: IndexedDB wrapper for the note library (save, list,
  search, delete).
- `lib/note-utils.js`: shared date, filename, URL, and image metadata helpers.
- `editor.html`, `editor/`: the full-tab text and code editor (CodeMirror 6
  source modules and styles).
- `editor/dist/`: the built editor bundle and third-party license notices,
  committed so the extension loads without a build step.
- `scripts/`: the editor build, design-token and release-packaging scripts, and the Chromium browser checks.
- `test/`: unit tests (`npm test`).
- `CHANGELOG.md`: user-facing changes per release.
- `PRIVACY.md`: user-facing privacy policy.
- `RELEASE_CHECKLIST.md`: pre-release checks for Chrome Web Store publishing.

## Release

Use `RELEASE_CHECKLIST.md` before packaging or publishing the extension.
To build the upload ZIP, commit your changes and run:

```bash
npm run package
```

This writes `artifacts/jot-it-<version>.zip` (the `artifacts/` folder is
gitignored). Add `-- --list` to print the packaged files without writing.

Pushing a version tag (`git tag vX.Y.Z && git push origin vX.Y.Z`) runs the
Release workflow. It tests and packages the tagged commit and publishes the
GitHub release, with the ZIP attached and the `CHANGELOG.md` entry as notes.

Local build/test outputs and their retention policy are documented in
[development and artifact hygiene](docs/development.md).
