// Single command registry for Jot it! (ADR-0030). Handlers, tooltips, the
// command palette, the shortcut help and the key probe all read this table, so
// a key or label is changed here once. Later menus and the right-click menu are
// generated from the same entries (group, contextMenu).
//
// A key is { mod, shift, alt, key }. `mod` is Cmd on macOS and Ctrl elsewhere.
// Letters match the character typed (falling back to the physical key on
// non-Latin layouts), digits and function keys match the physical key, and
// punctuation matches the character typed whatever Shift was needed for it,
// so "/" works on layouts where it is Shift+7.

import "./writing-commands.js";

// Writing commands and the right-click menu items come from
// lib/writing-commands.js (ADR-0031), a classic script so the service worker
// can load it too. Labels here carry "(experimental)" where it applies.
const writing = globalThis.JotItWritingCommands;

export const GROUPS = ["File", "Edit", "Format", "View", "Navigate", "Library", "Date", "Tools", "Help"];
export const SURFACES = ["global", "panel", "workspace", "library", "datePicker", "page"];
export const WRITING_WIDTH_PRESETS = [
  { value: 640, label: "Narrow", id: "narrow" }, { value: 816, label: "Standard (default)", id: "standard" },
  { value: 1040, label: "Wide", id: "wide" }, { value: "full", label: "Full width", id: "full" },
];

const k = (spec, extra = {}) => {
  const parts = spec.split("+");
  const key = parts.pop();
  return { mod: parts.includes("Mod"), shift: parts.includes("Shift"), alt: parts.includes("Alt"), key, ...extra };
};

