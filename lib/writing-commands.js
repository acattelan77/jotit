// Writing commands for the right-click menu, keyboard and palettes (ADR-0030).
//
// Entries use the command-registry shape of ADR-0028 (id, label, group,
// surfaces, chrome, keys, contextMenu) so lib/shortcuts.mjs can list them
// once it lands. This file is a classic script: the service worker loads it
// with importScripts, and ES modules read the same global.
(() => {
  // Evaluation verdict per action (docs/evaluations/writing-tools-real-text.md).
  // "experimental" adds the label in menus, the panel and the editor.
  // Provisional until the real-text evaluation has run.
  const WRITING_TOOL_STATUS = Object.freeze({
    proofread: "experimental",
    reorganize: "experimental",
    shorten: "experimental",
  });

  const writing = (action, label) => ({
    id: `writing-${action}`,
    label,
    action,
    group: "Tools",
    surfaces: ["panel", "workspace"],
    chrome: {},
    keys: [],
    contextMenu: true,
    status: "proposed",
  });

  const WRITING_COMMANDS = Object.freeze([
    {
      id: "send-selection",
      label: "Send selection to Jot it!",
      group: "Edit",
      surfaces: ["page"],
      keys: [],
      contextMenu: true,
      status: "existing",
    },
    writing("proofread", "Proofread"),
    writing("reorganize", "Reorganize"),
    writing("shorten", "Shorten"),
  ]);

  const writingLabel = (command) =>
    command.action && WRITING_TOOL_STATUS[command.action] === "experimental"
      ? `${command.label} (experimental)`
      : command.label;

  // Right-click items. Web pages get review-and-copy on the selection Chrome
  // passes in; the extension's own pages also get the commands in an empty
  // editable field, where they apply to the whole note.
  const contextMenuItems = (extensionOrigin) => {
    const surfaces = [
      { prefix: "page", patterns: ["http://*/*", "https://*/*", "file:///*"], contexts: ["selection"] },
      { prefix: "ext", patterns: [`${extensionOrigin}*`], contexts: ["selection", "editable"] },
    ];
    const items = [];
    for (const surface of surfaces) {
      const parentId = `${surface.prefix}:jot-it`;
      items.push({ id: parentId, title: "Jot it!", contexts: surface.contexts, documentUrlPatterns: surface.patterns });
      for (const command of WRITING_COMMANDS) {
        if (!command.contextMenu) continue;
        if (command.id === "send-selection" && surface.prefix !== "page") continue;
        items.push({
          id: `${surface.prefix}:${command.id}`,
          parentId,
          title: writingLabel(command),
          contexts: command.id === "send-selection" ? ["selection"] : surface.contexts,
          documentUrlPatterns: surface.patterns,
        });
      }
    }
    return items;
  };

  const parseContextMenuId = (menuItemId) => {
    const match = /^(page|ext):(.+)$/.exec(String(menuItemId));
    if (!match) return null;
    const command = WRITING_COMMANDS.find((item) => item.id === match[2]);
    return command ? { surface: match[1], command } : null;
  };

  globalThis.JotItWritingCommands = Object.freeze({
    WRITING_TOOL_STATUS,
    WRITING_COMMANDS,
    writingLabel,
    contextMenuItems,
    parseContextMenuId,
    actionForCommand: (id) => WRITING_COMMANDS.find((item) => item.id === id)?.action || null,
  });
})();
