import { EditorState, Transaction } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { MergeView } from "@codemirror/merge";
import { isolateHistory } from "@codemirror/commands";
import { sourceEditorExtensions, proseTypography } from "./source-editor.mjs";
import { WRITING_MODEL } from "./writing-model-config.mjs";
import { createWritingClient } from "./writing-client.mjs";
import { writingTarget, acceptedWritingChange, preserveWritingEdges, writingReviewWarnings, detectWritingLanguage } from "./writing-proposals.mjs";

// Per-action status from the shared command list (ADR-0031): experimental
// actions carry the label and a caution before review.
const EXPERIMENTAL_HELP = {
  proofread: "Proofread is experimental. Check names, numbers and wording before accepting.",
  reorganize: "Reorganize is experimental. Check that every point kept its heading and meaning.",
  shorten: "Shorten is experimental. It can omit conditions, dates or nuance. Check the original carefully before accepting.",
};
const toolStatus = action => globalThis.JotItWritingCommands?.WRITING_TOOL_STATUS?.[action] || "experimental";
import { writingPreservationIssues } from "./writing-preservation.mjs";

export function createWritingTools({ getContext, client = createWritingClient() }) {
  const $ = id => document.getElementById(id), dialog = $("writingDialog");
  let pendingRun = false, target, proposed, comparison, preservationIssues = [], cached = false, ready = false, busy = false, epoch = 0;
  const status = (text, error = false) => { $("writingStatus").textContent = text; $("writingStatus").classList.toggle("error", error); };
  function controls() {
    $("writingLoad").textContent = ready ? "Model ready" : cached ? "Load cached model" : `Download model · ${(WRITING_MODEL.downloadMB / 1000).toFixed(2)} GB`;
    $("writingLoad").disabled = busy || ready;
    $("writingGenerate").disabled = busy || !ready || !target;
    $("writingAccept").disabled = busy || !proposed || preservationIssues.length > 0;
    $("writingStop").hidden = !busy;
    $("writingUnload").disabled = busy || !ready;
    $("writingRemove").disabled = busy;
    $("writingAction").disabled = $("writingLanguage").disabled = busy;
    $("writingProgress").hidden = !busy;
    dialog.setAttribute("aria-busy", String(busy));
  }
  function discard() {
    proposed = null; preservationIssues = []; comparison?.destroy(); comparison = null;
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
    } catch (error) {
      if (token === epoch && dialog.open) {
        if (command === "generate") discard();
        status(error.message, true);
      }
    }
    finally { if (token === epoch) { busy = false; controls(); } }
  }
  function stop() {
    epoch++; client.stop(); ready = false; busy = false;
    discard(); status("Stopped. Your text is unchanged. Load the cached model to try again."); controls();
  }
  $("writingLoad").onclick = () => {
    discard(); status(cached ? "Loading the local model…" : "Downloading model data. Your text stays on this device…");
    const download = !cached;
    perform("load", { download }, result => { cached = result.cached; ready = result.ready; status("Model ready. Choose an action and generate a suggestion."); }).then(() => {
      if (!ready) { cached = false; controls(); return; }
      if (pendingRun && dialog.open && target) { pendingRun = false; $("writingGenerate").click(); }
    });
  };
  $("writingGenerate").onclick = () => {
    try { capture(); discard(); }
    catch (error) { status(error.message, true); return; }
    status("Generating on this device. Your text is unchanged…");
    perform("generate", { action: $("writingAction").value, language: $("writingLanguage").value, text: target.source }, result => {
      proposed = preserveWritingEdges(target.source, result.text);
      preservationIssues = writingPreservationIssues(target, proposed);
      $("writingWarnings").textContent = [...preservationIssues, ...writingReviewWarnings(target.source, proposed, $("writingLanguage").value)].join(" ");
      $("writingWarnings").hidden = !$("writingWarnings").textContent;
      const extensions = label => [sourceEditorExtensions(label), proseTypography, EditorState.readOnly.of(true), EditorView.editable.of(false), EditorView.lineWrapping];
      $("writingReview").hidden = false;
      comparison = new MergeView({ parent: $("writingComparison"),
        a: { doc: target.source, extensions: extensions("Original passage") },
        b: { doc: proposed, extensions: extensions("Proposed revision") },
        highlightChanges: true, gutter: true,
      });
      $("writingSummary").textContent = `${target.source.length.toLocaleString()} → ${proposed.length.toLocaleString()} characters · ${(result.elapsedMs / 1000).toFixed(1)} seconds`;
      status(preservationIssues.length ? "Acceptance blocked: Markdown content was lost or changed. Reject this proposal or generate a new suggestion." : proposed === target.source ? "The model suggested no changes." : "Review the changes. Accept applies the complete revision; Reject keeps your original text.", preservationIssues.length > 0);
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
  for (const option of $("writingAction").options) {
    const label = option.textContent.replace(/\s*\(experimental\)$/, "");
    option.textContent = toolStatus(option.value) === "experimental" ? `${label} (experimental)` : label;
  }
  const actionHelp = () => {
    const action = $("writingAction").value, experimental = toolStatus(action) === "experimental";
    $("writingActionHelp").textContent = experimental ? EXPERIMENTAL_HELP[action] || "" : "";
    $("writingActionHelp").hidden = !experimental;
  };
  for (const id of ["writingAction", "writingLanguage"]) $(id).onchange = () => { discard(); actionHelp(); status("Generate a new suggestion with these settings."); };
  dialog.addEventListener("close", () => {
    pendingRun = false;
    if (busy) stop(); else epoch++;
    discard(); target = null; getContext().view?.focus();
  });
  window.addEventListener("pagehide", () => client.stop());
  // `action` preselects a tool; `run` (right-click and palette commands)
  // generates straight away when the model is already downloaded.
  return { open({ action, run = false } = {}) {
    if (dialog.open) return;
    discard(); target = null;
    if (action && [...$("writingAction").options].some(option => option.value === action)) $("writingAction").value = action;
    let captured = false;
    try { capture(); captured = true; $("writingLanguage").value = detectWritingLanguage(target.source); status("Choose an action and language. Suggestions are never applied automatically."); }
    catch (error) { status(error.message); }
    $("writingModel").textContent = WRITING_MODEL.label;
    dialog.showModal(); actionHelp(); controls();
    pendingRun = run && captured;
    const runNow = () => {
      if (!pendingRun || !dialog.open || busy) return;
      if (ready) { pendingRun = false; $("writingGenerate").click(); }
      else if (cached) $("writingLoad").click(); // generates once loaded
      else pendingRun = false; // first use: the person chooses to download
    };
    // Cache lookup has no download and does not initialize a GPU model. The
    // model may already be loaded for the side panel: the offscreen document
    // shares one instance.
    if (ready) runNow();
    else perform("status", {}, result => { cached = result.cached; ready = Boolean(result.ready); }).then(runNow);
  } };
}
