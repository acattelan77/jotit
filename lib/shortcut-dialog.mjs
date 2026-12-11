// Keyboard shortcuts dialog shared by the side panel and the workspace. It lists
// every key from the command registry and has a key test (ADR-0030): browser
// and OS shortcuts can take a key before the page sees it, and only a real key
// press on the user's machine shows which keys arrive.
import { COMMANDS, GROUPS, formatKey, isMacPlatform, matches, probeList } from "./shortcuts.mjs";

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(child => child !== null && child !== undefined));
  return node;
};

async function chromeBindings() {
  try { return new Map((await chrome.commands.getAll()).map(item => [item.name, item.shortcut])); }
  catch { return new Map(); }
}

export function createShortcutDialog({ surface, restoreFocus = () => {} }) {
  const mac = isMacPlatform();
  const dialog = el("dialog", { className: "shortcut-dialog", id: "shortcutDialog" });
  dialog.setAttribute("aria-labelledby", "shortcutDialogTitle");
  const title = el("h2", { id: "shortcutDialogTitle", textContent: "Keyboard shortcuts" });
  const body = el("div", { className: "shortcut-dialog__body" });
  const status = el("p", { className: "shortcut-dialog__status", role: "status" });
  status.setAttribute("aria-live", "polite");
  const testButton = el("button", { type: "button", className: "shortcut-dialog__action", textContent: "Test keys" });
  const copyButton = el("button", { type: "button", className: "shortcut-dialog__action", textContent: "Copy results", hidden: true });
  const settingsButton = el("button", { type: "button", className: "shortcut-dialog__action", textContent: "Change global keys" });
  const closeButton = el("button", { type: "button", className: "shortcut-dialog__action shortcut-dialog__action--primary", textContent: "Close" });
  dialog.append(title, status, body, el("div", { className: "shortcut-dialog__actions" }, settingsButton, testButton, copyButton, closeButton));
  document.body.append(dialog);

  let probing = false, items = [], other = [];

  async function renderList() {
    probing = false; copyButton.hidden = true; testButton.hidden = false;
    title.textContent = "Keyboard shortcuts";
    status.textContent = "Global keys work from any tab and can be changed in Chrome. Keys with a dot are new: use Test keys to check that each one reaches Jot it! on this computer.";
    const global = await chromeBindings();
    const sections = [];
    for (const group of GROUPS) {
      const rows = [];
      for (const command of COMMANDS) {
        if (command.group !== group) continue;
        const keys = [];
        if (command.surfaces.includes("global") && global.get(command.id)) keys.push({ text: `${global.get(command.id)} (global)` });
        if (command.surfaces.includes(surface) || (surface === "panel" && command.surfaces.some(item => item === "library" || item === "datePicker"))) {
          for (const binding of command.keys) keys.push({ text: formatKey(binding, mac), proposed: binding.status !== "existing" });
        }
        if (keys.length) rows.push(el("div", { className: "shortcut-row" }, el("dt", { textContent: command.label }), el("dd", {}, ...keys.map(key => el("kbd", { textContent: key.text, className: key.proposed ? "is-new" : "", title: key.proposed ? "New key: confirm it arrives with Test keys" : "" })))));
      }
      if (rows.length) sections.push(el("section", {}, el("h3", { textContent: group }), el("dl", {}, ...rows)));
    }
    body.replaceChildren(...sections);
  }

  function renderProbe() {
    probing = true; copyButton.hidden = false; testButton.hidden = true;
    title.textContent = "Test keys";
    items = probeList(surface).map(item => ({ ...item, received: false }));
    other = [];
    const list = el("ul", { className: "probe-list" }, ...items.map((item, index) => {
      const row = el("li", { className: "probe-row", id: `probe-${index}` },
        el("span", { className: "probe-row__mark", textContent: "○" }),
        el("kbd", { textContent: formatKey(item.binding, mac) }),
        el("span", { textContent: item.command.label }));
      item.row = row; return row;
    }));
    body.replaceChildren(list, el("p", { className: "probe-other", id: "probeOther" }));
    updateProbeStatus();
    dialog.focus();
  }

  function updateProbeStatus() {
    const count = items.filter(item => item.received).length;
    status.textContent = `Press each key below once. ${count} of ${items.length} arrived. Keys that never tick are taken by Chrome or the system. Nothing runs while testing.`;
    const otherLine = dialog.querySelector("#probeOther");
    if (otherLine) otherLine.textContent = other.length ? `Other keys that arrived: ${other.join(", ")}` : "";
  }

  function describe(event) {
    const binding = { mod: mac ? event.metaKey : event.ctrlKey, shift: event.shiftKey, alt: event.altKey,
      key: /^Key[A-Z]$/.test(event.code) ? event.code.slice(3) : /^Digit\d$/.test(event.code) ? event.code.slice(5) : event.key };
    return `${formatKey(binding, mac)}${(mac ? event.ctrlKey : event.metaKey) ? " (with " + (mac ? "Ctrl" : "Meta") + ")" : ""}`;
  }

  function onKeydown(event) {
    if (!probing || !dialog.open || event.key === "Escape" || event.key === "Tab") return;
    if (["Shift", "Control", "Alt", "Meta", "AltGraph", "CapsLock"].includes(event.key)) return;
    event.preventDefault(); event.stopPropagation();
    const hit = items.find(item => !item.received && matchesLoose(item.binding, event));
    if (hit) { hit.received = true; hit.row.classList.add("is-received"); hit.row.firstChild.textContent = "✓"; }
    else if (!items.some(item => matchesLoose(item.binding, event))) {
      const text = describe(event);
      if (!other.includes(text)) other = [...other.slice(-7), text];
    }
    updateProbeStatus();
  }
  const matchesLoose = (binding, event) => matches(binding, event, mac);

  function results() {
    const lines = [`Jot it! key test · ${surface} · ${mac ? "macOS" : "Windows/Linux"} · ${navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0] || "Chrome"}`];
    for (const item of items) lines.push(`${item.received ? "OK  " : "MISS"} ${formatKey(item.binding, mac)}  ${item.command.label}`);
    if (other.length) lines.push(`Other keys that arrived: ${other.join(", ")}`);
    return lines.join("\n");
  }

  window.addEventListener("keydown", onKeydown, true);
  testButton.addEventListener("click", renderProbe);
  copyButton.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(results()); status.textContent = "Results copied. Paste them in the project thread."; }
    catch { status.textContent = "Couldn't copy. Select the list and copy it by hand."; }
  });
  settingsButton.addEventListener("click", () => {
    try { chrome.tabs.create({ url: "chrome://extensions/shortcuts" }); } catch { status.textContent = "Open chrome://extensions/shortcuts to change global keys."; }
  });
  closeButton.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    // Native close events are queued. A key may already have moved focus or
    // reopened the dialog before the earlier event reaches this listener.
    if (dialog.open) return;
    probing = false;
    if (document.activeElement === document.body || dialog.contains(document.activeElement)) restoreFocus();
  });
  dialog.tabIndex = -1;

  return {
    dialog,
    async open({ test = false } = {}) {
      if (!dialog.open) dialog.showModal();
      if (test) renderProbe(); else await renderList();
      if (!test) closeButton.focus();
    },
    results,
  };
}
