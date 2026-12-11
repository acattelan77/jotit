import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createNoteLink, NoteConflictError, reconcileNoteText } from "../lib/note-link.mjs";

function fixture() {
  const entries = new Map([["note", { id: "note", notes: "original", title: "Title", pinned: true,
    createdAt: 123, meetingDate: "2026-12-09T15:00", pageHistory: [{ url: "https://example.com" }] }]]);
  const values = { noteDraft: { libraryEntryId: "note", notes: "original", meetingName: "Title", cursorOffset: 3 } };
  const queues = new Map();
  const library = {
    getEntry: async id => structuredClone(entries.get(id)),
    putEntry: async entry => entries.set(entry.id, structuredClone(entry)),
    deleteEntry: async id => entries.delete(id),
  };
  const storage = {
    get: async key => ({ [key]: structuredClone(values[key]) }),
    set: async changes => Object.assign(values, structuredClone(changes)),
    remove: async key => { delete values[key]; },
  };
  const locks = { request: (key, action) => {
    const next = (queues.get(key) || Promise.resolve()).catch(() => {}).then(action);
    queues.set(key, next);
    return next;
  } };
  return { entries, values, library, storage, link: createNoteLink({ library, storage, locks }) };
}

describe("shared Markdown notes", () => {
  it("deletes a note and its matching draft without allowing a queued editor save to resurrect it", async () => {
    const { link, entries, values } = fixture();
    const results = await Promise.allSettled([
      link.remove("note"),
      link.save({ id: "note", text: "late edit", baseline: "original" }),
    ]);
    assert.equal(results[0].status, "fulfilled");
    assert.equal(results[1].status, "rejected");
    assert.match(results[1].reason.message, /deleted/);
    assert.equal(entries.has("note"), false);
    assert.equal(values.noteDraft, undefined);
  });
  it("deleting another note keeps the current draft unchanged", async () => {
    const { link, entries, values } = fixture();
    values.noteDraft = { libraryEntryId: "other", notes: "keep this" };
    await link.remove("note");
    assert.equal(entries.has("note"), false);
    assert.deepEqual(values.noteDraft, { libraryEntryId: "other", notes: "keep this" });
  });
  it("does not delete the entry when its active draft cannot be cleared", async () => {
    const { link, entries, storage, values } = fixture();
    storage.remove = async () => { throw new Error("Draft storage unavailable"); };
    await assert.rejects(link.remove("note"), /Draft storage unavailable/);
    assert.equal(entries.get("note").notes, "original");
    assert.equal(values.noteDraft.notes, "original");
  });
  it("restores the draft and keeps the entry when library deletion fails", async () => {
    const { link, library, entries, values } = fixture();
    library.deleteEntry = async () => { throw new Error("Library unavailable"); };
    await assert.rejects(link.remove("note"), /Library unavailable/);
    assert.equal(entries.get("note").notes, "original");
    assert.equal(values.noteDraft.notes, "original");
  });
  it("updates exact Markdown in the library and matching draft while retaining metadata", async () => {
    const { link, entries, values } = fixture();
    const text = "# Heading\n\n**café 日本語**  \n";
    await link.save({ id: "note", text, baseline: "original" });
    assert.equal(entries.get("note").notes, text);
    assert.equal(entries.get("note").pinned, true);
    assert.equal(entries.get("note").createdAt, 123);
    assert.equal(entries.get("note").meetingDate, "2026-12-09T15:00");
    assert.equal(values.noteDraft.notes, text);
    assert.equal(values.noteDraft.cursorOffset, 3);
    assert.equal(values.noteLibraryChange.id, "note");
  });
  it("does not replace another active sidebar note", async () => {
    const { link, values } = fixture();
    values.noteDraft = { libraryEntryId: "other", notes: "keep this" };
    await link.save({ id: "note", text: "changed", baseline: "original" });
    assert.deepEqual(values.noteDraft, { libraryEntryId: "other", notes: "keep this" });
  });
  it("preserves clearing a note to empty Markdown", async () => {
    const { link, entries, values } = fixture();
    await link.save({ id: "note", text: "", baseline: "original" });
    assert.equal(entries.get("note").notes, "");
    assert.equal(values.noteDraft.notes, "");
  });
  it("serializes competing writes and rejects a stale editor without overwriting either copy", async () => {
    const { link, entries, values } = fixture();
    const results = await Promise.allSettled([
      link.save({ id: "note", text: "first edit", baseline: "original" }),
      link.save({ id: "note", text: "other edit", baseline: "original" }),
    ]);
    assert.equal(results[0].status, "fulfilled");
    assert.equal(results[1].status, "rejected");
    assert.ok(results[1].reason instanceof NoteConflictError);
    assert.equal(entries.get("note").notes, "first edit");
    assert.equal(values.noteDraft.notes, "first edit");
  });
  it("does not resurrect a deleted note", async () => {
    const { link, entries } = fixture();
    entries.delete("note");
    await assert.rejects(link.save({ id: "note", text: "local copy", baseline: "original" }), /deleted/);
    assert.equal(entries.has("note"), false);
  });
  it("keeps pending sidebar text when the workspace tries to save", async () => {
    const { link, entries, values } = fixture();
    values.noteDraft.notes = "pending sidebar text";
    await assert.rejects(link.save({ id: "note", text: "workspace text", baseline: "original" }), /newer edits/);
    assert.equal(entries.get("note").notes, "original");
    assert.equal(values.noteDraft.notes, "pending sidebar text");
  });
  it("can retry a partially completed cross-store write without creating another note", async () => {
    const { link, entries, storage, values } = fixture();
    const set = storage.set;
    storage.set = async () => { throw new Error("Storage full"); };
    await assert.rejects(link.save({ id: "note", text: "retry", baseline: "original" }), /Storage full/);
    storage.set = set;
    await link.save({ id: "note", text: "retry", baseline: "original" });
    assert.equal(entries.size, 1);
    assert.equal(values.noteDraft.notes, "retry");
  });
  it("accepts remote changes only when local text has no divergent edits", () => {
    assert.deepEqual(reconcileNoteText("old", "old", "new"), { text: "new", baseline: "new" });
    assert.deepEqual(reconcileNoteText("local", "old", "old"), { text: "local", baseline: "old" });
    assert.deepEqual(reconcileNoteText("same", "old", "same"), { text: "same", baseline: "same" });
    assert.throws(() => reconcileNoteText("local", "old", "remote"), NoteConflictError);
  });
});
