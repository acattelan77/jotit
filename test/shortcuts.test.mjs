import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFile } from "node:fs/promises";
import { COMMANDS, GROUPS, SURFACES, byId, formatKey, matches, findCommand, probeList, tooltip } from "../lib/shortcuts.mjs";

const root = new URL("../", import.meta.url);
const manifest = JSON.parse(await readFile(new URL("manifest.json", root), "utf8"));
const background = await readFile(new URL("background.js", root), "utf8");
const panelCommands = [...background.match(/const PANEL_COMMANDS = new Set\(\[([\s\S]*?)\]\)/)[1].matchAll(/"([^"]+)"/g)].map(match => match[1]);

const key = (props) => ({ metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, ...props });

describe("command registry", () => {
  it("has unique ids, known groups and known surfaces", () => {
    assert.equal(byId.size, COMMANDS.length);
    for (const command of COMMANDS) {
      assert.ok(GROUPS.includes(command.group), `${command.id} group`);
      assert.ok(command.surfaces.length && command.surfaces.every(surface => SURFACES.includes(surface)), `${command.id} surfaces`);
      assert.equal(typeof command.contextMenu, "boolean");
    }
  });

  it("covers every Chrome command and matches the manifest's suggested keys", () => {
    for (const [name, definition] of Object.entries(manifest.commands)) {
      const command = byId.get(name);
      assert.ok(command, `manifest command ${name} is missing from the registry`);
      assert.ok(command.chrome, `${name} is not marked as a Chrome command`);
      assert.deepEqual(definition.suggested_key || {}, command.chrome, `${name} suggested key`);
    }
    const suggested = COMMANDS.filter(command => command.chrome?.default);
    assert.ok(suggested.length <= 4, "Chrome allows at most four suggested keys");
    for (const command of COMMANDS.filter(item => item.chrome)) assert.ok(manifest.commands[command.id], `${command.id} is not in the manifest`);
  });

  it("covers every command the service worker forwards to the panel", () => {
    for (const name of panelCommands) assert.ok(byId.has(name), `${name} is missing from the registry`);
  });

  it("never binds the same key twice on one surface", () => {
    for (const surface of SURFACES) {
      const seen = new Map();
      for (const command of COMMANDS.filter(item => item.surfaces.includes(surface))) {
        for (const binding of command.keys) {
          const label = formatKey(binding, false);
          assert.ok(!seen.has(label), `${label} is bound to both ${seen.get(label)} and ${command.id} on ${surface}`);
          seen.set(label, command.id);
        }
      }
    }
  });

  it("avoids AltGr, Option characters and keys Chrome or macOS reserve", () => {
    const reserved = ["Ctrl+N", "Ctrl+Shift+N", "Ctrl+T", "Ctrl+Shift+T", "Ctrl+W", "Ctrl+Shift+W", "Ctrl+Q", "Ctrl+L",
      "Ctrl+Shift+A", "Ctrl+Shift+B", "Ctrl+Shift+C", "Ctrl+Shift+D", "Ctrl+Shift+I", "Ctrl+Shift+J", "Ctrl+Shift+M", "Ctrl+Shift+O",
      "Ctrl+H", "Ctrl+M", "Ctrl+Shift+4", "Ctrl+Shift+5", "Ctrl+Shift+3", "Ctrl+Alt+H",
      ...Array.from({ length: 9 }, (_, index) => `Ctrl+${index + 1}`)];
    for (const command of COMMANDS) {
      for (const binding of command.keys) {
        const label = formatKey(binding, false);
        assert.ok(!reserved.includes(label), `${command.id} uses reserved ${label}`);
        // Ctrl+Alt+letter is AltGr on Windows; Option+letter types characters on macOS.
        if (binding.alt) assert.ok(!/^[a-z]$/i.test(binding.key) || command.status === "existing", `${command.id} uses Alt with a letter`);
      }
    }
  });

  it("lists only modifier and function keys in the key test", () => {
    const panel = probeList("panel");
    assert.ok(panel.some(item => item.command.id === "command-palette"));
    assert.ok(!panel.some(item => item.command.id === "library-open-note"));
    assert.ok(probeList("workspace").some(item => item.binding.key === "F2"));
  });
});

describe("key matching", () => {
  it("maps Mod to Cmd on macOS and Ctrl elsewhere", () => {
    const bold = byId.get("format-bold").keys[0];
    assert.ok(matches(bold, key({ metaKey: true, key: "b", code: "KeyB" }), true));
    assert.ok(!matches(bold, key({ ctrlKey: true, key: "b", code: "KeyB" }), true));
    assert.ok(matches(bold, key({ ctrlKey: true, key: "b", code: "KeyB" }), false));
    assert.ok(!matches(bold, key({ ctrlKey: true, metaKey: true, key: "b", code: "KeyB" }), false));
  });

  it("matches punctuation typed with Shift on an Italian layout", () => {
    const help = byId.get("shortcut-help").keys[0];
    assert.ok(matches(help, key({ metaKey: true, shiftKey: true, key: "/", code: "Digit7" }), true));
    const timestamp = byId.get("insert-timestamp").keys[0];
    assert.ok(matches(timestamp, key({ ctrlKey: true, shiftKey: true, key: ";", code: "Comma" }), false));
  });

  it("matches digits by physical key whatever the layout prints", () => {
    const bullets = byId.get("format-bullet-list").keys[0];
    assert.ok(matches(bullets, key({ ctrlKey: true, shiftKey: true, key: "(", code: "Digit8" }), false));
    const heading = byId.get("format-heading").keys[0];
    assert.ok(matches(heading, key({ metaKey: true, altKey: true, key: "¡", code: "Digit1" }), true));
  });

  it("falls back to the physical key on non-Latin layouts", () => {
    const palette = byId.get("command-palette").keys[0];
    assert.ok(matches(palette, key({ ctrlKey: true, shiftKey: true, key: "З", code: "KeyP" }), false));
  });

  it("keeps ? for when focus is outside text", () => {
    const event = key({ shiftKey: true, key: "?", code: "Slash" });
    assert.equal(findCommand(event, { surface: "panel", mac: false })?.command.id, "shortcut-help");
    assert.equal(findCommand(event, { surface: "panel", mac: false, inText: true }), null);
  });

  it("labels keys per platform and shows only confirmed keys in tooltips", () => {
    assert.equal(formatKey({ mod: true, shift: true, key: "p" }, true), "⇧⌘P");
    assert.equal(formatKey({ mod: true, shift: true, key: "p" }, false), "Ctrl+Shift+P");
    assert.equal(tooltip("format-bold", { mac: true }), "Bold (⌘B)");
    assert.equal(tooltip("format-heading", { mac: false }), "Heading");
    assert.equal(tooltip("format-heading", { mac: false, includeProposed: true }), "Heading (Ctrl+Alt+1)");
  });
});
