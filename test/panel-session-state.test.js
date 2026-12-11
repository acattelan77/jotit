const assert = require("node:assert/strict");
const { describe, it } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const { STORAGE_KEY, createPanelSessionState } = require("../lib/panel-session-state.js");

const createSessionArea = (initial = {}) => {
  const data = { ...initial };
  return {
    data,
    async get(key, callback) {
      const result = key in data ? { [key]: structuredClone(data[key]) } : {};
      callback?.(result);
      return result;
    },
    async set(items, callback) {
      Object.assign(data, structuredClone(items));
      callback?.();
    },
    async remove(key, callback) {
      delete data[key];
      callback?.();
    },
  };
};

describe("panel session state", () => {
  it("persists open panels and detached windows to session storage", async () => {
    const area = createSessionArea();
    const state = createPanelSessionState(area);
    await state.addPanelTab(7);
    await state.setDetachedWindow(30, 9);
    assert.deepEqual(area.data[STORAGE_KEY], {
      openPanelTabs: [7],
      detachedWindows: [[30, 9]],
    });
  });

  it("restores state in a new instance, as after a service-worker restart", async () => {
    const area = createSessionArea();
    const first = createPanelSessionState(area);
    await first.addPanelTab(7);
    await first.setDetachedWindow(30, 9);

    const restarted = createPanelSessionState(area);
    assert.equal(await restarted.isPanelVisibleForTab(7), true);
    assert.equal(await restarted.isPanelVisibleForTab(9), true);
    assert.equal(await restarted.hasDetachedWindowForTab(9), true);
    assert.equal(await restarted.takeDetachedWindow(30), 9);
    assert.equal(await restarted.takeDetachedWindow(30), null);
    assert.deepEqual(area.data[STORAGE_KEY].detachedWindows, []);
  });

  it("applies a change made right after restart on top of the stored state", async () => {
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    const area = createSessionArea({
      [STORAGE_KEY]: { openPanelTabs: [1, 2], detachedWindows: [] },
    });
    const slowArea = { ...area, get: async (key) => { await gate; return area.get(key); }, set: area.set };
    const state = createPanelSessionState(slowArea);
    const removal = state.removePanelTab(1);
    release();
    await removal;
    assert.deepEqual(await state.trackedTabIds(), [2]);
    assert.deepEqual(area.data[STORAGE_KEY].openPanelTabs, [2]);
  });

  it("ends a detached mapping only when its own panel closes", async () => {
    const state = createPanelSessionState(createSessionArea());
    await state.setDetachedWindow(30, 9);
    await state.closePanel(9, 31);
    assert.equal(await state.hasDetachedWindowForTab(9), true);
    await state.closePanel(9, 30);
    assert.equal(await state.hasDetachedWindowForTab(9), false);
  });

  it("ignores malformed stored values and works without storage", async () => {
    const area = createSessionArea({
      [STORAGE_KEY]: { openPanelTabs: ["x", 4], detachedWindows: [[1], ["a", 2], [5, 6]] },
    });
    const state = createPanelSessionState(area);
    assert.deepEqual(await state.snapshot(), { openPanelTabs: [4], detachedWindows: [[5, 6]] });

    const memoryOnly = createPanelSessionState(undefined);
    await memoryOnly.addPanelTab(3);
    assert.equal(await memoryOnly.isPanelVisibleForTab(3), true);
  });

  it("reports storage failures without throwing", async () => {
    const errors = [];
    const area = { get: async () => { throw new Error("boom"); }, set: async () => { throw new Error("full"); } };
    const state = createPanelSessionState(area, { onError: (stage) => errors.push(stage) });
    await state.addPanelTab(1);
    assert.equal(await state.isPanelVisibleForTab(1), true);
    assert.deepEqual(errors, ["load", "persist"]);
  });
});

// Loads the real service worker twice against one session store and checks
// that the second instance still reattaches a detached panel.
const createEvent = () => {
  const listeners = [];
  return { listeners, addListener: (fn) => listeners.push(fn) };
};