// status: "existing" keys were confirmed before the registry existed;
// "proposed" keys are bound provisionally and are confirmed by the Test keys
// tool on real hardware during the 2.0 review (ADR-0030).
export const COMMANDS = [
  // Global keys are Chrome commands (manifest suggested_key); Chrome allows four.
  { id: "open-jot-it", label: "Open Jot it!", group: "View", surfaces: ["global"], chrome: { default: "Ctrl+Shift+Y", mac: "Command+Shift+Y" }, keys: [], status: "existing" },
  { id: "new-note", label: "New note", group: "File", surfaces: ["global", "panel"], chrome: { default: "Ctrl+Shift+U", mac: "Command+Shift+U" }, keys: [], status: "existing" },
  { id: "save-note", label: "Export note", group: "File", surfaces: ["global", "panel"], chrome: { default: "Ctrl+Shift+K", mac: "Command+Shift+K" }, keys: [k("Mod+S", { status: "existing" })], status: "existing" },
  { id: "open-library", label: "Open library", group: "Library", surfaces: ["global", "panel"], chrome: { default: "Ctrl+Shift+L", mac: "Command+Shift+L" }, keys: [], status: "existing" },

  // Finding and learning.
  { id: "command-palette", label: "Command palette", group: "Help", surfaces: ["panel"], keys: [k("Mod+Shift+P")] },
  { id: "shortcut-help", label: "Keyboard shortcuts", group: "Help", surfaces: ["panel"], keys: [k("Mod+/"), k("?", { outsideText: true })] },

  // Note.
  { id: "save-note-as", label: "Save note as", group: "File", surfaces: ["panel"], chrome: {}, keys: [k("Mod+Shift+S")] },
  { id: "focus-title", label: "Go to note title", group: "Navigate", surfaces: ["panel"], keys: [k("Mod+Shift+1")] },
  { id: "focus-note", label: "Go to note text", group: "Navigate", surfaces: ["panel"], keys: [k("Mod+Shift+2")] },
  { id: "focus-library-search", label: "Search library", group: "Library", surfaces: ["panel"], chrome: {}, keys: [] },
  { id: "add-page-selection", label: "Add page selection", group: "Edit", surfaces: ["panel"], chrome: {}, keys: [k("Mod+Shift+Enter")] },
  { id: "dismiss-page-selection", label: "Dismiss page selection", group: "Edit", surfaces: ["panel"], chrome: {}, keys: [] },

  // Formatting, shared by the panel and Markdown files in the workspace.
  { id: "format-bold", format: "bold", label: "Bold", group: "Format", surfaces: ["panel", "workspace"], chrome: {}, keys: [k("Mod+B", { status: "existing" })], status: "existing" },
  { id: "format-italic", format: "italic", label: "Italic", group: "Format", surfaces: ["panel", "workspace"], chrome: {}, keys: [k("Mod+I", { status: "existing" })], status: "existing" },
  { id: "format-heading", format: "heading", label: "Heading", group: "Format", surfaces: ["panel", "workspace"], chrome: {}, keys: [k("Mod+Alt+1")] },
  { id: "format-bullet-list", format: "ul", label: "Bullet list", group: "Format", surfaces: ["panel", "workspace"], chrome: {}, keys: [k("Mod+Shift+8")] },
  { id: "format-numbered-list", format: "ol", label: "Numbered list", group: "Format", surfaces: ["panel", "workspace"], chrome: {}, keys: [k("Mod+Shift+7")] },
  { id: "format-inline-code", format: "code", label: "Inline code", group: "Format", surfaces: ["panel", "workspace"], chrome: {}, keys: [k("Mod+E")] },
  { id: "format-code-block", format: "codeblock", label: "Code block", group: "Format", surfaces: ["panel", "workspace"], chrome: {}, keys: [k("Mod+Shift+E")] },
  { id: "format-highlight", format: "highlight", label: "Highlight", group: "Format", surfaces: ["panel", "workspace"], chrome: {}, keys: [k("Mod+Shift+H")] },
  { id: "insert-timestamp", format: "timestamp", label: "Insert timestamp", group: "Format", surfaces: ["panel", "workspace"], chrome: {}, keys: [k("Mod+;")] },

  // Date picker (plain keys while the picker has focus).
  { id: "open-date-picker", label: "Edit date and time", group: "Date", surfaces: ["panel"], chrome: {}, keys: [] },
  { id: "set-date-time-now", label: "Set date and time to now", group: "Date", surfaces: ["datePicker"], chrome: {}, keys: [k("N")] },
  { id: "set-date-picker-today", label: "Go to today", group: "Date", surfaces: ["datePicker"], chrome: {}, keys: [k("T")] },
  { id: "previous-month", label: "Previous month", group: "Date", surfaces: ["datePicker"], chrome: {}, keys: [k("PageUp")] },
  { id: "next-month", label: "Next month", group: "Date", surfaces: ["datePicker"], chrome: {}, keys: [k("PageDown")] },
  { id: "close-date-picker", label: "Close date picker", group: "Date", surfaces: ["datePicker"], chrome: {}, keys: [k("Escape", { status: "existing" })], status: "existing" },
  { id: "decrease-hour", label: "Decrease hour", group: "Date", surfaces: ["datePicker"], chrome: {}, keys: [] },
  { id: "increase-hour", label: "Increase hour", group: "Date", surfaces: ["datePicker"], chrome: {}, keys: [] },
  { id: "decrease-minute", label: "Decrease minute", group: "Date", surfaces: ["datePicker"], chrome: {}, keys: [] },
  { id: "increase-minute", label: "Increase minute", group: "Date", surfaces: ["datePicker"], chrome: {}, keys: [] },

  // Library list (plain keys while the list has focus).
  { id: "library-open-note", label: "Open note", group: "Library", surfaces: ["library"], keys: [k("Enter")] },
  { id: "library-pin-note", label: "Pin or unpin note", group: "Library", surfaces: ["library"], keys: [k("P")] },
  { id: "library-export-note", label: "Export note as .md", group: "Library", surfaces: ["library"], keys: [k("E")] },
  { id: "library-remove-note", label: "Remove from library", group: "Library", surfaces: ["library"], keys: [k("Delete"), k("Backspace")] },
  { id: "library-find", label: "Search library", group: "Library", surfaces: ["library"], keys: [k("/")] },
  { id: "export-library", label: "Export all notes", group: "Library", surfaces: ["panel"], chrome: {}, keys: [] },
  { id: "backup-notes", label: "Back up notes", group: "Library", surfaces: ["panel"], keys: [] },
  { id: "restore-note-backup", label: "Restore note backup", group: "Library", surfaces: ["panel"], keys: [] },
  { id: "import-notes", label: "Import notes", group: "Library", surfaces: ["panel"], keys: [] },
  { id: "toggle-library-current-site", label: "Only notes from this site", group: "Library", surfaces: ["panel"], chrome: {}, keys: [] },
  { id: "toggle-library-multi-select", label: "Select several notes", group: "Library", surfaces: ["panel"], chrome: {}, keys: [] },
  { id: "delete-selected-library-notes", label: "Delete selected notes", group: "Library", surfaces: ["panel"], chrome: {}, keys: [] },

  // Panel actions reached through the palette.
  { id: "open-editor", label: "Open editor", group: "View", surfaces: ["panel"], keys: [] },
  { id: "detach-sidebar", label: "Detach panel", group: "View", surfaces: ["panel"], chrome: {}, keys: [] },
  { id: "reattach-sidebar", label: "Reattach panel", group: "View", surfaces: ["panel"], chrome: {}, keys: [] },
  { id: "toggle-page-access", label: "Turn page selections on or off", group: "Edit", surfaces: ["panel"], keys: [] },
  { id: "toggle-title-lock", label: "Lock or unlock title", group: "Edit", surfaces: ["panel"], chrome: {}, keys: [] },
  // Writing font for note text, in the panel and the workspace (ADR-0034).
  { id: "font-serif", label: "Writing font: Serif", group: "View", surfaces: ["panel", "workspace"], keys: [] },
  { id: "font-sans", label: "Writing font: Sans serif", group: "View", surfaces: ["panel", "workspace"], keys: [] },
  { id: "font-mono", label: "Writing font: Monospace", group: "View", surfaces: ["panel", "workspace"], keys: [] },

  // Workspace editor.
  { id: "workspace-save", label: "Save file", group: "File", surfaces: ["workspace"], keys: [k("Mod+S", { status: "existing" })], status: "existing" },
  { id: "workspace-save-as", label: "Save file as", group: "File", surfaces: ["workspace"], keys: [k("Mod+Shift+S")] },
  { id: "workspace-open-file", label: "Open file", group: "File", surfaces: ["workspace"], keys: [k("Mod+O")] },
  { id: "workspace-quick-open", label: "Quick Open", group: "Navigate", surfaces: ["workspace"], keys: [k("Mod+P", { status: "existing" })], status: "existing" },
  { id: "workspace-commands", label: "Command palette", group: "Help", surfaces: ["workspace"], keys: [k("Mod+Shift+P", { status: "existing" })], status: "existing" },
  { id: "workspace-preview", label: "Markdown preview", group: "View", surfaces: ["workspace"], keys: [k("Mod+Shift+V")] },
  { id: "workspace-writing-width", label: "Writing width", group: "View", surfaces: ["workspace"], keys: [] },
  ...WRITING_WIDTH_PRESETS.map(item => ({ id: `workspace-writing-width-${item.id}`, label: `Writing width: ${item.label}`, group: "View", surfaces: ["workspace"], keys: [] })),
  { id: "workspace-split", label: "Toggle split view", group: "View", surfaces: ["workspace"], keys: [k("Mod+\\")] },
  { id: "workspace-previous-document", label: "Previous document", group: "Navigate", surfaces: ["workspace"], keys: [k("Alt+PageUp")] },
  { id: "workspace-next-document", label: "Next document", group: "Navigate", surfaces: ["workspace"], keys: [k("Alt+PageDown")] },
  { id: "workspace-shortcut-help", label: "Keyboard shortcuts", group: "Help", surfaces: ["workspace"], keys: [k("?", { outsideText: true })] },
  { id: "workspace-next-bookmark", label: "Next bookmark", group: "Navigate", surfaces: ["workspace"], keys: [k("F2", { status: "existing" })], status: "existing" },
  { id: "workspace-previous-bookmark", label: "Previous bookmark", group: "Navigate", surfaces: ["workspace"], keys: [k("Shift+F2", { status: "existing" })], status: "existing" },
  { id: "workspace-toggle-bookmark", label: "Toggle line bookmark", group: "Navigate", surfaces: ["workspace"], keys: [k("Mod+F2", { status: "existing" })], status: "existing" },
  { id: "workspace-find", label: "Find and replace", group: "Edit", surfaces: ["workspace"], keys: [k("Mod+F", { status: "existing" })], status: "existing" },
  { id: "workspace-go-to-line", label: "Go to line", group: "Navigate", surfaces: ["workspace"], keys: [k("Mod+Alt+G", { status: "existing" })], status: "existing" },

  // Writing tools and Send selection, also the Jot it! right-click menu.
  ...writing.WRITING_COMMANDS.map(command => ({ ...command, label: writing.writingLabel(command) })),
].map(command => ({ contextMenu: false, status: "proposed", ...command }));

