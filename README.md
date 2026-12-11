# Jot it!

Take source-linked Markdown notes beside the pages you browse, keep them locally, and export them as files.

Jot it! is a Chrome side-panel extension for people who take notes while reading,
comparing sources, or working across browser tabs. Write your own observations,
add selected text with a link to its source, and find the note again in a local
library. No account is required.

## See the workflow

> **Screenshot placeholder:** Show a public example page beside the docked Jot it!
> panel. The note should contain a short conclusion, two captured excerpts and
> their source links. Use synthetic content and show the Save file button.

> **GIF placeholder:** Show selecting a short passage, right-clicking **Jot it! →
> Send selection to Jot it!**, and the text appearing as a fenced block with its
> source link in an already-open panel. Keep Page selections off to demonstrate
> the route that needs no page-access grant.

> **Screenshot placeholder:** Show Library with a search matching a note's body,
> a pinned note, and the Back up notes / Restore controls. Use synthetic notes.

## Key features

- **Keep writing as you browse.** One active note continues across browser tabs.
  The title starts from the current page and stays put once you start writing.
  You can edit or lock it, adjust its date/time, or detach the panel into a window.
- **Keep excerpts with their sources.** Right-click selected text on a supported
  web page and choose **Jot it! → Send selection to Jot it!**. It inserts a fenced
  text block and a source link. Optional **Page selections** offers an
  **Add selection** button while the panel is open. Captures are limited to
  4,000 characters, measured as UTF-16 code units.
- **Write Markdown with editing controls.** Use bold, italic, headings, lists,
  inline code, code blocks, highlights and timestamps. Undo edits, change the
  writing font or text size, and use the system's light or dark appearance.
- **Return to your notes.** Content-bearing notes save locally as you type.
  Library searches titles, note bodies and visited-page titles. Pin notes, sort
  them, filter to notes associated with the current hostname, or delete notes
  individually or in a batch. Deleting the active note clears its draft too.
- **Take a note elsewhere.** Save file exports Markdown with title, date/time
  and visited-page metadata. Save as lets you choose a directory when Chrome's
  folder picker is available. Export all writes the library's notes as files.
  Repeated exports use new filenames and keep image links pointed at their own
  attachments, preserving earlier exported files.
  Import accepts Jot it!'s own Markdown export format; it is not a general
  Markdown or attachment importer.
- **Make a portable backup.** Library's Back up notes creates a local JSON file
  containing saved notes, metadata, pins, inline images and the active draft.
  Restore adds notes and keeps conflicting versions. Use this for note transfer;
  Markdown export/import does not restore all of that information.
- **Continue in a larger editor.** Open editor continues the same note in a full
  tab. Body edits update its library entry. The workspace also opens local text
  and code files, with syntax highlighting, find/replace, Markdown preview,
  split view and local recovery.

### Additional workspace tools

The full-tab editor also includes folder search/replacement with recovery,
snippets/templates, text transformations, editing macros and named projects.
These are optional workspace tools; the core note flow needs none of their setup.
See the [workspace spec](docs/specs/editor-workspace.md),
[folder workflows](docs/specs/folder-workspace.md) and
[editor productivity guide](docs/specs/editor-productivity.md).

