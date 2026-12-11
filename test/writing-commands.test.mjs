import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../lib/writing-commands.js";
import { wordDiff } from "../lib/word-diff.mjs";
import { detectWritingLanguage } from "../editor/writing-proposals.mjs";
import { createWritingClient, WRITING_PORT } from "../editor/writing-client.mjs";

const shared = globalThis.JotItWritingCommands;
const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));
const background = readFileSync(new URL("../background.js", import.meta.url), "utf8");

test("right-click menu: one Jot it! submenu per surface, generated from the command list", () => {
  const items = shared.contextMenuItems("chrome-extension://abc/");
  const page = items.filter(item => item.id.startsWith("page:")), ext = items.filter(item => item.id.startsWith("ext:"));
  assert.deepEqual(page.map(item => item.id), ["page:jot-it", "page:send-selection", "page:writing-proofread", "page:writing-reorganize", "page:writing-shorten"]);
  assert.deepEqual(ext.map(item => item.id), ["ext:jot-it", "ext:writing-proofread", "ext:writing-reorganize", "ext:writing-shorten"]);
  for (const item of page) {
    assert.deepEqual(item.contexts, ["selection"], "web pages: only with a selection");
    assert.ok(item.documentUrlPatterns.every(pattern => /^(https?|file):/.test(pattern)));
  }
  for (const item of ext) assert.deepEqual(item.documentUrlPatterns, ["chrome-extension://abc/*"]);
  assert.deepEqual(ext.find(item => item.id === "ext:writing-proofread").contexts, ["selection", "editable"]);
  for (const item of items.filter(item => item.parentId)) assert.ok(items.some(parent => parent.id === item.parentId));
  // Ids stay within Chrome's limits and are unique.
  assert.equal(new Set(items.map(item => item.id)).size, items.length);
});

test("experimental tools say so in their menu label", () => {
  for (const command of shared.WRITING_COMMANDS.filter(item => item.action)) {
    const label = shared.writingLabel(command);
    assert.equal(label.endsWith("(experimental)"), shared.WRITING_TOOL_STATUS[command.action] === "experimental");
  }
  assert.ok(Object.values(shared.WRITING_TOOL_STATUS).every(status => ["featured", "experimental"].includes(status)));
});

test("menu ids map back to commands and actions", () => {
  assert.deepEqual(shared.parseContextMenuId("page:writing-shorten").command.action, "shorten");
  assert.equal(shared.parseContextMenuId("ext:writing-proofread").surface, "ext");
  assert.equal(shared.parseContextMenuId("page:unknown"), null);
  assert.equal(shared.parseContextMenuId("send-selection-to-jot-it"), null);
  assert.equal(shared.actionForCommand("writing-reorganize"), "reorganize");
});

test("writing commands are Chrome commands forwarded to the panel, in registry shape", () => {
  for (const command of shared.WRITING_COMMANDS.filter(item => item.action)) {
    assert.ok(manifest.commands[command.id], `${command.id} in manifest`);
    assert.equal(manifest.commands[command.id].suggested_key, undefined, "no default key: Chrome allows four");
    assert.match(background, new RegExp(`"${command.id}"`), `${command.id} forwarded by the service worker`);
    for (const field of ["id", "label", "group", "surfaces", "keys", "contextMenu"]) assert.ok(field in command, `${command.id}.${field}`);
  }
  assert.ok(manifest.permissions.includes("offscreen"));
  assert.ok(manifest.permissions.includes("contextMenus"));
});

test("word diff reconstructs both texts and marks only what changed", () => {
  const before = "Anna check the report, then send it.", after = "Anna checks the report, then sends it.";
  const runs = wordDiff(before, after);
  assert.equal(runs.filter(run => run.type !== "added").map(run => run.text).join(""), before);
  assert.equal(runs.filter(run => run.type !== "removed").map(run => run.text).join(""), after);
  assert.deepEqual(runs.filter(run => run.type === "removed").map(run => run.text), ["check", "send"]);
  assert.deepEqual(wordDiff("same", "same"), [{ type: "same", text: "same" }]);
  assert.deepEqual(wordDiff("", "new"), [{ type: "added", text: "new" }]);
  const italian = wordDiff("Questo e un testo.", "Questo è un testo.");
  assert.deepEqual(italian.filter(run => run.type !== "same").map(run => run.text), ["e", "è"]);
});

