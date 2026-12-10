import { initializeMenus } from "../lib/editor-menus.mjs";

// Small, local outline icons. No font, external asset or runtime dependency.
const paths = {
  search: ["m21 21-4.5-4.5", "M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0"],
  command: ["M9 7V5a2 2 0 1 0-2 2h10a2 2 0 1 0-2-2v14a2 2 0 1 0 2-2H7a2 2 0 1 0 2 2V7"],
  notes: ["M5 3h12l3 3v15H5z", "M8 3v18M12 9h5m-5 4h5m-5 4h3"],
  library: ["M3 4h18v4H3z", "M5 8v12h14V8M10 12h4"],
  preview: ["M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z", "M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0"],
  record: ["M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0"],
  filePlus: ["M14 2H5v20h14V7z", "M14 2v5h5M8 14h8m-4-4v8"],
  file: ["M14 2H5v20h14V7z", "M14 2v5h5M8 12h8m-8 4h6"],
  folder: ["M3 7V4h6l2 3h10v13H3z", "M3 10h18"],
  history: ["M3 11a9 9 0 1 1 2.6 7.4", "M3 4v7h7m2-4v5l3 2"],
  save: ["m3 3 15 0 3 3v15H3z", "M7 3v6h10V3M7 21v-8h10v8"],
  saveAs: ["M10 21H3V3h15l3 3v4M7 3v6h10V3", "m14 21 7-7-3-3-7 7-1 4z"],
  restore: ["M3 10a9 9 0 1 1 2 8", "M3 3v7h7m2-4v6l4 2"],
  line: ["M9 5h12M9 12h12M9 19h12M3 8l3 4-3 4"],
  bookmark: ["M6 3h12v19l-6-4-6 4z"],
  bookmarks: ["M5 6h12v16l-6-4-6 4z", "M9 2h12v16"],
  notePlus: ["M13 3H4v18h16v-9M9 14h6m-6 3h3", "M19 2v6m-3-3h6"],
  split: ["M3 4h18v16H3z", "M12 4v16"],
  compare: ["M3 3h7v18H3zM14 3h7v18h-7z", "M6 8h1m-1 4h1m-1 4h1m10-8h1m-1 8h1"],
  wrap: ["M3 6h18M3 11h14a4 4 0 0 1 0 8h-4", "m16 16-3 3 3 3M3 16h5"],
  refresh: ["M20 7a9 9 0 0 0-15-2L2 8m0-5v5h5", "M4 17a9 9 0 0 0 15 2l3-3m0 5v-5h-5"],
  chevron: ["m8 10 4 4 4-4"],
  close: ["m6 6 12 12M6 18 18 6"],
  wand: ["m4 20 12-12 3 3L7 23zM13 11l3 3M5 3v4M3 5h4m12-4v4m-2-2h4M22 18v4m-2-2h4"],
};

export function createIcon(name) {
  const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
  svg.classList.add("ui-icon");
  for (const [key, value] of Object.entries({ viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "1.8", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false" })) svg.setAttribute(key, value);
  for (const d of paths[name] || paths.file) {
    const path = document.createElementNS(ns, "path"); path.setAttribute("d", d); svg.append(path);
  }
  return svg;
}

export function revealActiveTab() {
  const tabs = document.getElementById("tabs"), active = tabs.querySelector('[aria-selected="true"]')?.closest(".document-tab");
  if (!active) return;
  const bounds = tabs.getBoundingClientRect(), selected = active.getBoundingClientRect();
  if (selected.left < bounds.left) tabs.scrollLeft += selected.left - bounds.left;
  else if (selected.right > bounds.right) tabs.scrollLeft += selected.right - bounds.right;
}

export function initializeInterface() {
  for (const element of document.querySelectorAll("[data-icon]")) element.prepend(createIcon(element.dataset.icon));
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  for (const key of document.querySelectorAll("[data-shortcut]")) key.textContent = `${mac ? "⌘" : "Ctrl"} ${key.dataset.shortcut}`;
  initializeMenus();
  const proxies = [...document.querySelectorAll("[data-command]")];
  for (const proxy of proxies) proxy.onclick = () => document.getElementById(proxy.dataset.command)?.click();
  function syncCommands() {
    for (const proxy of proxies) {
      const target = document.getElementById(proxy.dataset.command);
      if (proxy.disabled !== target.disabled) proxy.disabled = target.disabled;
      const pressed = target.getAttribute("aria-pressed");
      if (pressed !== null && proxy.getAttribute("aria-pressed") !== pressed) proxy.setAttribute("aria-pressed", pressed);
    }
  }
  syncCommands();
  new MutationObserver(syncCommands).observe(document.getElementById("workspace"), { subtree: true, attributes: true, attributeFilter: ["disabled", "aria-pressed"] });
  const workspace = document.getElementById("workspace"), sidebar = document.getElementById("folderSidebar"), explorer = document.getElementById("toggleExplorer");
  const syncExplorer = () => explorer.setAttribute("aria-pressed", String(!sidebar.hidden && !workspace.classList.contains("explorer-collapsed")));
  explorer.onclick = () => {
    if (sidebar.hidden) document.getElementById("openFolder").click();
    else { workspace.classList.toggle("explorer-collapsed"); syncExplorer(); }
  };
  new MutationObserver(() => { workspace.classList.remove("explorer-collapsed"); syncExplorer(); }).observe(sidebar, { attributes: true, attributeFilter: ["hidden"] });
  syncExplorer();
  new ResizeObserver(revealActiveTab).observe(document.getElementById("tabs"));
}
