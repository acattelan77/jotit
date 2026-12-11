const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// Run the actual panel handler without bootstrapping its editor/DOM. The
// integration suite separately exercises queued delivery after draft restore.
const panel = fs.readFileSync(require.resolve("../sidepanel.js"), "utf8");
const handler = panel.slice(panel.indexOf("const handleContextMenuSelection ="),
  panel.indexOf("chrome.runtime.onMessage.addListener", panel.indexOf("const handleContextMenuSelection =")));

function receiver(overrides = {}) {
  const inserted = [];
  const context = {
    state: { initialized: true, page: { currentUrl: "" }, editor: {
      lastInsertedSelection: { text: "", url: "" }, lastInsertedAt: 0,
    } },
    isStandalone: false, dockedWindowId: 10, sourceTabId: null,
    CONTEXT_MENU_DEDUPE_MS: 5000, QUEUED_CONTEXT_MENU_SELECTION_TTL_MS: 900000,
    insertPageSelectionIntoNote: payload => inserted.push(payload), debugLog() {},
    ...overrides,
  };
  vm.createContext(context);
  vm.runInContext(handler, context);
  return { inserted, context, deliver(payload) {
    context.payload = payload;
    return vm.runInContext("handleContextMenuSelection(payload)", context);
  } };
}

test("a panel still restoring its draft does not acknowledge a context-menu click", () => {
  const panel = receiver();
  panel.context.state.initialized = false;
  assert.equal(panel.deliver({ text: "Keep queued", windowId: 10 }), false);
  assert.deepEqual(panel.inserted, []);
});

test("retired queued AI requests are never inserted as note captures", () => {
  const panel = receiver();
  assert.equal(panel.deliver({ text: "Do not insert", action: "proofread", windowId: 10 }), false);
  assert.deepEqual(panel.inserted, []);
});

test("docked delivery goes to the originating window; detached delivery to its source tab", () => {
  const panel = receiver();
  assert.equal(panel.deliver({ text: "Other window", windowId: 11 }), false);
  assert.equal(panel.deliver({ text: "This window", windowId: 10 }), true);
  assert.equal(panel.deliver({ text: "Legacy queue item" }), true);
  assert.equal(panel.deliver({ text: "Detached owner", windowId: 10, detachedForTab: true }), undefined);
  assert.equal(panel.inserted.length, 2);
  const detached = receiver({ isStandalone: true, sourceTabId: 7 });
  assert.equal(detached.deliver({ text: "Other tab", tabId: 8 }), undefined);
  assert.equal(detached.deliver({ text: "Source tab", tabId: 7 }), true);
  assert.equal(detached.inserted.length, 1);
});
