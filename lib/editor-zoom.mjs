const STORAGE_KEY = "editorTextZoom";
const LEVELS = [75, 90, 100, 110, 125, 150, 175, 200];
const DEFAULT_LEVEL = 100;

function zoomButton(text, label) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.title = label;
  button.setAttribute("aria-label", label);
  return button;
}

export function mountEditorZoom(container, requestMeasure) {
  const decrease = zoomButton("−", "Zoom out text");
  const reset = zoomButton("100%", "Reset text zoom to 100%");
  const increase = zoomButton("+", "Zoom in text");
  reset.className = "editor-zoom__reset";
  container.replaceChildren(decrease, reset, increase);
  let level = DEFAULT_LEVEL;
  let changedSinceLoad = false;

  function apply(value) {
    const next = LEVELS.includes(value) ? value : DEFAULT_LEVEL;
    if (next !== level) {
      level = next;
      document.documentElement.dataset.editorZoom = String(level);
      requestMeasure();
    }
    reset.textContent = `${level}%`;
    reset.setAttribute("aria-label", `Reset text zoom to 100% (currently ${level}%)`);
    decrease.setAttribute("aria-disabled", String(level === LEVELS[0]));
    increase.setAttribute("aria-disabled", String(level === LEVELS.at(-1)));
  }

  function setLevel(next) {
    if (!LEVELS.includes(next) || next === level) return;
    changedSinceLoad = true;
    apply(next);
    chrome.storage.local.set({ [STORAGE_KEY]: next }).catch(() => {});
  }

  decrease.addEventListener("click", () => setLevel(LEVELS[LEVELS.indexOf(level) - 1]));
  increase.addEventListener("click", () => setLevel(LEVELS[LEVELS.indexOf(level) + 1]));
  reset.addEventListener("click", () => setLevel(DEFAULT_LEVEL));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !Object.hasOwn(changes, STORAGE_KEY)) return;
    changedSinceLoad = true;
    apply(changes[STORAGE_KEY].newValue);
  });
  chrome.storage.local.get(STORAGE_KEY).then(values => {
    if (!changedSinceLoad) apply(values[STORAGE_KEY]);
  }).catch(() => {});
}
