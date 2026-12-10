import { EditorState, Transaction } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { MergeView } from "@codemirror/merge";
import { isolateHistory } from "@codemirror/commands";
import { sourceEditorExtensions, proseTypography } from "./source-editor.mjs";
import { GEMMA } from "./gemma-config.mjs";
import { createGemmaClient } from "./gemma-client.mjs";
import { writingTarget, acceptedWritingChange, preserveWritingEdges, writingReviewWarnings } from "./writing-proposals.mjs";

export function createWritingTools({ getContext, client = createGemmaClient() }) {
  const $ = id => document.getElementById(id), dialog = $("writingDialog");
  let target, proposed, comparison, cached = false, ready = false, busy = false, epoch = 0;
  const status = (text, error = false) => { $("writingStatus").textContent = text; $("writingStatus").classList.toggle("error", error); };
  function controls() {
    $("writingLoad").textContent = ready ? "Model ready" : cached ? "Load cached model" : "Download model · 601 MB";
    $("writingLoad").disabled = busy || ready;
    $("writingGenerate").disabled = busy || !ready || !target;
    $("writingAccept").disabled = busy || !proposed;
    $("writingStop").hidden = !busy;
    $("writingUnload").disabled = busy || !ready;
    $("writingRemove").disabled = busy;
    $("writingAction").disabled = $("writingLanguage").disabled = busy;
    $("writingProgress").hidden = !busy;
    dialog.setAttribute("aria-busy", String(busy));
  }
  function discard() {
    proposed = null; comparison?.destroy(); comparison = null;
    $("writingComparison").replaceChildren(); $("writingReview").hidden = true;
    controls();
  }
  function capture() {
    const { id, view, language, editable } = getContext();
    if (!editable) throw new Error("Finish the current file operation first.");
    if (!["markdown", "text"].includes(language)) throw new Error("Writing tools work with Markdown and plain text documents.");
    target = writingTarget(id, view.state.doc.toString(), view.state.selection.ranges);
    $("writingScope").textContent = `${target.scope} · ${target.source.length.toLocaleString()} characters · English and Italian prototype`;
  }
  async function perform(command, payload, onComplete) {
    const token = ++epoch; busy = true; controls();
    $("writingProgress").removeAttribute("value");
    try {
      const result = await client.request(command, payload, progress => {
        if (token !== epoch) return;
        $("writingProgress").value = Math.max(0, Math.min(1, progress.progress));
        status(progress.text);
      });
      if (token === epoch && dialog.open) onComplete(result);
    } catch (error) { if (token === epoch && dialog.open) status(error.message, true); }
    finally { if (token === epoch) { busy = false; controls(); } }
  }
  function stop() {
    epoch++; client.stop(); ready = false; busy = false;
    discard(); status("Stopped. Your text is unchanged. Load the cached model to try again."); controls();
  }
  $("writingLoad").onclick = () => {
    discard(); status(cached ? "Loading the local model…" : "Downloading model data. Your text stays on this device…");
    const download = !cached;
    perform("load", { download }, result => { cached = result.cached; ready = result.ready; status("Model ready. Choose an action and generate a suggestion."); }).then(() => { if (!ready) { cached = false; controls(); } });
  };
  $("writingGenerate").onclick = () => {
    try { capture(); discard(); }
    catch (error) { status(error.message, true); return; }
    status("Generating on this device. Your text is unchanged…");
    perform("generate", { action: $("writingAction").value, language: $("writingLanguage").value, text: target.source }, result => {
      proposed = preserveWritingEdges(target.source, result.text);
      $("writingWarnings").textContent = writingReviewWarnings(target.source, proposed, $("writingLanguage").value).join(" ");
      $("writingWarnings").hidden = !$("writingWarnings").textContent;
      const extensions = label => [sourceEditorExtensions(label), proseTypography, EditorState.readOnly.of(true), EditorView.editable.of(false), EditorView.lineWrapping];
      $("writingReview").hidden = false;
      comparison = new MergeView({ parent: $("writingComparison"),
        a: { doc: target.source, extensions: extensions("Original passage") },
        b: { doc: proposed, extensions: extensions("Proposed revision") },
        highlightChanges: true, gutter: true,
      });
      $("writingSummary").textContent = `${target.source.length.toLocaleString()} → ${proposed.length.toLocaleString()} characters · ${(result.elapsedMs / 1000).toFixed(1)} seconds`;
      status(proposed === target.source ? "The model suggested no changes." : "Review the changes. Accept applies the complete revision; Reject keeps your original text.");
      if (proposed === target.source) proposed = null;
    });
  };
  $("writingAccept").onclick = () => {
    try {
      const { id, view, editable } = getContext();
      if (!editable) throw new Error("Finish the current file operation first.");
      const change = acceptedWritingChange(target, id, view.state.doc.toString(), proposed);
      view.dispatch({ changes: change, selection: { anchor: change.from + change.insert.length },
        annotations: [isolateHistory.of("full"), Transaction.userEvent.of("input.writing")] });
      dialog.close(); view.focus();
    } catch (error) { proposed = null; status(error.message, true); controls(); }
  };
  $("writingReject").onclick = () => dialog.close();
  $("writingStop").onclick = stop;
  $("writingUnload").onclick = () => { client.stop(); ready = false; status("Model unloaded from memory. Downloaded data is kept on this device."); controls(); };
  $("writingRemove").onclick = () => {
    discard(); client.stop(); ready = false; status("Removing downloaded model data…");
    perform("remove", {}, result => { cached = result.cached; status("Downloaded model data removed. Your notes are unchanged."); });
  };
  for (const id of ["writingAction", "writingLanguage"]) $(id).onchange = () => { discard(); status("Generate a new suggestion with these settings."); };
  dialog.addEventListener("close", () => {
    if (busy) stop(); else epoch++;
    discard(); target = null; getContext().view?.focus();
  });
  window.addEventListener("pagehide", () => client.stop());
  return { open() {
    if (dialog.open) return;
    discard(); target = null;
    try { capture(); status("Choose an action and language. Suggestions are never applied automatically."); }
    catch (error) { status(error.message, true); }
    $("writingModel").textContent = GEMMA.label;
    dialog.showModal(); controls();
    // Cache lookup has no download and does not initialize a GPU model.
    if (!ready) perform("status", {}, result => { cached = result.cached; });
  } };
}
