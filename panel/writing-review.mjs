// Compact writing review in the side panel (ADR-0030). Runs Proofread,
// Reorganize or Shorten through the shared offscreen model, shows a word
// diff, and never changes text without an explicit Accept.
//
// Two origins:
// * "note": the note selection, or the whole note. Accept replaces it as one
//   undo step, refused if the note changed or Markdown links/code were lost.
// * "page": plain selection text Chrome passed from a web page. Review and
//   copy only: Copy or Add to note. Nothing is written back to the page.
import {
  createWritingClient,
  WRITING_MODEL,
  writingTarget,
  acceptedWritingChange,
  preserveWritingEdges,
  writingReviewWarnings,
  writingPreservationIssues,
  detectWritingLanguage,
  wordDiff,
} from "../editor/dist/note-editor.js";

const ACTION_TITLES = { proofread: "Proofread", reorganize: "Reorganize", shorten: "Shorten" };
const EXPERIMENTAL_HELP = {
  proofread: "Proofread is experimental. Check names, numbers and wording before you accept.",
  reorganize: "Reorganize is experimental. Check that every point kept its heading and meaning.",
  shorten: "Shorten is experimental. It can drop conditions, dates or nuance. Compare with the original before you accept.",
};
const NOTE_TARGET_ID = "panel-note";

export function writingToolStatus(action) {
  return globalThis.JotItWritingCommands?.WRITING_TOOL_STATUS?.[action] || "experimental";
}

