import { ChangeSet, EditorSelection, Transaction } from "@codemirror/state";
export const MAX_MACRO_STEPS = 500;
export function transactionStep(transaction) {
  const event = transaction.annotation(Transaction.userEvent);
  if (!event || !/^(?:input|delete|move|select)/.test(event) || (!transaction.docChanged && !transaction.selection)) return null;
  if (!transaction.docChanged && transaction.startState.selection.eq(transaction.newSelection)) return null;
  const origin = transaction.startState.selection.main.head, changes = [];
  transaction.changes.iterChanges((from, to, _newFrom, _newTo, text) => changes.push({ from: from - origin, to: to - origin, insert: text.toString() }));
  const mapped = transaction.changes.mapPos(origin, -1);
  return { changes, ranges: transaction.newSelection.ranges.map(range => ({ anchor: range.anchor - mapped, head: range.head - mapped })), main: transaction.newSelection.mainIndex };
}
export function validateMacro(value) {
  if (!value || typeof value.id !== "string" || !value.id || value.id.length > 100 || typeof value.name !== "string" || !value.name.trim() || value.name.length > 80 || !Array.isArray(value.steps) || !value.steps.length || value.steps.length > MAX_MACRO_STEPS) throw new Error("Use a name and a macro with 1–500 editing steps.");
  let size = 0;
  const steps = value.steps.map(step => {
    if (!Array.isArray(step.changes) || step.changes.length > 1000 || !Array.isArray(step.ranges) || !step.ranges.length || step.ranges.length > 1000 || !Number.isInteger(step.main) || step.main < 0 || step.main >= step.ranges.length) throw new Error("Invalid macro step.");
    const changes = step.changes.map(change => {
      if (!Number.isSafeInteger(change.from) || !Number.isSafeInteger(change.to) || change.to < change.from || typeof change.insert !== "string") throw new Error("Invalid macro edit.");
      size += change.insert.length;
      return { from: change.from, to: change.to, insert: change.insert };
    });
    const ranges = step.ranges.map(range => {
      if (!Number.isSafeInteger(range.anchor) || !Number.isSafeInteger(range.head)) throw new Error("Invalid macro selection.");
      return { anchor: range.anchor, head: range.head };
    });
    return { changes, ranges, main: step.main };
  });
  if (size > 1_048_576) throw new Error("A macro can contain at most 1 Mi characters of inserted text.");
  return { id: value.id, name: value.name.trim(), steps };
}
export function validateMacros(value) {
  if (value === undefined) return [];
  if (!value || value.version !== 1 || !Array.isArray(value.items) || value.items.length > 100) throw new Error("Unsupported macro library. Stored data was left untouched.");
  const items = value.items.map(validateMacro);
  if (new Set(items.map(item => item.id)).size !== items.length) throw new Error("Duplicate macro IDs.");
  return items;
}
export function replayMacro(state, macro) {
  const { steps } = validateMacro(macro); let next = state, composed = ChangeSet.empty(state.doc.length);
  for (const step of steps) {
    const origin = next.selection.main.head;
    const input = step.changes.map(change => ({ from: origin + change.from, to: origin + change.to, insert: change.insert }));
    if (input.some(change => change.from < 0 || change.to > next.doc.length)) throw new Error("This macro does not fit at the current caret. No text was changed.");
    const changes = next.changes(input), mapped = changes.mapPos(origin, -1), length = changes.newLength;
    if (length > 10 * 1024 * 1024) throw new Error("Macro output exceeds the document size limit.");
    const ranges = step.ranges.map(range => ({ anchor: mapped + range.anchor, head: mapped + range.head }));
    if (ranges.some(range => range.anchor < 0 || range.head < 0 || range.anchor > length || range.head > length)) throw new Error("This macro's caret movement does not fit. No text was changed.");
    const transaction = next.update({ changes, selection: EditorSelection.create(ranges.map(range => EditorSelection.range(range.anchor, range.head)), step.main) });
    composed = composed.compose(transaction.changes); next = transaction.state;
  }
  return { changes: composed, selection: next.selection };
}
export function createMacroManager({ store, getDocumentId, focusEditor, canRecord, play, message }) {
  const $ = id => document.getElementById(id), dialog = $("macroDialog");
  let items = [], recording = null, documentId, selected, queue = Promise.resolve();
  const ready = store.loadMacros().then(value => { items = validateMacros(value); });
  const report = error => message(error.message, true);
  ready.catch(report);
  function render() {
    $("macroList").replaceChildren(...items.map(item => new Option(`${item.name} · ${item.steps.length} steps`, item.id)));
    selected ||= items[0]?.id; $("macroList").value = selected || "";
    const item = items.find(item => item.id === selected);
    $("macroName").value = item?.name || "";
    $("macroSummary").textContent = item ? `${item.steps.length} relative editing steps. Playback starts at the current caret and is one undoable edit.` : "Record editing steps to create a macro.";
    for (const id of ["macroPlay", "macroDelete", "macroRename"]) $(id).disabled = !item;
  }
  function indicator() {
    $("recordMacroLabel").textContent = recording ? "Stop recording" : "Record editing macro";
    $("macroState").hidden = !recording;
    $("macroState").textContent = recording ? `Recording · ${recording.steps.length} steps` : "";
  }
  async function save(next) { await store.saveMacros({ version: 1, items: next }); items = next; render(); }
  function stop(reason) {
    if (!recording) return queue;
    const item = recording; recording = null; indicator();
    if (!item.steps.length) return queue;
    queue = queue.catch(() => {}).then(async () => {
      await ready; if (items.length >= 100) throw new Error("Keep at most 100 saved macros.");
      items = items.concat(validateMacro(item)); selected = item.id; render();
      await save(items); if (reason) message(reason);
    }).catch(report);
    return queue;
  }
  $("recordMacro").onclick = async () => {
    try {
      await ready; await queue;
      if (!canRecord()) return;
      if (recording) await stop();
      else { recording = { id: crypto.randomUUID(), name: `Macro ${new Date().toLocaleString()}`, steps: [] }; documentId = getDocumentId(); indicator(); focusEditor(); }
    } catch (error) { report(error); }
  };
  $("macroList").onchange = () => { selected = $("macroList").value; render(); };
  $("macroRename").onclick = async () => { try { const next = items.map(item => item.id === selected ? validateMacro({ ...item, name: $("macroName").value }) : item); await save(next); } catch (error) { $("macroMessage").textContent = error.message; } };
  $("macroDelete").onclick = async () => { if (!window.confirm("Delete this saved macro?")) return; try { const next = items.filter(item => item.id !== selected); await save(next); selected = items[0]?.id; render(); } catch (error) { $("macroMessage").textContent = error.message; } };
  $("macroPlay").onclick = () => { const item = items.find(item => item.id === selected); if (!item) return; dialog.close(); try { play(item); } catch (error) { report(error); } };
  $("macroClose").onclick = () => dialog.close();
  return {
    stop,
    async open() { await stop(); await ready; await queue; render(); $("macroMessage").textContent = ""; dialog.showModal(); },
    record(transaction, id) {
      if (!recording) return;
      if (id !== documentId) { stop("Recording stopped when the document changed."); return; }
      const step = transactionStep(transaction);
      if (!step) return;
      if (recording.steps.length >= MAX_MACRO_STEPS) { stop("Recording stopped at the 500-step limit."); return; }
      try { validateMacro({ ...recording, steps: [...recording.steps, step] }); recording.steps.push(step); indicator(); }
      catch (error) { stop(); report(error); }
    },
  };
}