Implementation evidence and scoped limitations are recorded in the
[feature inventory](docs/review/feature-inventory.md#features).

## Privacy and data

The active draft and preferences live in Chrome's local extension storage.
Saved notes live in extension-local IndexedDB. Workspace recovery, snippets,
macros, projects and user-selected file/folder handles also stay in local
IndexedDB. There is no built-in cross-device sync.

Typing saves the draft after a short pause, normally 300 ms. **Save file exports
an external file; it is not required to retain the note in Library.** Workspace
recovery is also separate from saving a backing file on disk.

Note text, captured selections and local editor files are not uploaded to an
application service. There is no account service, analytics or telemetry.
Exporting a note with a web-image reference may request that image URL from its
host. Requests omit credentials and referrers; the host still receives the URL
and normal network metadata. This is the extension's only automatic network
request flow, and it runs only for an export you initiate.

Core note editing, Library search, backup/restore and local-file editing work
without a network connection. Fetching remote images requires network access.

While the panel is open, it records page titles and URLs as context for the
active note, including pages from which you did not capture text. Up to 100
unique pages are retained and can appear in exported `pages_visited` metadata.
Locking a title does not stop that context recording.

**Back up before changing profiles, moving an unpacked installation, clearing
extension data, or uninstalling.** Local storage is not an external backup.
Use Library → Back up notes, keep the JSON file somewhere safe, and use Restore
in the destination installation. Backups are plain, unencrypted files. They
exclude workspace recovery, file handles and preferences.

Storage is bounded by Chrome and available disk space. There is no fixed
application-wide note-count allowance, but storage is not unlimited. Pasted
images also consume the draft's limited local-storage quota. See
[data handling and limits](docs/review/feature-inventory.md#data-handling-and-limits)
and the [privacy policy](PRIVACY.md).

### Permissions

| Permission | Why Jot it! requests it |
|---|---|
| `sidePanel` | Show and control the docked notes panel. |
| `storage` | Keep the local draft, preferences and temporary session state. |
| `downloads` | Export Markdown, image attachments and JSON note backups. |
| `tabs` | Read the current page title/URL for note context and locate the editor tab. |
| `scripting` | Register or inject the optional page-selection helper on granted pages. |
| `contextMenus` | Add Send selection to Jot it! to the right-click menu. |
| Optional `http://*/*`, `https://*/*` | Requested when you turn on Page selections. Lets the helper offer selected text and allows otherwise restricted web-image reads during export. |

You can write notes and use the right-click selection command without turning on
Page selections. Chrome controls which pages permit extension actions; browser
internal pages and other restricted surfaces are not general capture targets.

## Install

Version 2.1.1 moves full-tab notes to browser page scrolling and fixes spacing
in Snippets and templates.
See [CHANGELOG.md](CHANGELOG.md) for the changes.

Chrome 116 or later is required by the manifest.

### Chrome Web Store

**Store link placeholder:** `[add the published Chrome Web Store listing URL here]`.
Use the manual instructions below until a verified listing link is provided here.

### Install from GitHub

1. Download the [2.1.1 ZIP](https://github.com/acattelan77/jotit/releases/download/v2.1.1/jot-it-2.1.1.zip)
   and extract it to a folder you will keep. See [all releases](https://github.com/acattelan77/jotit/releases) for earlier versions.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select the extracted folder containing `manifest.json`.
4. Pin Jot it! from Chrome's Extensions menu, then click its toolbar icon.

The repository also includes the generated runtime bundles. Developers can load
this checkout using the same steps without building first. Build after changing
editor source.

For an existing unpacked installation, back up notes first. Keep its loaded
folder path and Chrome profile, update the runtime files there, and click
**Reload** on that same extension entry. Loading a different folder can create a
different extension identity and an apparently empty library. Do not uninstall
as an update step. See [note backup and restore](docs/specs/note-backup.md).

## Usage

1. Open a page and click Jot it!'s toolbar icon. Write a note; edit its title if
   needed. Local autosave retains it. Switching browser tabs keeps this note open.
2. Select a short passage and right-click **Jot it! → Send selection to Jot it!**.
   If Chrome does not open the panel, open it from the toolbar to receive the
   queued selection. Alternatively, enable Page selections, grant access, and use
   Add selection while the panel is open.
3. Use **New note** for another topic. Use **Library** to search and reopen earlier
   notes. Starting another note normally preserves the current one in Library.
4. Choose **Save file** to export Markdown, normally to Downloads. **Save as**
   chooses a destination for that export.
5. Use **Library → Back up notes** for a portable note backup, especially before
   changing installations or profiles.

### Keyboard shortcuts

These are Chrome's suggested defaults. Chrome or your OS may reserve a key;
check or change bindings at `chrome://extensions/shortcuts`.

| Action | Windows / Linux | macOS |
|---|---|---|
| Open Jot it! | Ctrl+Shift+Y | Cmd+Shift+Y |
| New note | Ctrl+Shift+U | Cmd+Shift+U |
| Export current note | Ctrl+Shift+K | Cmd+Shift+K |
| Open Library | Ctrl+Shift+L | Cmd+Shift+L |

Inside the note editor, Ctrl/Cmd+B and Ctrl/Cmd+I format Markdown, and
Ctrl/Cmd+S exports. The keyboard icon opens shortcut help and a key test.
Other Chrome commands start unassigned; contextual actions require the relevant
panel or editor to be open. See the [shortcut guide](docs/specs/keyboard-shortcuts.md).

## How it compares

If you currently keep bookmarks and a separate scratch document, Jot it! puts
your commentary, selected passages and source links in one note beside the page.
It retains that note in Chrome before you choose to export a Markdown file.

A bookmark is still enough when all you need is a page address. Choose Jot it!
when you want to write about several sources together. It does not extract whole
articles, organize a shared team workspace, or automatically sync an external vault.

## Roadmap and known gaps

These items are **not available as completed features**. They are review priorities,
not release-date commitments. See the [project backlog](docs/plan/roadmap.md).

- Clarify first-use saving/capture and show when a selection exceeds the capture
  limit. Complete native menu, permission-dialog and physical-key checks.
- Revisit default-folder selection after export correctness. A newly selected
  Save as folder is not remembered as the next Save file destination today.
  Existing installations may still use a folder remembered by an older version.
## Development

Use a current Node.js version that supports `import.meta.dirname` (the checks in
this review ran on Node 26.10.0). From the repository root:

```sh
npm ci
npm run build
npm run lint
npm test
```

For browser checks, install an extension-capable Chromium build, then run:

```sh
npx playwright-core install chromium
npm run test:browser
```

Set `CHROMIUM_PATH` to an existing compatible executable if needed. Browser
checks use isolated profiles and synthetic notes; native pickers and some browser
APIs are substituted. See [development and verification](docs/development.md).

The build bundles the editors and folder worker locally, with no runtime download.
Commit regenerated `editor/dist/` bundles and notices with editor source changes.
`npm run package` creates the runtime ZIP under ignored `artifacts/`; follow the
[release checklist](RELEASE_CHECKLIST.md) before distribution.

| Path | Purpose |
|---|---|
| `manifest.json`, `background.js` | Extension entry points, permissions and event/message routing. |
| `sidepanel.html`, `sidepanel.js`, `panel/` | Notes UI, draft/library coordination, export and backup. |
| `content-selection.js` | Optional selected-text helper on granted web pages. |
| `note-library.js`, `lib/` | Local library storage and shared helpers. |
| `editor/`, `editor.html` | Shared Markdown editor and full-tab workspace; built runtime in `editor/dist/`. |
| `scripts/`, `test/` | Build, packaging and verification. |
| `docs/` | Architecture, feature specs, decisions, roadmap and review evidence. |

Before contributing, read [AGENTS.md](AGENTS.md), then the
[architecture](docs/architecture.md), relevant specs and recent handoffs.
Keep documentation with behavior changes, record architectural decisions in an
ADR, and include a handoff entry. Preserve the project's local-first behavior.

## License

No top-level project license is currently included in this repository. A project
license still needs to be selected and published by the owner.

Third-party components have their own notices:
[editor dependencies](editor/dist/THIRD_PARTY_NOTICES.txt),
[Roboto](fonts/Roboto-OFL.txt) and [Literata](fonts/Literata-OFL.txt).

## Open questions

The Store URL, public screenshots, project license and remaining native-platform
checks still need confirmation. Known behavior gaps are listed in Roadmap above.
