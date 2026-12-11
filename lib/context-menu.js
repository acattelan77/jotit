// Shared selection command/menu data for the classic service worker and modules.
(() => {
  const command = Object.freeze({
    id: "send-selection", label: "Send selection to Jot it!", group: "Edit",
    surfaces: ["page"], keys: [], contextMenu: true, status: "existing",
  });
  const menuId = "send-selection-to-jot-it";
  const contextMenuItems = () => {
    const contexts = ["selection"], documentUrlPatterns = ["http://*/*", "https://*/*", "file:///*"];
    return [
      { id: "page:jot-it", title: "Jot it!", contexts, documentUrlPatterns },
      { id: menuId, parentId: "page:jot-it", title: command.label, contexts, documentUrlPatterns },
    ];
  };
  const isSelectionMenuId = id => id === menuId || id === "page:send-selection";
  globalThis.JotItContextMenu = Object.freeze({ command, contextMenuItems, isSelectionMenuId });
})();
