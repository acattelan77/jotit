import { rankItems } from "./navigation.mjs";

export function createPalette({ onError, restoreFocus }) {
  const dialog = document.getElementById("navigationDialog"), input = document.getElementById("navigationQuery");
  const list = document.getElementById("navigationResults"), status = document.getElementById("navigationStatus");
  let items = [], filtered = [], selected = 0, token = 0, cancel = () => {}, running = false, hint = "", active = false;
  function finish() {
    if (!active) return;
    active = false; token++; const previous = cancel; cancel = () => {}; previous(); restoreFocus();
  }
  function render() {
    filtered = rankItems(items, input.value);
    selected = Math.min(selected, Math.max(0, filtered.length - 1));
    list.replaceChildren(...filtered.map((item, index) => {
      const option = document.createElement("button"), label = document.createElement("span"), detail = document.createElement("small");
      option.type = "button"; option.role = "option"; option.id = `navigation-option-${index}`; option.tabIndex = -1;
      option.setAttribute("aria-selected", String(index === selected));
      label.textContent = item.label; detail.textContent = item.detail || "";
      if (item.shortcut) { const key = document.createElement("kbd"); key.textContent = item.shortcut; option.append(key); }
      option.append(label, detail); option.onclick = () => execute(index);
      return option;
    }));
    input.setAttribute("aria-activedescendant", filtered.length ? `navigation-option-${selected}` : "");
    status.textContent = `${filtered.length ? `${filtered.length} result${filtered.length === 1 ? "" : "s"}${filtered.length === 80 ? " · Type more to narrow" : ""}` : "No matching results"}${hint ? ` · ${hint}` : ""}`;
  }
  function execute(index) {
    if (running || !filtered[index]) return;
    const action = filtered[index].run;
    // Close synchronously, then invoke the command in the original click/key
    // activation so file/folder pickers can still request user permission.
    dialog.close(); finish();
    running = true;
    try { Promise.resolve(action()).catch(onError).finally(() => { running = false; }); }
    catch (error) { running = false; onError(error); }
  }
  function close() { dialog.close(); finish(); }
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener("close", () => { if (!dialog.open) finish(); });
  document.getElementById("closeNavigation").onclick = close;
  input.addEventListener("input", () => { selected = 0; render(); });
  input.addEventListener("keydown", event => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      selected = filtered.length ? (selected + (event.key === "ArrowDown" ? 1 : -1) + filtered.length) % filtered.length : 0;
      render(); document.getElementById(`navigation-option-${selected}`)?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") { event.preventDefault(); execute(selected); }
  });
  return {
    open({ title, initial = [], placeholder = "Type to filter…", load, onCancel = () => {}, emptyHint = "" }) {
      if (dialog.open || active) { dialog.close(); finish(); }
      const request = ++token;
      active = true;
      cancel = onCancel; items = initial; selected = 0; input.value = ""; input.placeholder = placeholder;
      document.getElementById("navigationTitle").textContent = title;
      hint = load ? "Loading…" : emptyHint;
      dialog.showModal(); render(); input.focus();
      if (load) Promise.resolve().then(() => {
        if (request !== token || !dialog.open) throw new DOMException("Palette closed.", "AbortError");
        return load();
      }).then(result => {
        if (request !== token || !dialog.open) return;
        items = [...initial, ...result.items]; hint = result.hint || ""; render();
      }).catch(error => {
        if (request !== token || !dialog.open || error.name === "AbortError") return;
        hint = error.message; render();
      });
    },
  };
}
