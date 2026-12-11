// The same formatting controls are used in the workspace and panel.
import { labelControl } from "./shortcuts.mjs";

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

export function mountFormattingToolbar(toolbar, format) {
  const groups = new Map();
  const buttons = controls.map(([command, label, icon]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.format = command;
    button.title = label;
    button.setAttribute("aria-label", label);
    button.innerHTML = icon;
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
      groups.set(label, group); children.push(group);
    }
    groups.get(label).append(button);
  }
  toolbar.replaceChildren(...children);
}
