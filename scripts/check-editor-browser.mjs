import { createNewFile, clickControl, selectControl, waitForAsync } from "./editor-browser-controls.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdtemp, rm, mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { checkEditorSelection } from "./editor-selection-checks.mjs";
import { checkNoteDeletionAndExports } from "./note-library-export-checks.mjs";

const root = path.resolve(import.meta.dirname, "..");
const extensionRoot = process.env.JOTIT_EXTENSION_PATH || root;
const profile = await mkdtemp(path.join(os.tmpdir(), "jotit-browser-"));
const context = await chromium.launchPersistentContext(profile, {
  executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(),
  headless: true,
  ignoreDefaultArgs: ["--disable-extensions"],
  args: ["--no-sandbox", `--disable-extensions-except=${extensionRoot}`, `--load-extension=${extensionRoot}`],
  viewport: { width: 1280, height: 900 },
});
const errors = [], requests = [];
context.on("page", page => {
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", event => { if (event.type() === "error") errors.push(event.text()); });
});
context.on("request", request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
const expectText = async (locator, text) => {
  await locator.page().waitForFunction(({ selector, text }) => document.querySelector(selector)?.textContent.includes(text), { selector: await locator.evaluate(el => `#${el.id}`), text });
};
const replaceText = async (locator, text) => {
  await locator.press("ControlOrMeta+a");
  await locator.evaluate((element, value) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", value);
    element.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
  }, text);
};
try {
  let worker = context.serviceWorkers()[0];
  if (!worker) worker = await context.waitForEvent("serviceworker");
  const origin = `chrome-extension://${new URL(worker.url()).hostname}`;
  const page = await context.newPage();
  await page.goto(`${origin}/editor.html`);
  await page.waitForSelector(".cm-content");
  assert.equal(await page.locator("#openWritingTools, #writingDialog").count(), 0, "AI UI was removed while the full editor remains");
  const content = page.locator(".cm-content");
  assert.equal(await page.locator("#workspaceFormatting").isVisible(), true);
  assert.equal(await page.inputValue("#language"), "markdown");
  assert.equal(await page.locator("#fileStatus, #recoveryStatus").count(), 0);
  assert.match(await content.evaluate(element => getComputedStyle(element).fontFamily), /^"?Literata\b/);
  await content.fill("const answer = 42;\n");
  await checkEditorSelection(page, content, "workspace", path.join(root, "artifacts/selection-visibility"));
  await selectControl(page, "#language", "javascript");
  assert.match(await content.evaluate(element => getComputedStyle(element).fontFamily), /monospace/);
  await page.waitForFunction(() => document.querySelector(".cm-line span"));
  await clickControl(page, "#wrap");
  await selectControl(page, "#indent", "4");
  await createNewFile(page);
  await content.fill("# Notes\n\n```js\nconst fenced = 1;\n```\n\n```bash\nexport PATH\n```\n\n```haskell\nlet plain = 2\n```\n");
  await selectControl(page, "#language", "markdown");
  assert.match(await content.evaluate(element => getComputedStyle(element).fontFamily), /^"?Literata\b/);
  // Fenced js/bash are tokenised (keywords get coloured spans); unknown tags stay plain text.
  for (const keyword of ["const", "export"]) await page.waitForFunction(word => [...document.querySelectorAll(".cm-line span")]
    .some(span => span.textContent === word && getComputedStyle(span).color !== getComputedStyle(span.closest(".cm-line")).color), keyword);
  assert.equal(await page.locator(".cm-line span", { hasText: /^let$/ }).count(), 0);
  // Overwriting coloured text makes Chrome try an inline style, which the CSP check would flag.
  await selectControl(page, "#language", "text");
  await content.fill("second document");
  await page.getByRole("tab").first().click();
  assert.match(await content.innerText(), /const answer/);
  await content.press("ControlOrMeta+End");
  await page.keyboard.type("// comment");
  await content.press("ControlOrMeta+z");
  assert.doesNotMatch(await content.innerText(), /comment/);
  await clickControl(page, "#find");
  await page.waitForSelector(".cm-search");
  await page.locator(".cm-search input[name=search]").fill("ans[a-z]+");
  await page.locator(".cm-search input[name=re]").check();
  await page.locator(".cm-search input[name=replace]").fill("result");
  await page.getByRole("button", { name: "replace all", exact: true }).click();
  assert.match(await content.innerText(), /const result/);
  await content.press("Escape");
  await page.waitForFunction(() => document.documentElement.dataset.recoveryState === "saved");
  await page.reload();
  await page.waitForSelector(".cm-content");
  assert.match(await content.innerText(), /const result/);
  assert.equal(await page.getByRole("tab").count(), 2);
  assert.equal(await page.inputValue("#language"), "javascript");
  assert.equal(await page.inputValue("#indent"), "4");
  assert.equal(await page.getAttribute("#wrap", "aria-pressed"), "true");
  const duplicate = await context.newPage();
  await duplicate.goto(`${origin}/editor.html`);
  await expectText(duplicate.locator("#message"), "already open");
  assert.equal(await duplicate.locator(".cm-content").count(), 0);
  await duplicate.close();
  await page.bringToFront();

  // Use real browser FileSystemFileHandles in the origin's private filesystem.
  // Only the OS picker is substituted; getFile/createWritable/IndexedDB are real.
  await page.evaluate(async () => {
    const directory = await navigator.storage.getDirectory();
    window.testFile = await directory.getFileHandle("fidelity.txt", { create: true });
    const writer = await window.testFile.createWritable();
    await writer.write(new TextEncoder().encode("\uFEFFalpha\r\nbeta\r\n"));
    await writer.close();
    window.showOpenFilePicker = async () => [window.testFile];
  });
  await clickControl(page, "#openFile");
  await page.waitForFunction(() => document.querySelector('.document-tab:has([aria-selected=true])')?.classList.contains("is-dirty") === false);
  assert.match(await page.textContent("#encoding"), /BOM · CRLF/);
  await content.press("ControlOrMeta+End");
  await page.keyboard.type("gamma");
  await clickControl(page, "#saveFile");
  await expectText(page.locator("#message"), "Saved fidelity.txt");
  assert.deepEqual(await page.evaluate(async () => Array.from(new Uint8Array(await (await testFile.getFile()).arrayBuffer()))), Array.from(new TextEncoder().encode("\uFEFFalpha\r\nbeta\r\ngamma")));
  await content.press("ControlOrMeta+End");
  await page.keyboard.type(" mine");
  await page.evaluate(async () => {
    const writer = await testFile.createWritable(); await writer.write("externally changed"); await writer.close();
  });
  await clickControl(page, "#saveFile");
  await expectText(page.locator("#message"), "changed on disk");
  assert.equal(await page.evaluate(async () => (await testFile.getFile()).text()), "externally changed");
  assert.match(await content.innerText(), /mine/);
  await page.evaluate(async () => {
    const directory = await navigator.storage.getDirectory();
    window.copyFile = await directory.getFileHandle("copy.txt", { create: true });
    window.showSaveFilePicker = async () => window.copyFile;
  });
  await clickControl(page, "#saveAs");
  await expectText(page.locator("#message"), "Saved copy.txt");
  await page.waitForFunction(() => document.documentElement.dataset.recoveryState === "saved");
  await page.reload();
  await page.waitForSelector(".cm-content");
  await content.press("ControlOrMeta+End");
  await page.keyboard.type(" restored");
  await clickControl(page, "#saveFile");
  await expectText(page.locator("#message"), "Saved copy.txt");
  // Restored handles write through the real filesystem API. Denial/failure is
  // injected at the browser API boundary to exercise the actual UI error path.
  await page.evaluate(() => {
    window.originalQuery = FileSystemFileHandle.prototype.queryPermission;
    window.originalRequest = FileSystemFileHandle.prototype.requestPermission;
    FileSystemFileHandle.prototype.queryPermission = async () => "prompt";
    FileSystemFileHandle.prototype.requestPermission = async () => "denied";
  });
  await content.press("ControlOrMeta+End");
  await page.keyboard.type(" unsaved");
  await clickControl(page, "#saveFile");
  await expectText(page.locator("#message"), "denied");
  assert.equal(await page.locator('.document-tab:has([aria-selected=true])').evaluate(el => el.classList.contains("is-dirty")), true);
  assert.deepEqual(await page.evaluate(async () => {
    const handle = await (await navigator.storage.getDirectory()).getFileHandle("copy.txt");
    return Array.from(new Uint8Array(await (await handle.getFile()).arrayBuffer()));
  }), Array.from(new TextEncoder().encode("\uFEFFalpha\r\nbeta\r\ngamma mine restored")));
  await page.evaluate(() => {
    FileSystemFileHandle.prototype.queryPermission = window.originalQuery;
    FileSystemFileHandle.prototype.requestPermission = window.originalRequest;
    window.originalWrite = FileSystemFileHandle.prototype.createWritable;
    FileSystemFileHandle.prototype.createWritable = async () => { throw new DOMException("Disk full", "QuotaExceededError"); };
  });
  await clickControl(page, "#saveFile");
  await expectText(page.locator("#message"), "Disk full");
  assert.equal(await page.locator('.document-tab:has([aria-selected=true])').evaluate(el => el.classList.contains("is-dirty")), true);
  await page.evaluate(() => { FileSystemFileHandle.prototype.createWritable = window.originalWrite; });
  await clickControl(page, "#saveFile");
  await expectText(page.locator("#message"), "Saved copy.txt");
  await content.press("ControlOrMeta+a");
  await clickControl(page, "#createNote");
  await expectText(page.locator("#message"), "note library");
  assert.match(await page.evaluate(async () => (await NoteLibrary.listEntries())[0].notes), /gamma mine/);

  const panel = await context.newPage();
  await panel.goto(`${origin}/sidepanel.html`);
  const note = panel.getByRole("textbox", { name: "Notes" });
  await panel.setViewportSize({ width: 320, height: 720 });
  await note.fill("A note copied to the editor");
  await checkEditorSelection(panel, note, "sidebar", path.join(root, "artifacts/selection-visibility"));
  assert.match(await note.evaluate(element => getComputedStyle(element).fontFamily), /^"?Literata\b/);
  assert.equal(await panel.locator("#noteFormatting button[data-format]").count(), 9);
  assert.equal(await panel.locator("#noteFormatting [role=menuitem]").count(), 4);
  const formattingBar = await panel.locator("#noteFormatting").boundingBox();
  const metadata = await panel.locator("#metaSection").boundingBox();
  const editor = await panel.locator("#notes").boundingBox();
  assert.ok(metadata.y + metadata.height <= formattingBar.y, "Formatting follows the note title and date");
  assert.equal(formattingBar.y + formattingBar.height, editor.y, "Formatting sits directly above the writing area");
  assert.equal(await panel.evaluate(() => document.documentElement.scrollWidth), 320);
  const titleSize = await panel.locator("#meetingName").evaluate(element => getComputedStyle(element).fontSize);
  assert.equal(await panel.getByRole("button", { name: "Zoom in text", exact: true }).isVisible(), false, "Zoom sits behind Text size");
  await panel.getByRole("button", { name: "Text size and font", exact: true }).click();
  assert.equal(await panel.locator("#textSizeBtn").getAttribute("aria-expanded"), "true");
  assert.equal(await panel.getByRole("button", { name: "Zoom out text", exact: true }).evaluate(e => e === document.activeElement), true, "Text size moves focus into the menu");
  await panel.getByRole("button", { name: "Zoom in text", exact: true }).click();
  assert.ok(await note.evaluate(element => parseFloat(getComputedStyle(element).fontSize) > 14));
  assert.equal(await panel.locator("#meetingName").evaluate(element => getComputedStyle(element).fontSize), titleSize);
  await page.waitForFunction(() => document.documentElement.dataset.editorZoom === "110");
  await page.getByRole("button", { name: "Zoom out text", exact: true }).click();
  await panel.waitForFunction(() => document.documentElement.dataset.editorZoom === "100");
  await panel.getByRole("button", { name: "Zoom out text", exact: true }).click();
  assert.ok(await note.evaluate(element => parseFloat(getComputedStyle(element).fontSize) < 14));
  await panel.keyboard.press("Escape");
  assert.equal(await panel.locator("#textSizeMenu").isVisible(), false, "Escape closes Text size");
  assert.equal(await panel.locator("#textSizeBtn").evaluate(e => e === document.activeElement), true, "Escape returns focus to Text size");
  await note.press("ControlOrMeta+a");
  await panel.getByRole("button", { name: "Bold", exact: true }).click();
  assert.match(await note.innerText(), /\*\*A note copied to the editor\*\*/);
  await waitForAsync(panel, async () => (await chrome.storage.local.get("noteDraft")).noteDraft?.notes.startsWith("**A note copied"));
  await panel.reload();
  await panel.waitForFunction(() => document.querySelector("#notes .cm-content")?.textContent.includes("**A note copied"));
  await panel.waitForFunction(() => document.documentElement.dataset.editorZoom === "90");
  await panel.getByRole("button", { name: "Text size and font", exact: true }).click();
  await panel.getByRole("button", { name: "Reset text zoom to 100% (currently 90%)" }).click();
  assert.equal(await note.evaluate(element => getComputedStyle(element).fontSize), "14px");
  // Writing font (ADR-0034): serif by default, shared with the workspace, code files stay monospace.
  assert.match(await note.evaluate(element => getComputedStyle(element).fontFamily), /^"?Literata\b/);
  await panel.getByLabel("Font", { exact: true }).selectOption("mono");
  await panel.waitForFunction(() => document.documentElement.dataset.editorFont === "mono");
  assert.match(await note.evaluate(element => getComputedStyle(element).fontFamily), /monospace/);
  assert.doesNotMatch(await panel.locator("#meetingName").evaluate(element => getComputedStyle(element).fontFamily), /Literata/);
  await page.waitForFunction(() => document.documentElement.dataset.editorFont === "mono" && document.getElementById("editorFont").value === "mono");
  await page.locator("#editorFont").selectOption("sans");
  await panel.waitForFunction(() => document.documentElement.dataset.editorFont === "sans");
  assert.match(await note.evaluate(element => getComputedStyle(element).fontFamily), /Roboto|sans-serif/);
  await panel.getByLabel("Font", { exact: true }).selectOption("serif");
  await page.waitForFunction(() => document.documentElement.dataset.editorFont === "serif");
  await panel.mouse.click(5, 300);
  assert.equal(await panel.locator("#textSizeMenu").isVisible(), false, "A click outside closes Text size");
  await panel.evaluate(() => {
    chrome.downloads.download = (options, callback) => {
      fetch(options.url).then(response => response.text()).then(text => {
        window.noteExport = { filename: options.filename, saveAs: options.saveAs, text };
        callback(1);
      });
    };
  });
  assert.equal(await panel.locator("#moreMenu, #versionNumber, #saveFolderBtn").count(), 0);
  assert.equal(await panel.locator("#writingReviewDialog, #writingReviewDownload").count(), 0);
  assert.equal(await panel.evaluate(() => chrome.runtime.getManifest().permissions.includes("offscreen")), false);
  assert.equal(await panel.locator(".standalone-brand").isVisible(), false, "Chrome supplies the docked brand header");
  const commandLabels = ["New note", "Library", "Open editor", "Detach panel", "Keyboard shortcuts"];
  for (const width of [280, 320, 380, 520]) {
    await panel.setViewportSize({ width, height: 720 });
    const buttons = panel.locator(".panel__header button:visible");
    assert.deepEqual(await buttons.evaluateAll(items => items.map(button => button.getAttribute("aria-label"))), commandLabels);
    const bounds = await buttons.evaluateAll(items => items.map(button => button.getBoundingClientRect().toJSON()));
    assert.ok(bounds.every(box => box.y >= bounds[0].y - 4 && box.y <= bounds[0].y + 4 && box.x >= 0 && box.x + box.width <= width));
    const fileButtons = panel.locator("#panelFileActions button:visible");
    assert.deepEqual(await fileButtons.evaluateAll(items => items.map(button => button.getAttribute("aria-label"))), ["Text size and font", "Save as", "Save file"]);
    assert.match(await panel.locator("#saveBtn").innerText(), /Save file/);
    if (width >= 340) assert.match(await panel.locator("#saveAsBtn").innerText(), /Save as/);
    assert.equal(await panel.locator("#wordCount").isVisible(), true, "Word count shares the footer row");
    assert.equal(await panel.locator("#characterCount").isVisible(), width >= 420);
    const footerRow = await panel.locator("#panelFileActions > :visible").evaluateAll(items => items.map(item => item.getBoundingClientRect().toJSON()));
    assert.ok(footerRow.every(box => box.y < footerRow[0].y + footerRow[0].height && box.x + box.width <= width), "Counts and file actions fit one row");
    assert.equal(await panel.locator(".file-format, .editor-stats").count(), 0);
    assert.equal(await panel.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.getElementById("noteFormatting").scrollWidth <= document.getElementById("noteFormatting").clientWidth), true);
    const toolRows = await panel.locator("#noteFormatting button:visible").evaluateAll(items => new Set(items.map(item => Math.round(item.getBoundingClientRect().top))).size);
    assert.equal(toolRows, 1, `Formatting stays on one row at ${width}px`);
    const fileBounds = await panel.locator("#panelFileActions").boundingBox();
    const bodyBounds = await panel.locator("#notes").boundingBox();
    assert.ok(fileBounds.y >= bodyBounds.y + bodyBounds.height);
    assert.ok(bodyBounds.height >= 200);
  }
  await panel.setViewportSize({ width: 280, height: 720 });
  for (const label of ["Inline code", "Code block", "Highlight", "Insert timestamp"]) {
    assert.equal(await panel.locator("#noteFormatting").getByRole("button", { name: label, exact: true }).isVisible(), false, `${label} moves to More at 280px`);
  }
  const moreFormatting = panel.locator("#noteFormatting").getByRole("button", { name: "More formatting" });
  await moreFormatting.focus();
  await panel.keyboard.press("Enter");
  assert.equal(await moreFormatting.getAttribute("aria-expanded"), "true");
  assert.equal(await panel.getByRole("menuitem", { name: /Inline code/ }).evaluate(e => e === document.activeElement), true, "Keyboard opening focuses the first item");
  await panel.keyboard.press("ArrowUp");
  assert.equal(await panel.getByRole("menuitem", { name: /Insert timestamp/ }).evaluate(e => e === document.activeElement), true, "Arrow keys wrap in More");
  await panel.keyboard.press("Escape");
  assert.equal(await moreFormatting.getAttribute("aria-expanded"), "false");
  assert.equal(await moreFormatting.evaluate(e => e === document.activeElement), true);
  const beforeCode = await note.innerText();
  await note.click();
  await moreFormatting.click();
  await panel.getByRole("menuitem", { name: /Inline code/ }).click();
  assert.notEqual(await note.innerText(), beforeCode, "A More item formats the note");
  assert.equal(await panel.locator("#noteFormatting .formatting-menu").isVisible(), false);
  await note.press("ControlOrMeta+z");
  await panel.setViewportSize({ width: 380, height: 720 });
  assert.equal(await moreFormatting.isVisible(), false, "All tools fit at 380px");
  await panel.locator("#titleLockButton").check();
  await waitForAsync(panel, async () => (await chrome.storage.local.get("titleLockEnabled")).titleLockEnabled === true);
  await panel.locator("#titleLockButton").uncheck();
  await panel.locator("#openDatePicker").click();
  assert.equal(await panel.locator("#openDatePicker").getAttribute("aria-expanded"), "true");
  assert.equal(await panel.locator("#setNow").isVisible(), true);
  await panel.locator("#dateNext").click();
  await panel.locator("#setNow").click();
  assert.equal(await panel.locator("#dateGrid .is-selected").getAttribute("data-date"), (await panel.inputValue("#meetingDate")).split("T")[0]);
  await panel.locator("#timeMinuteInc").click();
  await waitForAsync(panel, async () => (await chrome.storage.local.get("noteDraft")).noteDraft.meetingDate === document.getElementById("meetingDate").value);
  await panel.locator("#dateDone").click();
  assert.equal(await panel.locator("#openDatePicker").getAttribute("aria-expanded"), "false");
  assert.equal(await panel.locator("#openDatePicker").evaluate(e => e === document.activeElement), true);
  assert.equal(await panel.locator("#setNow").isVisible(), false);
  await panel.getByRole("button", { name: "Open editor", exact: true }).hover();
  await panel.waitForFunction(() => getComputedStyle(document.getElementById("openEditorBtn"), "::after").opacity === "1");
  await mkdir(path.join(root, "artifacts"), { recursive: true });
  await panel.screenshot({ animations: "disabled", path: path.join(root, "artifacts/sidebar-commands.png") });
  await panel.click("#saveBtn");
  await panel.waitForFunction(() => window.noteExport);
  const exported = await panel.evaluate(() => window.noteExport);
  assert.match(exported.filename, /\.md$/);
  assert.equal(exported.saveAs, false);
  assert.match(exported.text, /\*\*A note copied to the editor\*\*/);
  await panel.evaluate(() => {
    window.showDirectoryPicker = () => {
      window.saveAsClicked = true;
      window.saveAsActivation = navigator.userActivation.isActive;
      return Promise.reject(new DOMException("Canceled", "AbortError"));
    };
  });
  await panel.getByRole("button", { name: "Save as", exact: true }).click();
  assert.equal(await panel.evaluate(() => window.saveAsClicked && window.saveAsActivation), true);
  const restingLibrary = await panel.locator("#libraryToggleBtn").evaluate(e => getComputedStyle(e).backgroundColor);
  await panel.getByRole("button", { name: "Library", exact: true }).click();
  assert.equal(await panel.locator("#libraryView").isVisible(), true);
  assert.equal(await panel.locator("#panelFileActions").isVisible(), false);
  await panel.waitForFunction(() => document.getElementById("libraryToggleBtn").getAttribute("aria-pressed") === "true" && getComputedStyle(document.getElementById("libraryToggleBtn")).backgroundColor !== "rgba(0, 0, 0, 0)");
  const [pressedLibrary, newNoteFill] = await panel.evaluate(() => ["libraryToggleBtn", "clearBtn"].map(id => getComputedStyle(document.getElementById(id)).backgroundColor));
  assert.notEqual(pressedLibrary, restingLibrary, "Library shows a pressed state");
  assert.notEqual(pressedLibrary, newNoteFill, "Pressed Library does not look like New note");
  assert.equal(await panel.locator(".library-view__filters").getByRole("button", { name: /Select/ }).count(), 0, "Select is not a filter chip");
  assert.equal(await panel.locator("#libraryMultiSelectBtn").isVisible(), await panel.locator(".library-row").count() > 0, "Select shows only when there are notes");
  await panel.getByRole("button", { name: "Library", exact: true }).click();
  assert.equal(await panel.locator("#notesSection").isVisible(), true);
  assert.equal(await panel.locator("#panelFileActions").isVisible(), true);
  await panel.evaluate(() => {
    window.panelCloseCalls = [];
    chrome.sidePanel.close = async options => {
      const { createEditorStore } = await import("./editor/storage.mjs");
      const session = await createEditorStore().load();
      const { noteDraft } = await chrome.storage.local.get("noteDraft");
      if (!session.documents.some(doc => doc.noteId === noteDraft.libraryEntryId && doc.text === noteDraft.notes)) {
        throw new Error("Sidebar closed before its note was imported");
      }
      window.panelCloseCalls.push(options);
    };
  });
  await panel.getByRole("button", { name: "Open editor", exact: true }).click();
  await panel.waitForFunction(() => window.panelCloseCalls.length === 1);
  await page.waitForFunction(() => Array.from(document.querySelectorAll(".cm-line")).some(line => line.textContent.includes("A note copied")));
  assert.equal(context.pages().filter(item => item.url() === `${origin}/editor.html`).length, 1);
  assert.equal(await page.locator("#workspaceFormatting").isVisible(), true);
  assert.equal(await page.inputValue("#language"), "markdown");
  const linkedNoteId = await panel.evaluate(async () => (await chrome.storage.local.get("noteDraft")).noteDraft.libraryEntryId);
  const linkedText = "# Same note\n\n**Markdown**, café 日本語\n  preserved spaces  \n";
  await replaceText(content, linkedText);
  await waitForAsync(page, async ({ id, text }) => (await NoteLibrary.getEntry(id))?.notes === text, { id: linkedNoteId, text: linkedText });
  await panel.waitForFunction(text => document.querySelector("#notes .cm-content").textContent.includes("Same note"), linkedText);
  await panel.reload();
  await panel.waitForSelector("#notes .cm-content");
  assert.equal(await note.evaluate(element => [...element.querySelectorAll(".cm-line")].map(line => line.textContent).join("\n")), linkedText);
  await replaceText(note, "**A note copied to the editor**\n\nContinued in the sidebar.");
  await page.waitForFunction(() => document.querySelector("#editor .cm-content").textContent.includes("Continued in the sidebar"));
  assert.equal(await page.evaluate(async () => (await NoteLibrary.listEntries()).filter(entry => entry.notes.includes("Continued in the sidebar")).length), 1);
  await note.evaluate(async element => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const blob = await new Promise(resolve => canvas.toBlob(resolve));
    const clipboardData = new DataTransfer();
    clipboardData.items.add(new File([blob], "clipboard.png", { type: blob.type }));
    element.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
  });
  await panel.waitForSelector("#notes .note-image img");
  await waitForAsync(panel, async () => (await chrome.storage.local.get("noteDraft")).noteDraft?.notes.includes("![clipboard.png](data:image/png;base64,"));
  await note.press("ControlOrMeta+z");
  await panel.waitForSelector("#notes .note-image img", { state: "detached" });
  await page.setViewportSize({ width: 375, height: 800 });
  assert.equal(await page.evaluate(() => document.querySelector(".actions").scrollWidth <= document.querySelector(".actions").clientWidth), true);
  await page.setViewportSize({ width: 1280, height: 900 });
  await content.press("ControlOrMeta+End");
  await page.getByRole("button", { name: "Insert timestamp", exact: true }).click();
  assert.match(await content.innerText(), /\d{2}:\d{2} —/);
  await content.press("ControlOrMeta+z");
  assert.doesNotMatch(await content.innerText(), /\d{2}:\d{2} —/);
  await page.waitForFunction(() => document.documentElement.dataset.recoveryState === "saved");
  await page.reload();
  await page.waitForSelector(".cm-content");
  assert.match(await content.innerText(), /A note copied/);
  await page.locator('.document-tab:has([aria-selected=true]) .close').click();
  await page.waitForSelector("#closeDialog[open]");
  await page.getByRole("button", { name: "Keep open" }).click();
  assert.match(await content.innerText(), /A note copied/);
  await page.locator('.document-tab:has([aria-selected=true]) .close').click();
  await page.getByRole("button", { name: "Discard and close" }).click();
  await page.waitForFunction(() => !document.querySelector("#closeDialog").open && !document.querySelector("#saveFile").disabled);
  await page.getByRole("tab").first().click();
  await page.emulateMedia({ colorScheme: "dark" });
  await mkdir(path.join(root, "artifacts"), { recursive: true });
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/editor-dark.png"), fullPage: true });
  await page.emulateMedia({ colorScheme: "light" });
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/editor-light.png"), fullPage: true });
  await page.setViewportSize({ width: 480, height: 800 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await panel.setViewportSize({ width: 380, height: 850 });
  assert.equal(await panel.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

  // Large-file layout stays virtualized; the recovery copy contains all lines.
  await page.evaluate(async () => {
    const directory = await navigator.storage.getDirectory();
    const largeFile = await directory.getFileHandle("large.txt", { create: true });
    const writer = await largeFile.createWritable();
    await writer.write("large file line\n".repeat(50_000)); await writer.close();
    window.showOpenFilePicker = async () => [largeFile];
  });
  await clickControl(page, "#openFile");
  await page.waitForFunction(() => document.querySelector("[role=tab][aria-selected=true]")?.textContent === "large.txt");
  assert.ok(await page.locator(".cm-line").count() < 500, "Large file renders a bounded viewport");
  await content.press("ControlOrMeta+End");
  await page.keyboard.type("end of file");
  await page.waitForFunction(() => document.documentElement.dataset.recoveryState === "saved");
  const recoveredLargeFile = await page.evaluate(async () => {
    const { createEditorStore } = await import("./editor/storage.mjs");
    const session = await createEditorStore().load();
    return session.documents.find(doc => doc.name === "large.txt").text;
  });
  assert.equal(recoveredLargeFile, "large file line\n".repeat(50_000) + "end of file");
  await page.reload();
  await page.waitForSelector(".cm-content");
  await page.waitForFunction(() => document.querySelector(".cm-scroller").scrollTop > 100_000);
  await expectText(page.locator("#position"), "Ln 50001");
  // Selection replacement applies at both cursors, including non-Latin text.
  await createNewFile(page);
  await content.fill("one\ntwo");
  await content.press("ControlOrMeta+Home");
  await content.press("ControlOrMeta+Alt+ArrowDown");
  await page.keyboard.insertText("日本語 ");
  assert.equal(await content.innerText(), "日本語 one\n日本語 two");
  await page.waitForFunction(() => document.documentElement.dataset.recoveryState === "saved");
  await page.evaluate(() => {
    window.originalTransaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (...args) {
      if (this.name === "jotit-editor" && args[1] === "readwrite") throw new DOMException("Quota exceeded", "QuotaExceededError");
      return window.originalTransaction.apply(this, args);
    };
  });
  await content.press("Escape");
  await content.press("ControlOrMeta+End");
  await page.keyboard.type(" kept");
  await expectText(page.locator("#message"), "Couldn't save recovery data");
  assert.match(await content.innerText(), /kept/);
  await page.evaluate(() => { IDBDatabase.prototype.transaction = window.originalTransaction; });
  await page.keyboard.type(" safely");
  await page.waitForFunction(() => document.documentElement.dataset.recoveryState === "saved");
  // A launch failure must preserve the sidebar. A cold launch and repeated
  // handoff must recover/reuse the same linked document, including after reload.
  await page.close();
  await panel.evaluate(() => {
    window.panelCloseCalls = [];
    chrome.sidePanel.close = async options => { window.panelCloseCalls.push(options); };
    window.nativeTransaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (...args) {
      if (this.name === "jotit-editor" && args[0] === "inbox" && args[1] === "readwrite") {
        throw new DOMException("Inbox full", "QuotaExceededError");
      }
      return window.nativeTransaction.apply(this, args);
    };
  });
  const beforeLaunch = await note.evaluate(element => [...element.querySelectorAll(".cm-line")].map(line => line.textContent).join("\n"));
  await panel.getByRole("button", { name: "Open editor", exact: true }).click();
  await panel.waitForFunction(() => document.getElementById("statusMessage").textContent.includes("Couldn't switch"));
  assert.equal(await panel.evaluate(() => window.panelCloseCalls.length), 0);
  assert.equal(await panel.locator("main.panel").evaluate(element => element.inert), false);
  assert.equal(context.pages().filter(item => item.url() === `${origin}/editor.html`).length, 0);
  await panel.evaluate(() => { IDBDatabase.prototype.transaction = window.nativeTransaction; });
  await panel.getByRole("button", { name: "Open editor", exact: true }).click();
  await panel.waitForFunction(() => window.panelCloseCalls.length === 1);
  const reopened = context.pages().find(item => item.url() === `${origin}/editor.html`);
  await reopened.waitForSelector("#editor .cm-content");
  assert.equal(await reopened.inputValue("#language"), "markdown");
  assert.equal(await reopened.locator("#editor .cm-content").evaluate(element => [...element.querySelectorAll(".cm-line")].map(line => line.textContent).join("\n")), beforeLaunch);
  await panel.getByRole("button", { name: "Open editor", exact: true }).click();
  await panel.waitForFunction(() => window.panelCloseCalls.length === 2);
  assert.equal(context.pages().filter(item => item.url() === `${origin}/editor.html`).length, 1);
  assert.equal(await reopened.evaluate(async id => {
    const { createEditorStore } = await import("./editor/storage.mjs");
    return (await createEditorStore().load()).documents.filter(doc => doc.noteId === id).length;
  }, linkedNoteId), 1);
  await reopened.reload();
  await reopened.waitForSelector("#editor .cm-content");
  await replaceText(reopened.locator("#editor .cm-content"), "## Continued after editor reload\n");
  await waitForAsync(reopened, async id => (await NoteLibrary.getEntry(id)).notes === "## Continued after editor reload\n", linkedNoteId);
  await panel.waitForFunction(() => document.querySelector("#notes .cm-content").textContent.includes("Continued after editor reload"));
  assert.doesNotMatch(await panel.locator("#statusMessage").textContent(), /Saved locally/);
  await reopened.evaluate(() => {
    window.returnPanelCalls = [];
    chrome.sidePanel.open = async options => { window.returnPanelCalls.push({ options, activation: navigator.userActivation.isActive }); };
    window.originalTransaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (...args) {
      if (this.name === "jotit-editor" && args[1] === "readwrite") throw new DOMException("Storage full", "QuotaExceededError");
      return window.originalTransaction.apply(this, args);
    };
  });
  await reopened.getByRole("button", { name: "Notes", exact: true }).click();
  await reopened.waitForFunction(() => document.getElementById("message").textContent.includes("Couldn't return to Notes"));
  assert.equal(reopened.isClosed(), false);
  assert.equal(await reopened.locator("#workspace").evaluate(element => element.inert), false);
  await reopened.evaluate(() => {
    IDBDatabase.prototype.transaction = window.originalTransaction;
    chrome.sidePanel.open = async () => { throw new Error("Native open denied"); };
  });
  await reopened.getByRole("button", { name: "Notes", exact: true }).click();
  await reopened.waitForFunction(() => document.getElementById("message").textContent.includes("Native open denied"));
  assert.equal(reopened.isClosed(), false);
  // Represent a docked receiver in the ordinary-page harness. Actual tab
  // removal and the cross-context restore acknowledgement remain real.
  await panel.addInitScript(() => { chrome.tabs.getCurrent = async () => undefined; });
  await panel.reload();
  await panel.waitForSelector("#notes .cm-content");
  await panel.evaluate(() => { chrome.sidePanel.close = async () => {}; });
  await reopened.evaluate(async () => {
    chrome.sidePanel.open = async options => {
      window.returnWindow = options.windowId;
      window.returnHadActivation = navigator.userActivation.isActive;
    };
    await NoteLibrary.putEntry({ id: "return-note", title: "Return note", notes: "## Return to Notes\n",
      meetingDate: "2026-12-10T12:00", createdAt: 1, updatedAt: 1, pageHistory: [] });
  });
  await clickControl(reopened, "#openLibrary");
  await reopened.waitForFunction(() => document.getElementById("navigationResults").textContent.includes("Return note"));
  await reopened.locator("#navigationQuery").fill("Return note");
  await reopened.keyboard.press("Enter");
  await reopened.waitForFunction(() => document.querySelector('[role=tab][aria-selected=true]')?.textContent === "Return note.md" && !document.getElementById("openLibrary").disabled);
  await reopened.locator("#editor .cm-content").press("ControlOrMeta+End");
  await reopened.keyboard.insertText("Latest edit before switching.");
  await reopened.evaluate(() => {
    const remove = chrome.tabs.remove;
    chrome.tabs.remove = async id => {
      const { noteDraft } = await chrome.storage.local.get("noteDraft");
      if (!window.returnHadActivation || noteDraft.libraryEntryId !== "return-note" || !noteDraft.notes.endsWith("Latest edit before switching.")) {
        throw new Error("Editor closed before the sidebar restored the latest note");
      }
      return remove(id);
    };
  });
  const editorClosed = reopened.waitForEvent("close");
  await reopened.getByRole("button", { name: "Notes", exact: true }).click();
  await editorClosed;
  await panel.waitForFunction(() => document.querySelector("#notes .cm-content").textContent.includes("Latest edit before switching."));
  assert.equal(context.pages().filter(item => item.url() === `${origin}/editor.html`).length, 0);
  assert.doesNotMatch(await panel.locator("#statusMessage").textContent(), /Saved locally/);
  assert.equal(await panel.locator("#libraryView").isVisible(), false);
  await panel.screenshot({ animations: "disabled", path: path.join(root, "artifacts/sidebar-return.png") });
  await checkNoteDeletionAndExports(context, origin);
  assert.deepEqual(errors, [], "No page errors or CSP violations");
  assert.deepEqual(requests, [], "Editor and notes make no HTTP requests");
  console.log("Chromium extension checks passed: editing, syntax, undo, search/replace, recovery, file fidelity, linked notes, Markdown defaults, import-before-close, launch failure, cold launch/reuse/reload, Notes return with real tab removal and preserved edits, silent autosave, layout and offline/CSP.");
} catch (error) {
  console.error("Browser errors:", errors);
  throw error;
} finally {
  await context.close();
  await rm(profile, { recursive: true, force: true });
}
