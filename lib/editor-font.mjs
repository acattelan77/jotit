// Writing font for note text, shared by the side panel and the workspace
// (ADR-0034). Serif (Literata) is the default; Sans and Mono are for notes
// that read better in an interface or code face. Code files in the workspace
// always use the monospace face whatever this is set to.
const STORAGE_KEY = "editorFont";
export const EDITOR_FONTS = [
  { value: "serif", label: "Serif" },
  { value: "sans", label: "Sans serif" },
  { value: "mono", label: "Monospace" },
];
const DEFAULT_FONT = "serif";
const known = value => EDITOR_FONTS.some(font => font.value === value);

export function setEditorFont(value) {
  if (!known(value)) return Promise.resolve();
  return chrome.storage.local.set({ [STORAGE_KEY]: value }).catch(() => {});
}

// Fills a <select> with the fonts and keeps it, the page and storage in step.
export function mountEditorFont(select, requestMeasure = () => {}) {
  select.replaceChildren(...EDITOR_FONTS.map(font => new Option(font.label, font.value)));
  let current = null;
  let changedSinceLoad = false;
  function apply(value) {
    const next = known(value) ? value : DEFAULT_FONT;
    select.value = next;
    if (next === current) return;
    current = next;
    document.documentElement.dataset.editorFont = next;
    requestMeasure();
  }
  apply(DEFAULT_FONT);
  select.addEventListener("change", () => { changedSinceLoad = true; apply(select.value); setEditorFont(select.value); });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !Object.hasOwn(changes, STORAGE_KEY)) return;
    changedSinceLoad = true;
    apply(changes[STORAGE_KEY].newValue);
  });
  chrome.storage.local.get(STORAGE_KEY).then(values => { if (!changedSinceLoad) apply(values[STORAGE_KEY]); }).catch(() => {});
}