const loadServiceWorker = (sessionArea, calls) => {
  const events = new Proxy({}, { get: (target, name) => (target[name] ||= createEvent()) });
  const chrome = {
    runtime: {
      id: "jotit",
      lastError: undefined,
      getURL: (p = "") => `chrome-extension://jotit/${p}`,
      onInstalled: events.onInstalled,
      onStartup: events.onStartup,
      onMessage: events.onMessage,
      sendMessage: (message, callback) => callback?.(),
    },
    permissions: { onAdded: events.permAdded, onRemoved: events.permRemoved, getAll: async () => ({ origins: [] }), contains: async () => false },
    sidePanel: {
      setPanelBehavior: async () => {},
      setOptions: async (options) => calls.push(["setOptions", options]),
      open: async (options) => calls.push(["open", options]),
    },
    storage: {
      session: sessionArea,
      local: { get: (key, cb) => cb({}) },
      onChanged: events.storageChanged,
    },
    action: { onClicked: events.actionClicked },
    contextMenus: { onClicked: events.menuClicked, removeAll: (cb) => cb(), create: () => {} },
    commands: { onCommand: events.command },
    tabs: { onRemoved: events.tabRemoved, get: (id, cb) => cb({ id, url: "chrome://newtab" }), query: (q, cb) => cb([]) },
    windows: { onRemoved: events.windowRemoved, create: async () => ({ id: 30 }) },
    scripting: {},
  };
  const context = { chrome, console, URL, structuredClone };
  context.self = context;
  context.importScripts = (...files) => {
    for (const file of files) vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "background.js"), "utf8"), context);
  events.evaluate = (source) => vm.runInContext(source, context);
  events.chrome = chrome;
  return events;
};

// Responses come from another realm, so they are compared as plain JSON.
const sendMessage = (events, message, sender) =>
  new Promise((done) => {
    const resolve = (value) => done(value === undefined ? value : JSON.parse(JSON.stringify(value)));
    const keepOpen = events.onMessage.listeners[0](message, sender, resolve);
    if (!keepOpen) setTimeout(() => resolve(undefined), 0);
  });