export function createWritingReview({ noteEditor, addToNote, notify = () => {}, client = createWritingClient() }) {
  const $ = (id) => document.getElementById(id);
  const dialog = $("writingReviewDialog");
  let request = null, target = null, proposed = null, issues = [], busy = false, cached = false, ready = false, epoch = 0;

  const status = (text, error = false) => {
    $("writingReviewStatus").textContent = text;
    $("writingReviewStatus").classList.toggle("error", error);
  };
  const controls = () => {
    const isNote = request?.origin === "note";
    $("writingReviewDownloadBlock").hidden = busy || cached || ready;
    $("writingReviewProgress").hidden = !busy;
    $("writingReviewLanguage").disabled = busy;
    $("writingReviewAccept").hidden = !isNote;
    $("writingReviewAccept").disabled = busy || !proposed || issues.length > 0;
    $("writingReviewCopy").hidden = isNote;
    $("writingReviewAddToNote").hidden = isNote;
    $("writingReviewCopy").disabled = $("writingReviewAddToNote").disabled = busy || !proposed;
    $("writingReviewClose").textContent = busy ? "Stop" : isNote && proposed ? "Reject" : "Close";
    dialog.setAttribute("aria-busy", String(busy));
  };
  const clearProposal = () => {
    proposed = null; issues = [];
    $("writingReviewDiff").replaceChildren();
    $("writingReviewDiff").hidden = true;
    $("writingReviewChangesToggle").hidden = true;
    $("writingReviewWarnings").hidden = true;
    $("writingReviewSummary").textContent = "";
  };

  async function perform(command, payload) {
    const token = ++epoch;
    busy = true; controls();
    $("writingReviewProgress").removeAttribute("value");
    try {
      const result = await client.request(command, payload, (progress) => {
        if (token !== epoch) return;
        $("writingReviewProgress").value = Math.max(0, Math.min(1, progress.progress));
        status(progress.text);
      });
      return token === epoch ? result : null;
    } finally {
      if (token === epoch) { busy = false; controls(); }
    }
  }

  // Proofread shows changes by default; Reorganize and Shorten rewrite most
  // words, so they show the clean suggestion with changes one click away.
  function renderDiff() {
    const container = $("writingReviewDiff");
    $("writingReviewChangesToggle").hidden = false;
    if (!$("writingReviewShowChanges").checked) {
      container.textContent = proposed;
      container.hidden = false;
      return;
    }
    const runs = wordDiff(target.source, proposed);
    container.replaceChildren(...runs.map(({ type, text }) => {
      if (type === "same") return document.createTextNode(text);
      const element = document.createElement(type === "added" ? "ins" : "del");
      element.textContent = text;
      return element;
    }));
    container.hidden = false;
  }

  async function generate() {
    clearProposal();
    const language = $("writingReviewLanguage").value;
    try {
      if (!ready) {
        status("Loading the local model…");
        const loaded = await perform("load", { download: !cached });
        if (!loaded) return;
        cached = loaded.cached; ready = loaded.ready;
      }
      status("Generating on this device. Your text is unchanged…");
      const result = await perform("generate", { action: request.action, language, text: target.source });
      if (!result) return;
      proposed = preserveWritingEdges(target.source, result.text);
      issues = writingPreservationIssues(target, proposed);
      const warnings = [...issues, ...writingReviewWarnings(target.source, proposed, language)];
      $("writingReviewWarnings").textContent = warnings.join(" ");
      $("writingReviewWarnings").hidden = !warnings.length;
      renderDiff();
      $("writingReviewSummary").textContent = `${target.source.length.toLocaleString()} → ${proposed.length.toLocaleString()} characters · ${(result.elapsedMs / 1000).toFixed(1)} seconds`;
      if (proposed === target.source) {
        proposed = null;
        status("The model suggested no changes.");
      } else if (issues.length) {
        status("Accept is blocked: Markdown links or code were lost or changed. Reject, or switch language to try again.", true);
      } else if (request.origin === "note") {
        status("Review the changes. Accept replaces the text as one undo step.");
      } else {
        status("Review the suggestion. Copy it, or add it to your note. The page is not changed.");
      }
    } catch (error) {
      if (/WebGPU|shader-f16/.test(error.message)) ready = false;
      if (/not available locally|Download model/.test(error.message)) { cached = false; ready = false; }
      clearProposal();
      status(error.message, true);
    } finally {
      controls();
    }
  }

  async function start() {
    status("Checking the local model…");
    try {
      const state = await perform("status", {});
      if (!state) return;
      cached = Boolean(state.cached); ready = Boolean(state.ready);
    } catch (error) {
      status(error.message, true); return;
    }
    if (!cached && !ready) {
      status("Download the model once to use writing tools. Your text stays on this device.");
      controls();
      return;
    }
    await generate();
  }

  function stop() {
    epoch++; client.stop();
    busy = false; ready = false;
    clearProposal();
    status("Stopped. Your text is unchanged.");
    controls();
  }

  $("writingReviewDownload").addEventListener("click", () => { void generate(); });
  $("writingReviewShowChanges").addEventListener("change", () => { if (proposed && target) renderDiff(); });
  $("writingReviewLanguage").addEventListener("change", () => { if (request) void generate(); });
  $("writingReviewClose").addEventListener("click", () => { if (busy) stop(); else dialog.close(); });
  $("writingReviewAccept").addEventListener("click", () => {
    try {
      const change = acceptedWritingChange(target, NOTE_TARGET_ID, noteEditor.text, proposed);
      noteEditor.replaceRange(change);
      dialog.close();
      notify("Suggestion applied. Undo restores your text.");
    } catch (error) {
      proposed = null; controls();
      status(error.message, true);
    }
  });
  $("writingReviewCopy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(proposed);
      status("Copied. The page is not changed.");
    } catch (error) {
      status("Couldn't copy. Select the suggestion and copy it manually.", true);
    }
  });
  $("writingReviewAddToNote").addEventListener("click", () => {
    addToNote(proposed, request.url || "", request.title || "");
    dialog.close();
    notify("Suggestion added to your note.");
  });
  dialog.addEventListener("close", () => {
    if (busy) stop(); else epoch++;
    request = null; target = null; clearProposal();
  });
  dialog.addEventListener("cancel", (event) => { if (busy) { event.preventDefault(); stop(); } });

  return {
    get isOpen() { return dialog.open; },
    /** origin "note": uses the note selection, or the whole note. origin "page": uses `text`. */
    open({ action, origin = "note", text = "", url = "", title = "" }) {
      if (!ACTION_TITLES[action]) return false;
      if (dialog.open) dialog.close();
      try {
        target = origin === "note"
          ? writingTarget(NOTE_TARGET_ID, noteEditor.text, noteEditor.selectionRanges)
          : writingTarget("panel-page", text, []);
      } catch (error) {
        notify(error.message);
        return false;
      }
      request = { action, origin, url, title };
      const experimental = writingToolStatus(action) === "experimental";
      $("writingReviewTitle").textContent = ACTION_TITLES[action];
      $("writingReviewBadge").hidden = !experimental;
      $("writingReviewHelp").textContent = experimental ? EXPERIMENTAL_HELP[action] : "";
      $("writingReviewHelp").hidden = !experimental;
      let host = "";
      try { host = url ? new URL(url).hostname : ""; } catch {}
      $("writingReviewScope").textContent = origin === "note"
        ? `${target.scope === "Selected text" ? "Selected text in this note" : "Whole note"} · ${target.source.length.toLocaleString()} characters`
        : `Selection${host ? ` from ${host}` : ""} · ${target.source.length.toLocaleString()} characters · the page is not changed`;
      $("writingReviewLanguage").value = detectWritingLanguage(target.source);
      $("writingReviewShowChanges").checked = action === "proofread";
      $("writingReviewDownload").textContent = `Download model · ${(WRITING_MODEL.downloadMB / 1000).toFixed(2)} GB`;
      clearProposal();
      dialog.showModal();
      controls();
      void start();
      return true;
    },
    close() { if (dialog.open) dialog.close(); },
  };
}
