// Design-system list rows that replace native <select size> list boxes in the
// editor's Projects, Snippets and Macros dialogs (ADR-0035). The element keeps
// a select-like surface so callers barely change: `value`, `options`,
// `setOptions(Option[])` and a bubbling `change` event when the user picks a
// row. Keyboard: Up/Down, Home/End and type-ahead move the selection; the list
// is one tab stop and uses aria-activedescendant.
let listCount = 0;

export function mountListBox(element) {
  const prefix = element.id || `listBox${++listCount}`;
  let rows = [];
  let current = "";
  let typed = "", typedAt = 0;
  element.setAttribute("role", "listbox");
  element.tabIndex = 0;
  element.classList.add("ds-list");

  function paint() {
    for (const row of rows) {
      const selected = row.dataset.value === current;
      row.setAttribute("aria-selected", String(selected));
      if (selected) {
        element.setAttribute("aria-activedescendant", row.id);
        row.scrollIntoView?.({ block: "nearest" });
      }
    }
    if (!rows.some(row => row.dataset.value === current)) element.removeAttribute("aria-activedescendant");
  }
  function pick(value) {
    if (value === undefined || value === current) return;
    current = value;
    paint();
    element.dispatchEvent(new Event("change", { bubbles: true }));
  }
  Object.defineProperty(element, "value", {
    configurable: true,
    get: () => current,
    set: value => { current = String(value ?? ""); paint(); },
  });
  Object.defineProperty(element, "options", { configurable: true, get: () => rows.map(row => ({ value: row.dataset.value, text: row.textContent })) });
  element.setOptions = options => {
    rows = options.map((option, index) => {
      const row = document.createElement("div");
      row.id = `${prefix}-option-${index}`;
      row.className = "ds-list__row";
      row.setAttribute("role", "option");
      row.dataset.value = option.value;
      row.textContent = option.text ?? option.label;
      row.addEventListener("click", () => { element.focus(); pick(option.value); });
      return row;
    });
    element.replaceChildren(...rows);
    if (!rows.some(row => row.dataset.value === current)) current = rows[0]?.dataset.value ?? "";
    paint();
  };
  element.addEventListener("keydown", event => {
    if (!rows.length || event.altKey || event.ctrlKey || event.metaKey) return;
    const index = rows.findIndex(row => row.dataset.value === current);
    let next = null;
    if (event.key === "ArrowDown") next = Math.min(rows.length - 1, index + 1);
    else if (event.key === "ArrowUp") next = Math.max(0, index - 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = rows.length - 1;
    else if (event.key.length === 1 && /\S/.test(event.key)) {
      const now = Date.now();
      typed = now - typedAt > 700 ? event.key.toLowerCase() : typed + event.key.toLowerCase();
      typedAt = now;
      const start = typed.length === 1 ? index + 1 : index;
      const ordered = [...rows.slice(start), ...rows.slice(0, start)];
      const match = ordered.find(row => row.textContent.toLowerCase().startsWith(typed));
      if (match) next = rows.indexOf(match);
    }
    if (next === null) return;
    event.preventDefault();
    pick(rows[next].dataset.value);
  });
  return element;
}