test("language detection picks English or Italian, with a browser-language fallback", () => {
  assert.equal(detectWritingLanguage("The team has agreed to send the report on Friday.", "it-IT"), "en");
  assert.equal(detectWritingLanguage("Il team ha deciso di inviare il rapporto entro venerdì.", "en-US"), "it");
  assert.equal(detectWritingLanguage("OK 123", "it-IT"), "it");
  assert.equal(detectWritingLanguage("OK 123", "en-GB"), "en");
});

function fakeRuntime() {
  const runtime = { lastError: undefined, ensured: 0, posted: [], connected: [] };
  runtime.sendMessage = (message, callback) => { if (message.type === "WRITING_HOST_ENSURE") runtime.ensured++; queueMicrotask(() => callback({ ok: true })); };
  runtime.connect = ({ name }) => {
    const listeners = { message: [], disconnect: [] };
    const port = {
      name, disconnected: false,
      onMessage: { addListener: fn => listeners.message.push(fn) },
      onDisconnect: { addListener: fn => listeners.disconnect.push(fn) },
      postMessage: message => runtime.posted.push(message),
      disconnect() { port.disconnected = true; },
      reply: data => listeners.message.forEach(fn => fn(data)),
      drop: () => listeners.disconnect.forEach(fn => fn()),
    };
    runtime.connected.push(port);
    return port;
  };
  return runtime;
}

test("client reaches the offscreen host over one port and relays progress", async () => {
  const runtime = fakeRuntime(), client = createWritingClient({ runtime });
  const progress = [];
  const answer = client.request("load", { download: true }, value => progress.push(value));
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(runtime.ensured, 1);
  assert.equal(runtime.connected.length, 1);
  assert.equal(runtime.connected[0].name, WRITING_PORT);
  const [message] = runtime.posted;
  assert.deepEqual([message.command, message.payload], ["load", { download: true }]);
  runtime.connected[0].reply({ id: message.id, progress: { progress: 0.5, text: "Half" } });
  runtime.connected[0].reply({ id: message.id, result: { ready: true } });
  assert.deepEqual(await answer, { ready: true });
  assert.deepEqual(progress, [{ progress: 0.5, text: "Half" }]);
  const second = client.request("status");
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(runtime.connected.length, 1, "the port is reused");
  runtime.connected[0].reply({ id: runtime.posted[1].id, result: { cached: true, ready: true } });
  assert.deepEqual(await second, { cached: true, ready: true });
});

test("stop asks the host to stop the shared model and rejects pending work; a lost host rejects too", async () => {
  const runtime = fakeRuntime(), client = createWritingClient({ runtime });
  const pending = client.request("generate", { action: "proofread", language: "en", text: "x" });
  await new Promise(resolve => setTimeout(resolve, 0));
  const rejected = assert.rejects(pending, /stopped/);
  client.stop(); await rejected;
  assert.equal(runtime.posted.at(-1).command, "stop");
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(runtime.connected[0].disconnected, true);
  const next = client.request("status");
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(runtime.connected.length, 2, "a new request reconnects");
  const lost = assert.rejects(next, /stopped/);
  runtime.connected[1].drop(); await lost;
});

test("the command registry lists the writing commands with their menu flag", async () => {
  const { byId } = await import("../lib/shortcuts.mjs");
  for (const command of shared.WRITING_COMMANDS) {
    const entry = byId.get(command.id);
    assert.ok(entry, `${command.id} in lib/shortcuts.mjs`);
    assert.equal(entry.contextMenu, true);
    assert.equal(entry.label, shared.writingLabel(command));
  }
});
