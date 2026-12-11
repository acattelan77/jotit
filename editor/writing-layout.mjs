// Workspace-only presentation preference; note/recovery/file contents are untouched.
import { WRITING_WIDTH_PRESETS } from "../lib/shortcuts.mjs";
export { WRITING_WIDTH_PRESETS };
export const DEFAULT_WRITING_WIDTH = 816;
export const MIN_WRITING_WIDTH = 480;
export const MAX_WRITING_WIDTH = 1200;
export function normalizeWritingWidth(value) {
  if (value === "full") return value;
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(MIN_WRITING_WIDTH, Math.min(MAX_WRITING_WIDTH, Math.round(value / 8) * 8)) : DEFAULT_WRITING_WIDTH;
}
export function widthFromPointer(x, center, side, available) {
  const maximum = Math.max(MIN_WRITING_WIDTH, Math.floor(Math.min(MAX_WRITING_WIDTH, available) / 8) * 8);
  return normalizeWritingWidth(Math.min(maximum, 2 * (side === "left" ? center - x : x - center)));
}

export function mountWritingLayout({ onChange = () => {}, onError = () => {} } = {}) {
  const key = "editorWritingWidth", dialog = document.getElementById("writingWidthDialog");
  const preset = document.getElementById("writingWidthPreset"), range = document.getElementById("writingWidthRange");
  const output = document.getElementById("writingWidthValue"), openButton = document.getElementById("writingWidth");
  const style = document.createElement("style"); style.nonce = "jotit-codemirror";
  style.textContent = ":root{--writing-page-width:816px}"; document.head.append(style);
  const rule = style.sheet.cssRules[0].style;
  // CSSOM keeps measured sticky chrome offsets responsive without inline styles.
  const chromeElements = [[".workspace-header", "--workspace-header-height"], [".document-controls", "--document-controls-height"], [".workspace-footer", "--workspace-footer-height"]];
  const measureChrome = () => {
    for (const [selector, name] of chromeElements) rule.setProperty(name, `${document.querySelector(selector).getBoundingClientRect().height}px`);
  };
  const chromeObserver = new ResizeObserver(measureChrome);
  chromeElements.forEach(([selector]) => chromeObserver.observe(document.querySelector(selector)));
  measureChrome();
  let value = DEFAULT_WRITING_WIDTH, touched = false, writes = Promise.resolve(), pending = 0, drag = null;
  const availableWidth = ruler => {
    const css = getComputedStyle(ruler);
    return ruler.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
  };
  const rulers = [...document.querySelectorAll(".writing-ruler")].map(ruler => {
    const track = document.createElement("div"); track.className = "writing-ruler-track";
    const label = document.createElement("button"); label.type = "button"; label.className = "writing-width-label";
    label.onclick = () => openButton.click();
    const handles = ["left", "right"].map(side => {
      const handle = document.createElement("button"); handle.type = "button";
      handle.className = `writing-width-handle writing-width-handle--${side}`;
      handle.setAttribute("role", "slider"); handle.setAttribute("aria-orientation", "horizontal");
      handle.setAttribute("aria-label", `Writing width, ${side} edge`);
      handle.setAttribute("aria-controls", ruler.nextElementSibling.id);
      handle.setAttribute("aria-valuemin", String(MIN_WRITING_WIDTH));
      handle.setAttribute("aria-valuemax", String(MAX_WRITING_WIDTH));
      handle.title = "Drag to resize writing width. Arrow keys adjust; Enter resets.";
      handle.addEventListener("pointerdown", event => {
        if (event.button !== 0 || !event.isPrimary || handle.disabled) return;
        event.preventDefault(); handle.focus();
        drag = { id: event.pointerId, handle, ruler, side, previous: value };
        handle.setPointerCapture(event.pointerId); ruler.classList.add("is-resizing");
      });
      handle.addEventListener("pointermove", event => {
        if (!drag || drag.handle !== handle || drag.id !== event.pointerId) return;
        const rect = ruler.getBoundingClientRect();
        touched = true; apply(widthFromPointer(event.clientX, rect.left + rect.width / 2, side, availableWidth(ruler)));
      });
      handle.addEventListener("pointerup", () => finish());
      handle.addEventListener("pointercancel", () => finish(true));
      handle.addEventListener("lostpointercapture", () => finish());
      handle.addEventListener("dblclick", () => set(DEFAULT_WRITING_WIDTH));
      handle.addEventListener("keydown", event => {
        let next = value === "full" ? DEFAULT_WRITING_WIDTH : value;
        if (event.key === "ArrowLeft" || event.key === "ArrowDown") next -= event.shiftKey ? 80 : 8;
        else if (event.key === "ArrowRight" || event.key === "ArrowUp") next += event.shiftKey ? 80 : 8;
        else if (event.key === "Home") next = MIN_WRITING_WIDTH;
        else if (event.key === "End") next = MAX_WRITING_WIDTH;
        else if (event.key === "Enter") next = DEFAULT_WRITING_WIDTH;
        else return;
        event.preventDefault(); set(next);
      });
      return handle;
    });
    track.append(handles[0], label, handles[1]); ruler.append(track);
    return { ruler, label, handles };
  });
  function render() {
    document.documentElement.dataset.writingWidth = value === "full" ? "full" : "page";
    rule.setProperty("--writing-page-width", `${value === "full" ? DEFAULT_WRITING_WIDTH : value}px`);
    preset.value = String(WRITING_WIDTH_PRESETS.find(item => item.value === value)?.value ?? "custom");
    range.disabled = value === "full"; range.value = String(value === "full" ? DEFAULT_WRITING_WIDTH : value);
    output.textContent = value === "full" ? "Full width" : `${value} px`;
    for (const { ruler, label, handles } of rulers) {
      label.textContent = `${value === "full" ? "Full width" : `${value} px`} ▾`;
      label.setAttribute("aria-label", `Writing width: ${value === "full" ? "Full width" : `${value} pixels`}. Change writing width`);
      const available = availableWidth(ruler), fitted = value !== "full" && value > available;
      for (const handle of handles) {
        handle.hidden = value === "full" || available < MIN_WRITING_WIDTH;
        handle.setAttribute("aria-valuenow", String(value === "full" ? DEFAULT_WRITING_WIDTH : value));
        handle.setAttribute("aria-valuetext", `${value} pixels${fitted ? ", fitted to this pane" : ""}`);
      }
    }
  }
  function apply(next) {
    const previous = value; value = normalizeWritingWidth(next); render();
    if (previous !== value) onChange(value);
  }
  function persist() {
    const snapshot = value; pending++;
    writes = writes.then(() => chrome.storage.local.set({ [key]: snapshot }))
      .catch(error => onError(`Couldn't remember writing width: ${error.message}`))
      .finally(() => { pending--; });
  }
  function set(next) { touched = true; apply(next); persist(); }
  function finish(cancel = false) {
    if (!drag) return;
    const { handle, ruler, id, previous } = drag; drag = null;
    ruler.classList.remove("is-resizing");
    if (handle.hasPointerCapture(id)) handle.releasePointerCapture(id);
    if (cancel) apply(previous);
    else if (previous !== value) persist();
  }
  preset.replaceChildren(...WRITING_WIDTH_PRESETS.map(item => new Option(item.label, String(item.value))), new Option("Custom", "custom"));
  preset.onchange = () => {
    if (preset.value === "custom") {
      if (value === "full") set(DEFAULT_WRITING_WIDTH);
      range.focus();
    } else set(preset.value === "full" ? "full" : Number(preset.value));
  };
  range.oninput = () => { touched = true; apply(Number(range.value)); };
  range.onchange = persist;
  openButton.onclick = () => { render(); dialog.showModal(); };
  document.getElementById("writingWidthReset").onclick = () => set(DEFAULT_WRITING_WIDTH);
  document.getElementById("writingWidthDone").onclick = () => dialog.close();
  dialog.addEventListener("close", () => { if (touched) persist(); });
  window.addEventListener("blur", () => finish());
  const observer = new ResizeObserver(render); rulers.forEach(({ ruler }) => observer.observe(ruler));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !Object.hasOwn(changes, key) || pending) return;
    touched = true; apply(changes[key].newValue);
  });
  render();
  chrome.storage.local.get(key).then(values => { if (!touched) apply(values[key]); }).catch(() => {});
  return { get value() { return value; }, set };
}
