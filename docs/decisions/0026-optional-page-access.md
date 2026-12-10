# 0026. Ask for page access only when the user turns on Page selections

Status: Accepted
Date: 2026-12-10

## Context

Through 1.17.3 the manifest requested `http://*/*` and `https://*/*` as
required host permissions and declared `content-selection.js` as a static
content script on every page. Chrome therefore showed "Read and change all your
data on all websites" at install, and Chrome Web Store sends broad host access
to in-depth review.

The host access served two convenience features:

- passive page-selection capture (the pending **Add selection** bar);
- downloading web images pasted into a note so export can save them as
  attachments.

Everything else works without it: the side panel, notes, library, export of
text and pasted local images, the full editor, the optional model download
(Hugging Face serves model files with CORS headers for web pages) and the
context-menu "Send selection to Jot it!" item, which receives the selection
text from Chrome.

The owner chose on 2026-12-10 to make that access opt-in before the first
Chrome Web Store submission.

## Decision

- `http://*/*` and `https://*/*` move to `optional_host_permissions`. There is
  no static `content_scripts` entry.
- The panel shows a **Page selections** checkbox next to **Lock title**.
  Checking it calls `chrome.permissions.request` inside the click; unchecking
  calls `chrome.permissions.remove`. The checkbox reflects
  `chrome.permissions.contains` and updates on `permissions.onAdded/onRemoved`.
- The service worker registers `content-selection.js` with
  `chrome.scripting.registerContentScripts` (id `jot-it-selection`) for exactly
  the http(s) origins currently granted, and unregisters it when none remain.
  It resynchronizes on install/update, startup and every permission change, and
  injects the helper into tabs that already show Jot it! right after a grant.
  `ensureSelectionScript` skips tabs whose origin is not granted.
- Export keeps a web image as its original Markdown link when the image cannot
  be fetched (network/CORS refusal or an error status) instead of failing the
  export. The success message says some web images stayed as links.
  A reachable file that is not a supported image, or is too large, still fails
  as before.

## Consequences

- The install prompt no longer mentions website data, and the store
  justification covers only an optional, user-requested permission.
- Passive selection capture is off for new installs until the user turns it
  on. Users who never discover the checkbox still have the context-menu path.
- Without page access, images from hosts that do not send CORS headers export
  as links rather than attachments. Granting page access restores attachments.
- Users can also restrict access to specific sites in Chrome's extension
  menu; the registered script then follows exactly those origins, and the
  checkbox shows off because access is not granted for all sites.
- Chrome keeps previously granted host access when it moves from required to
  optional, so an existing install that had it keeps capture working after the
  update; the startup resync registers the helper.
- The grant flow (`permissions.request` dialog) cannot be accepted in the
  headless browser checks, so it needs a native check on each release.
