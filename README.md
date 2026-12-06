# Jot it!

Jot it! is a Chrome extension for taking quick notes in the browser side panel.
It keeps a local draft while you write, can detach into a small standalone
window, and exports clean Markdown files when you are done.

## What It Does

- Opens a note editor in Chrome's side panel from the toolbar icon or extension
  command.
- Can detach the side panel into a standalone popup window, then reattach it.
- Prefills the note context from the active page title and lets you lock or edit
  that title.
- Includes date and time controls for the note.
- Supports basic rich-text formatting: bold, italic, heading, bullet list,
  numbered list, inline code, code block, highlight, and a one-click
  timestamp insert. Chrome-managed keyboard shortcuts are available for every
  stable action; four common actions have defaults and the rest can be assigned
  by the user.
- Detects selected page text while the side panel or detached window is open and
  offers an explicit **Add selection** action.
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

## Text and code editor

Click **Open editor** in the side panel to open the full-tab workspace. Use
**New**, **Open file**, **Save**, and **Save as** for plain text and code files.
Document tabs keep separate undo histories. Choose a language, indentation,
wrapping, regex find/replace, or go to line from the toolbar.

Recovery copies save locally and restore open documents after reopening Chrome.
**Saved locally for recovery** does not mean **Saved to file**. Save explicitly
to update the file. Changed files on disk trigger a conflict instead of being
overwritten. Supported files are UTF-8, up to 10 MiB, with uniform LF or CRLF
endings; BOM, whitespace and final-newline choices are preserved.

**Copy note to editor** creates an independent Markdown-body copy. Pending page
selections have an **Edit text** action. In the workspace, select text and click
**Selection → note** to add it to the note library. Copies do not stay linked.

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
**Check disk** refreshes that check. A change offers a read-only comparison or
an explicit reload. **Keep edits & reload** first preserves unsaved text as a
separate local-edit document; if that recovery write fails, reload is canceled.
**Keep editing** never allows Save to silently overwrite a changed disk file.
Missing/unsupported files and revoked permissions leave local edits untouched.

All features work offline. Automated browser suites cover Chromium flows and
restart recovery; native OS dialog/hardware verification remains a release check.
See [daily workflows](docs/specs/daily-editor-workflows.md).

## Install From GitHub

Requires Chrome 116 or newer.

1. Open the GitHub repository:
   `https://github.com/acattelan77/jotit`
2. Click the green **Code** button.
3. Click **Download ZIP**.
4. Unzip the downloaded file. This creates a folder such as
   `jotit-main`.
5. Open Chrome and go to `chrome://extensions`.
6. Enable **Developer mode** in the top-right corner.
7. Click **Load unpacked**.
8. Select the unzipped `jotit-main` folder, the one containing
   `manifest.json`.
9. Click the Jot it! toolbar icon to open the side panel.

Keep the unzipped folder on your computer. Chrome loads the extension from that
folder, so deleting or moving it can disable the extension.

To update later, download the latest ZIP from GitHub, unzip it, replace the old
folder, then click **Reload** for Jot it! on `chrome://extensions`.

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
4. Select text on a webpage while Jot it! is open, then click **Add selection**
   to insert it into the note with its page link.
5. Paste an image into the editor when you want it included with the note.
6. Use **Save .md** to export directly to Downloads, or **Save as...** to choose
   a destination folder when Chrome's folder picker is available. Notes with
   images export as a self-contained folder for Obsidian. Saving is
   export-only — the note is already kept in the library automatically as you
   type, whether or not you ever click Save.
7. Use **New note** to clear the current draft and start fresh.
8. Click the library icon in the header to browse every note you've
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
- `http://*/*`, `https://*/*`: allows selected text from ordinary web pages to
  be inserted into the open note.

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
- `lib/note-utils.js`: shared date, filename, URL, and Markdown helpers.
- `PRIVACY.md`: user-facing privacy policy.
- `RELEASE_CHECKLIST.md`: pre-release checks for Chrome Web Store publishing.

## Release

Use `RELEASE_CHECKLIST.md` before packaging or publishing the extension.
