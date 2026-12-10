import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { returnToSidebar } from "../editor/notes-navigation.mjs";

function fixture(overrides = {}) {
  const events = [];
  const options = {
    tab: { id: 8, windowId: 3 },
    openPanel: async options => { events.push(["open", options]); },
    prepare: async () => { events.push(["persist"]); return { noteId: "note", cursorOffset: 12 }; },
    activate: async request => { events.push(["activate", request]); return { ok: true }; },
    closeTab: async id => { events.push(["close", id]); },
    timeoutMs: 200,
    ...overrides,
  };
  return { events, options };
}

describe("returning from the editor to Notes", () => {
  it("opens from the click before awaiting storage, and closes only after sidebar acknowledgement", async () => {
    const { events, options } = fixture();
    await returnToSidebar(options);
    assert.deepEqual(events, [
      ["open", { windowId: 3 }], ["persist"],
      ["activate", { type: "ACTIVATE_NOTES", windowId: 3, noteId: "note", cursorOffset: 12 }],
      ["close", 8],
    ]);
  });
  it("keeps the editor when persistence fails", async () => {
    const { events, options } = fixture({ prepare: async () => { throw new Error("Storage full"); } });
    await assert.rejects(returnToSidebar(options), /Storage full/);
    assert.deepEqual(events, [["open", { windowId: 3 }]]);
  });
  it("keeps the editor when Chrome rejects opening the sidebar", async () => {
    const { events, options } = fixture({ openPanel: async () => { throw new Error("Open denied"); } });
    await assert.rejects(returnToSidebar(options), /Open denied/);
    assert.deepEqual(events, [["persist"]]);
  });
  it("retries while a freshly opened sidebar is still loading", async () => {
    let attempts = 0;
    const { events, options } = fixture({ activate: async () => {
      if (++attempts === 1) throw new Error("No receiver yet");
      return { ok: true };
    } });
    await returnToSidebar(options);
    assert.equal(attempts, 2);
    assert.deepEqual(events.at(-1), ["close", 8]);
  });
  it("keeps the editor when the sidebar cannot restore the note", async () => {
    const { events, options } = fixture({ activate: async () => ({ ok: false, error: "Note conflict" }) });
    await assert.rejects(returnToSidebar(options), /Note conflict/);
    assert.ok(!events.some(([event]) => event === "close"));
  });
  it("times out without closing when a sidebar acknowledgement never arrives", async () => {
    const { events, options } = fixture({ activate: () => new Promise(() => {}), timeoutMs: 30 });
    await assert.rejects(returnToSidebar(options), /kept open/);
    assert.ok(!events.some(([event]) => event === "close"));
  });
});
