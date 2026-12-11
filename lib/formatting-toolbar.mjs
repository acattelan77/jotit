// The same formatting controls are used in the workspace and panel.
import { formatKey, labelControl, primaryKey } from "./shortcuts.mjs";

const registryIds = { bold: "format-bold", italic: "format-italic", heading: "format-heading", ul: "format-bullet-list", ol: "format-numbered-list",
  code: "format-inline-code", codeblock: "format-code-block", highlight: "format-highlight", timestamp: "insert-timestamp" };
const controls = [
  ['bold', 'Bold', '<svg class="format-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"> <path d="M6 4h8a4 4 0 0 1 0 8H6z" /> <path d="M6 12h9a4 4 0 0 1 0 8H6z" /> </svg>'],
  ['italic', 'Italic', '<svg class="format-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"> <line x1="19" y1="4" x2="10" y2="4" /> <line x1="14" y1="20" x2="5" y2="20" /> <line x1="15" y1="4" x2="9" y2="20" /> </svg>'],
  ['heading', 'Heading', '<svg class="format-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"> <line x1="6" y1="4" x2="6" y2="20" /> <line x1="18" y1="4" x2="18" y2="20" /> <line x1="6" y1="12" x2="18" y2="12" /> </svg>'],
  ['ul', 'Bullet list', '<svg class="format-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"> <line x1="9" y1="6" x2="21" y2="6" /> <line x1="9" y1="12" x2="21" y2="12" /> <line x1="9" y1="18" x2="21" y2="18" /> <circle cx="4" cy="6" r="1" /> <circle cx="4" cy="12" r="1" /> <circle cx="4" cy="18" r="1" /> </svg>'],
  ['ol', 'Numbered list', '<svg class="format-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"> <line x1="10" y1="6" x2="21" y2="6" /> <line x1="10" y1="12" x2="21" y2="12" /> <line x1="10" y1="18" x2="21" y2="18" /> <path d="M4 6h2v4" /> <path d="M4 10h2" /> <path d="M4 14h2" /> </svg>'],
  ['code', 'Inline code', '<svg class="format-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"> <polyline points="16 18 22 12 16 6" /> <polyline points="8 6 2 12 8 18" /> </svg>'],
  ['codeblock', 'Code block', '<svg class="format-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"> <rect x="3" y="4" width="18" height="16" rx="2" /> <polyline points="9 9 6.5 12 9 15" /> <polyline points="15 9 17.5 12 15 15" /> </svg>'],
  ['highlight', 'Highlight', '<svg class="format-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"> <path d="M14 4l6 6-8.5 8.5H5v-5.5z" /> <line x1="4" y1="21" x2="9" y2="21" /> </svg>'],
  ['timestamp', 'Insert timestamp', '<svg class="format-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"> <circle cx="12" cy="12" r="9" /> <path d="M12 7v5l3 3" /> </svg>'],
];

// Below a width threshold (a container query in lib/editor-surface.css) the
// least-used tools leave the bar for a More menu, so the bar never wraps
// (ADR-0031).
const overflowCommands = new Set(["code", "codeblock", "highlight", "timestamp"]);
const moreIcon = '<svg class="format-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/></svg>';
let menuCount = 0;

function mountMoreMenu(toolbar, format) {
  const wrap = document.createElement("div");
  wrap.className = "formatting-more";
  const more = document.createElement("button");
  const menu = document.createElement("div");
  menu.id = `formattingMenu${++menuCount}`;
  more.type = "button";
  more.className = "formatting-more__button";
  more.title = "More formatting";
  more.setAttribute("aria-label", "More formatting");
  more.setAttribute("aria-haspopup", "menu");
  more.setAttribute("aria-expanded", "false");
  more.setAttribute("aria-controls", menu.id);
  more.innerHTML = moreIcon;
  menu.className = "formatting-menu";
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-label", "More formatting");
  menu.hidden = true;
  const items = controls.filter(([command]) => overflowCommands.has(command)).map(([command, label, icon]) => {
    const item = document.createElement("button");
    item.type = "button";
    item.setAttribute("role", "menuitem");
    item.tabIndex = -1;
    item.dataset.formatMenu = command;
    item.innerHTML = `${icon}<span>${label}</span>`;
    const binding = primaryKey(registryIds[command]);
    if (binding) {
      const kbd = document.createElement("kbd");
      kbd.textContent = formatKey(binding);
      kbd.setAttribute("aria-hidden", "true");
      item.append(kbd);
    }
    labelControl(item, registryIds[command]);
    item.addEventListener("mousedown", event => event.preventDefault());
    item.addEventListener("click", () => { close(false); format(command); });
    return item;
  });
  menu.append(...items);
  wrap.append(more, menu);

  function onOutside(event) { if (!wrap.contains(event.target)) close(false); }
  function open(focusFirst) {
    menu.hidden = false;
    more.setAttribute("aria-expanded", "true");
    document.addEventListener("pointerdown", onOutside, true);
    if (focusFirst) items[0].focus();
  }
  function close(returnFocus) {
    if (menu.hidden) return;
    menu.hidden = true;
    more.setAttribute("aria-expanded", "false");
    document.removeEventListener("pointerdown", onOutside, true);
    if (returnFocus) more.focus();
  }
  more.addEventListener("mousedown", event => event.preventDefault());
  more.addEventListener("click", event => (menu.hidden ? open(event.detail === 0) : close(false)));
  more.addEventListener("keydown", event => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); open(false); (event.key === "ArrowDown" ? items[0] : items.at(-1)).focus(); }
  });
  menu.addEventListener("keydown", event => {
    const index = items.indexOf(document.activeElement);
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(true); }
    else if (event.key === "Tab") close(false);
    else if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
        : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[next].focus();
    }
  });
  return wrap;
}

export function mountFormattingToolbar(toolbar, format) {
  const groups = new Map();
  const buttons = controls.map(([command, label, icon]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.format = command;
    button.title = label;
    button.setAttribute("aria-label", label);
    button.innerHTML = icon;
    if (overflowCommands.has(command)) button.dataset.overflow = "";
    labelControl(button, registryIds[command]);
    button.addEventListener("mousedown", event => event.preventDefault());
    button.addEventListener("click", () => format(command));
    return button;
  });
  const children = [];
  for (const button of buttons) {
    const command = button.dataset.format;
    if (command === "timestamp") { children.push(button); continue; }
    const label = ["bold", "italic", "heading"].includes(command) ? "Text style" : ["ul", "ol"].includes(command) ? "Lists" : "Code and highlighting";
    if (!groups.has(label)) {
      const group = document.createElement("div"); group.className = "formatting-group";
      group.setAttribute("role", "group"); group.setAttribute("aria-label", label);
      if (label === "Code and highlighting") group.dataset.overflow = "";
      groups.set(label, group); children.push(group);
    }
    groups.get(label).append(button);
  }
  children.push(mountMoreMenu(toolbar, format));
  toolbar.replaceChildren(...children);
}