export const byId = new Map(COMMANDS.map(command => [command.id, command]));

export function isMacPlatform(nav = globalThis.navigator) {
  const platform = nav?.userAgentData?.platform || nav?.platform || "";
  return /mac|iphone|ipad/i.test(platform);
}

const NAMED_LABELS = { PageUp: "Page Up", PageDown: "Page Down", Escape: "Esc", Backspace: "Backspace", Delete: "Delete", Enter: "Enter" };
const MAC_SYMBOLS = { Enter: "↩", Escape: "⎋", Backspace: "⌫", Delete: "⌦", PageUp: "⇞", PageDown: "⇟" };

export function formatKey(binding, mac = isMacPlatform()) {
  const key = binding.key.length === 1 ? binding.key.toUpperCase() : binding.key;
  if (mac) return `${binding.alt ? "⌥" : ""}${binding.shift ? "⇧" : ""}${binding.mod ? "⌘" : ""}${MAC_SYMBOLS[key] || key}`;
  return [binding.mod && "Ctrl", binding.alt && "Alt", binding.shift && "Shift", NAMED_LABELS[key] || key].filter(Boolean).join("+");
}

// Tooltip text such as "Bold (⌘B)", using the first key with a modifier.
export function tooltip(id, { mac = isMacPlatform() } = {}) {
  const command = byId.get(id);
  if (!command) throw new Error(`Unknown command: ${id}`);
  const binding = command.keys.find(item => item.mod || item.alt) || command.keys[0];
  return binding ? `${command.label} (${formatKey(binding, mac)})` : command.label;
}