describe("service worker restart", () => {
  const panelSender = { id: "jotit", url: "chrome-extension://jotit/sidepanel.html" };

  it("replaces the old menus with selection-only capture on install/update", () => {
    const events = loadServiceWorker(createSessionArea(), []), items = [];
    let removed = false;
    events.chrome.contextMenus.removeAll = callback => { removed = true; callback(); };
    events.chrome.contextMenus.create = (item, callback) => { items.push(JSON.parse(JSON.stringify(item))); callback?.(); };
    events.onInstalled.listeners[0]();
    assert.equal(removed, true);
    assert.deepEqual(items.map(item => item.title), ["Jot it!", "Send selection to Jot it!"]);
    assert.deepEqual(items[1].contexts, ["selection"]);
    assert.deepEqual(items[1].documentUrlPatterns, ["http://*/*", "https://*/*", "file:///*"]);
    assert.equal(items[1].parentId, items[0].id);
  });

  it("discards queued old AI requests while retaining normal captures", async () => {
    const key = "pendingContextMenuSelections";
    const session = createSessionArea({ [key]: [
      { text: "old AI request", action: "shorten", queuedAt: Date.now() },
      { text: "ordinary capture", queuedAt: Date.now() },
    ] });
    const events = loadServiceWorker(session, []), delivered = [];
    events.chrome.runtime.sendMessage = (message, callback) => { delivered.push(message.text); callback({ ok: true }); };
    await events.evaluate("flushPendingContextMenuSelections()");
    assert.deepEqual(delivered, ["ordinary capture"]);
    assert.deepEqual(session.data[key], []);
  });

  it("keeps right-click capture without page permissions and bounds its payload", async () => {
    const events = loadServiceWorker(createSessionArea(), []), delivered = [];
    events.chrome.runtime.sendMessage = (message, callback) => { delivered.push(message); callback({ ok: true }); };
    await events.evaluate('handleContextMenuSelection({ selectionText: "x".repeat(5000), pageUrl: "https://example.com/" }, { id: 4, windowId: 10, title: "Source" })');
    assert.equal(delivered.length, 1);
    assert.equal(delivered[0].text.length, 4000);
    assert.equal(delivered[0].url, "https://example.com/");
    assert.equal(delivered[0].action, undefined);
  });

  it("reattaches a detached panel after the worker restarts", async () => {
    const session = createSessionArea();
    const firstCalls = [];
    const first = loadServiceWorker(session, firstCalls);
    assert.deepEqual(
      await sendMessage(first, { type: "REGISTER_DETACH_WINDOW", tabId: 9, windowId: 30 }, panelSender),
      { ok: true }
    );

    const calls = [];
    const restarted = loadServiceWorker(session, calls);
    restarted.windowRemoved.listeners[0](30);
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.deepEqual(calls.map(([name, options]) => [name, options.tabId]), [
      ["setOptions", 9],
      ["open", 9],
    ]);
  });

  it("still forwards page selections for a panel opened before the restart", async () => {
    const session = createSessionArea();
    const first = loadServiceWorker(session, []);
    await sendMessage(first, { type: "PANEL_OPEN", tabId: 4 }, panelSender);

    const restarted = loadServiceWorker(session, []);
    const response = await sendMessage(
      restarted,
      { type: "PAGE_SELECTION_CANDIDATE", text: "hello", url: "https://example.com/" },
      { tab: { id: 4, url: "https://example.com/" } }
    );
    assert.deepEqual(response, { ok: true });
  });

  it("restores the docked panel when creating a detached window rejects", async () => {
    const calls = [];
    const events = loadServiceWorker(createSessionArea(), calls);
    events.chrome.windows.create = async () => { throw new Error("Popup unavailable"); };
    const response = await sendMessage(events, { type: "DETACH_AND_OPEN", tabId: 9 }, panelSender);
    assert.equal(response.ok, false);
    assert.match(response.error, /Popup unavailable/);
    assert.deepEqual(calls.slice(-2).map(([name, options]) => [name, options.tabId, options.enabled]), [
      ["setOptions", 9, true], ["open", 9, undefined],
    ]);
    assert.equal(await events.evaluate("panelState.isPanelVisibleForTab(9)"), true);
  });

  it("retains queued selections from the previous worker when another click arrives", async () => {
    const key = "pendingContextMenuSelections";
    const session = createSessionArea({ [key]: [{ text: "first", queuedAt: Date.now() }] });
    const events = loadServiceWorker(session, []);
    await events.evaluate('queueContextMenuSelection({ text: "second", queuedAt: Date.now() }, {})');
    assert.deepEqual(session.data[key].map(item => item.text), ["first", "second"]);
  });

  it("keeps unacknowledged selections, and consumes acknowledged ones once", async () => {
    const key = "pendingContextMenuSelections";
    const session = createSessionArea({ [key]: [
      { text: "first", queuedAt: Date.now() }, { text: "second", queuedAt: Date.now() },
    ] });
    const events = loadServiceWorker(session, []);
    const delivered = [];
    events.chrome.runtime.sendMessage = (message, callback) => {
      delivered.push(message.text);
      callback(message.text === "first" ? { ok: true } : undefined);
    };
    await events.evaluate("flushPendingContextMenuSelections()");
    assert.deepEqual(delivered, ["first", "second"]);
    assert.deepEqual(session.data[key].map(item => item.text), ["second"]);
    events.chrome.runtime.sendMessage = (message, callback) => callback({ ok: true });
    await events.evaluate("flushPendingContextMenuSelections()");
    assert.deepEqual(session.data[key], []);
  });
});
