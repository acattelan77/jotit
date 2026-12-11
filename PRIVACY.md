# Privacy Policy - Jot it!

**Last updated:** 2026-12-11

## Summary

Jot it! stores notes locally in Chrome and exports Markdown files to your
device. It does not send your notes, selected text, page titles, URLs, or usage
data to any server. It does not use analytics, ads, or tracking.

## Data The Extension Handles

- Note content you type in the editor.
- The note date and time.
- The active page title and URL, used to prefill note context and build exported
  YAML frontmatter metadata.
- Text you select on ordinary web pages, only if you turn on **Page
  selections** and Chrome grants access to web pages. While the notes UI is
  open the extension shows the selection as pending and only inserts it after
  you click **Add selection**; otherwise selection messages are dropped. Text
  you send with the right-click **Jot it!** menu: **Send selection to Jot it!**
  adds it to your note; Proofread, Reorganize and Shorten show an on-device
  suggestion in the side panel. The right-click menu needs no access to web
  pages: Chrome passes only the selected text when you click an item.
- Images you explicitly paste into the editor, including supported copied web
  image URLs and local clipboard image data.
- Local preferences such as title lock and debug logging.
- A library of every note you've written with real content, saved
  automatically as you type so you can browse, search, reopen, export, or
  delete it later.

## Where Data Is Stored

- Draft notes are stored in `chrome.storage.local` on your device.
- Preferences are stored in `chrome.storage.local`.
- The note library is stored in IndexedDB on your device, in a database local
  to the extension. It is never sent anywhere; nothing about it leaves your
  browser.
- Exported notes are saved as `.md` files through Chrome's Downloads flow. When
  a note includes images, supported image attachments are saved in an
  `attachments/` folder next to the exported note.

The full-tab text editor also stores open document contents, recovery copies,
view preferences, and user-selected file handles in extension-local IndexedDB.
Files are read/written only through the browser's user-authorized file access.
Recovery contents are retained until their document is closed/discarded, browser
storage is cleared, or the extension is uninstalled. Removing a recovery document
never deletes its backing file. CodeMirror and language support are packaged
inside the extension and do not make network requests.

Folder workflows store the selected directory handle and exclusion preferences
locally. Folder searches and previews run in a locally packaged worker, only
when requested. Replacement batches store original and intended replacement
bytes and file handles in IndexedDB before applying writes. These recovery
backups stay on your device until a restored backup is explicitly deleted or
extension storage is cleared/uninstalled. Restoring/deleting a backup never
sends file contents elsewhere. Text tools and comparisons run locally.

Daily navigation also keeps up to ten recent folder handles with exclusion
settings/timestamps and per-document bookmark positions locally. Quick Open lists
filenames in the selected folder, without reading contents until opening a file.
Visible backing files are read-checked for external changes while the workspace
is visible and idle. Checks never request permission automatically or send data
elsewhere. Explicitly reloading a document with unsaved edits first preserves an
independent local recovery copy. Forgetting recent folders does not delete files.

## Portable Note Backups

Back up notes writes a user-selected local JSON file containing the note library,
inline image data and captured active draft. Restore reads that local file only
after selection and adds notes without overwriting existing versions. Backups
are plain files, not encrypted archives or cloud synchronization. They exclude
workspace recovery, file/directory handles, permissions, preferences and model
caches. No backup/restore data is sent to a server. Keep an external backup before
changing extension identity/profile or uninstalling.

## Network Use

The extension does not send data to an application server. All note editing,
local draft saving, selected-text handling, and Markdown generation run inside
Chrome on your device. If you export a note that references a supported web
image URL, Chrome may download that image URL as an attachment as part of the
user-initiated export. If you choose Download model in the optional local
writing tools, the extension downloads model data from Hugging Face, as
described in [Optional Local Writing Tools](#optional-local-writing-tools).
These are the only network requests the extension makes.

Access to web pages is optional and off until you turn on **Page selections**.
Then a small helper script runs on the pages you allowed to notice text you
select. It passes the selection to the extension inside Chrome; if Jot it! is
not open for that tab, the selection is discarded. It never leaves your
browser. Turning **Page selections** off removes the access and the helper.
Without page access, web images that a site will not share with the extension
stay as links in exported notes.

## Image Safety

- Pasted HTML is not trusted or inserted into the note.
- Only common raster image formats are accepted: PNG, JPEG, GIF, WebP, and AVIF.
- SVG images are intentionally not accepted.
- Large pasted images are rejected before being stored in the draft.

## What Is Not Collected

- No cookies, passwords, credentials, or payment information are collected.
- No browsing history is collected in the background.
- No analytics events are recorded.
- No note content or usage analytics is sold, shared, or transmitted to third parties.

## Data Retention

- Draft notes remain in local Chrome storage until you clear the note, overwrite
  the draft, clear extension storage, or uninstall the extension.
- Library entries remain in IndexedDB until you delete them individually from
  the library view, clear extension storage, or uninstall the extension.
  Deleting a library entry only removes it from the extension's index — it
  does not affect any copy of that note already exported to disk.
- Exported Markdown files and image attachments remain wherever you save them.

## Contact

If you have questions about privacy, contact the developer through the Chrome
Web Store listing.

## Optional Local Writing Tools

The side panel, the full editor and the right-click menu can run SmolLM3 3B
locally for writing suggestions. One copy of the model runs in a hidden
extension page (an offscreen document) that only the extension's own pages can
talk to; it keeps no text after answering. Text you select on a web page and
send to a writing tool is processed the same way, on your device, and is not
written back to the page; it is added to a note only if you choose Add to
note. The optional
Download model action retrieves about 1.75 GB of pinned model data from Hugging
Face and its download CDN. Those providers receive ordinary download-request
metadata such as your IP address; no note text, prompts, titles, URLs or usage
events are included. Inference uses your device's GPU, with no server/API call
or cloud fallback. Executable runtime code is packaged with the extension.

Model data is cached locally in Chrome Cache Storage until removed with Remove
download, evicted by Chrome, cleared with extension storage or uninstalled.
Unload model releases memory without deleting the cache. Neither action deletes
notes. Proposed revisions remain in memory until accepted or discarded. Only
acceptance changes the document, followed by its existing local recovery/library
synchronization. Rejected proposals are not added to notes or recovery.

Replacing the model does not read or migrate notes or recovery. A previously
downloaded Gemma cache is not reused or automatically deleted; Remove download
in the current tools removes SmolLM3 data only.