const isLetter = key => /^[a-z]$/i.test(key);
const isDigit = key => /^[0-9]$/.test(key);
const isFunctionKey = key => /^F([1-9]|1[0-2])$/.test(key);

export function matches(binding, event, mac = isMacPlatform()) {
  const mod = mac ? event.metaKey : event.ctrlKey;
  const otherMod = mac ? event.ctrlKey : event.metaKey;
  if (Boolean(binding.mod) !== Boolean(mod) || otherMod) return false;
  if (Boolean(binding.alt) !== Boolean(event.altKey)) return false;
  const key = binding.key;
  if (isLetter(key)) {
    if (Boolean(binding.shift) !== Boolean(event.shiftKey)) return false;
    // With Option on macOS, or a non-Latin layout, event.key is not the letter.
    if (/^[a-z]$/i.test(event.key || "") && !event.altKey) return event.key.toLowerCase() === key.toLowerCase();
    return event.code === `Key${key.toUpperCase()}`;
  }
  if (isDigit(key)) return Boolean(binding.shift) === Boolean(event.shiftKey) && event.code === `Digit${key}`;
  if (key.length === 1) return event.key === key; // punctuation: Shift depends on the layout
  if (Boolean(binding.shift) !== Boolean(event.shiftKey)) return false;
  return event.key === key || (isFunctionKey(key) && event.code === key);
}

export function findCommand(event, { surface, mac = isMacPlatform(), inText = false } = {}) {
  for (const command of COMMANDS) {
    if (surface && !command.surfaces.includes(surface)) continue;
    for (const binding of command.keys) {
      if (binding.outsideText && inText) continue;
      if (matches(binding, event, mac)) return { command, binding };
    }
  }
  return null;
}

// A binding the browser or OS could take before the page sees it: anything
// with Cmd/Ctrl or Alt, and function keys (media keys on Mac keyboards).
export const needsProbe = binding => Boolean(binding.mod || binding.alt || isFunctionKey(binding.key));

export function probeList(surface) {
  const list = [];
  for (const command of COMMANDS) {
    if (!command.surfaces.includes(surface)) continue;
    for (const binding of command.keys) if (needsProbe(binding)) list.push({ command, binding });
  }
  return list;
}

export const primaryKey = id => {
  const command = byId.get(id);
  return command?.keys.find(item => item.mod || item.alt) || command?.keys[0] || null;
};

// aria-keyshortcuts value, for example "Meta+Shift+P".
export function ariaKeys(id, mac = isMacPlatform()) {
  const binding = primaryKey(id);
  if (!binding) return "";
  const key = binding.key.length === 1 ? binding.key.toUpperCase() : binding.key;
  return [binding.mod && (mac ? "Meta" : "Control"), binding.alt && "Alt", binding.shift && "Shift", key].filter(Boolean).join("+");
}

// CodeMirror key name, for example "Mod-Shift-8".
export const codemirrorKey = binding =>
  [binding.mod && "Mod", binding.alt && "Alt", binding.shift && "Shift", binding.key.length === 1 ? binding.key.toLowerCase() : binding.key].filter(Boolean).join("-");

// Sets title, aria-keyshortcuts and data-label suffix on a control.
export function labelControl(element, id, mac = isMacPlatform()) {
  if (!element || !primaryKey(id)) return;
  element.title = tooltip(id, { mac });
  if (element.dataset?.label) element.dataset.label = element.title;
  element.setAttribute("aria-keyshortcuts", ariaKeys(id, mac));
}

export const isTextTarget = target => Boolean(target?.closest?.("input:not([type=checkbox]):not([type=radio]):not([type=button]), textarea, select, [contenteditable=''], [contenteditable=true], .cm-content"));
