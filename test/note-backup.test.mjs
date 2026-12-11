import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { IDBFactory } from "fake-indexeddb";
import { serializeBackup, parseBackup, prepareRestore, validateBackup, noteContent, MAX_BACKUP_NOTES } from "../panel/note-backup.mjs";

const entry = (extra = {}) => ({ id: "original", title: '<img src=x onerror="bad()">',
  meetingDate: "2026-12-11T12:30", notes: "  café\n\n![image](data:image/png;base64,aGk=)  \n\n",
  pageHistory: [{ url: "https://example.org/", title: "A page", visitedAt: 123 }],
  createdAt: 100, updatedAt: 200, pinned: true, ...extra });
const draft = note => ({ meetingName: note.title, meetingDate: note.meetingDate, notes: note.notes,
  pageHistory: note.pageHistory, pageUrl: "https://example.org/", cursorOffset: 3,
  editorFocused: true, libraryEntryId: note.id });
const backup = (notes = [entry()], active = draft(notes[0])) => parseBackup(serializeBackup({
  notes, draft: active, appVersion: "2.0.0", exportedAt: "2026-12-11T11:00:00.000Z",
}));
function library() {
  const context = { module: { exports: {} }, indexedDB: new IDBFactory(), crypto, console };
  vm.runInNewContext(readFileSync(new URL("../note-library.js", import.meta.url), "utf8"), context);
  return context.module.exports;
}
const same = (a, b) => noteContent(a) === noteContent(b);

test("backup preserves exact text, inline images, identity, dates, pins, history and draft state", () => {
  const original = entry(), active = draft(original), restored = backup([original], active);
  assert.deepEqual(restored.notes, [original]);
  assert.deepEqual(restored.draft, active);
  assert.equal(backup([], null).draft, null);
});

test("rejects malformed, future, duplicate, invalid-date and unsafe-shaped backups before writing", () => {
  const good = backup();
  for (const alter of [
    value => value.schemaVersion++, value => value.notes.push(value.notes[0]),
    value => { value.notes[0].meetingDate = "2026-02-30T25:00"; },
    value => { value.notes[0].notes = { html: "bad" }; },
    value => { value.notes[0].pinned = "yes"; },
    value => { value.notes = Array(MAX_BACKUP_NOTES + 1).fill(value.notes[0]); },
    value => { value.draft.cursorOffset = -1; },
    value => { Object.defineProperty(value, "__proto__", { enumerable: true, value: {} }); },
  ]) {
    const value = structuredClone(good); alter(value);
    assert.throws(() => validateBackup(value), /Invalid note backup/);
  }
  assert.throws(() => parseBackup('{"format":'), /complete JSON/);
  // Local calendar text remains portable across timezones, including DST gaps.
  const dst = backup(); dst.notes[0].meetingDate = "2026-03-29T02:30";
  assert.equal(validateBackup(dst).notes[0].meetingDate, "2026-03-29T02:30");
});

test("an unsaved/divergent draft is recovered separately; matching linked drafts reuse their note", async () => {
  assert.equal((await prepareRestore(backup())).descriptors.length, 1);
  const value = backup(); value.draft.notes = "Latest unsaved text  \n\n";
  const plan = await prepareRestore(value);
  assert.equal(plan.descriptors.length, 2);
  assert.equal(plan.descriptors[1].entry.notes, value.draft.notes);
  assert.equal(plan.draftId, plan.descriptors[1].entry.id);
});

test("restore is additive, retains conflicting local versions and is idempotent", async () => {
  const store = library(), plan = await prepareRestore(backup());
  const local = entry({ notes: "A newer local version", updatedAt: 999 });
  await store.putEntry(local);
  const first = await store.mergeBackupEntries(plan.descriptors, same);
  assert.deepEqual([first.added, first.conflicts], [1, 1]);
  assert.equal((await store.getEntry("original")).notes, local.notes);
  const id = first.idMap.get("original");
  assert.notEqual(id, "original");
  assert.equal((await store.getEntry(id)).notes, entry().notes);
  // Normal autosave timestamps do not make a repeated restore duplicate it.
  await store.putEntry({ ...await store.getEntry(id), updatedAt: 1000 });
  const again = await store.mergeBackupEntries(plan.descriptors, same);
  assert.deepEqual([again.added, again.reused, again.idMap.get("original")], [0, 1, id]);
  assert.equal((await store.listEntries()).length, 2);
});

test("restore checks generated conflict ids too and never overwrites an unrelated collision", async () => {
  const store = library(), plan = await prepareRestore(backup());
  await store.putEntry(entry({ notes: "Local" }));
  await store.putEntry(entry({ id: plan.descriptors[0].conflictId, notes: "Unrelated collision" }));
  const result = await store.mergeBackupEntries(plan.descriptors, same);
  assert.equal(result.added, 1);
  assert.equal((await store.listEntries()).length, 3);
  assert.equal((await store.getEntry(plan.descriptors[0].conflictId)).notes, "Unrelated collision");
});

test("a write/quota failure rolls back the entire library restore", async () => {
  const store = library(), plan = await prepareRestore(backup([entry(), entry({ id: "fail" })], null));
  const db = await store.openDb(), transaction = db.transaction.bind(db);
  db.transaction = (...args) => {
    const tx = transaction(...args), objectStore = tx.objectStore.bind(tx);
    tx.objectStore = name => {
      const target = objectStore(name), put = target.put.bind(target);
      target.put = value => {
        if (value.id === "fail") throw new DOMException("Quota exhausted", "QuotaExceededError");
        return put(value);
      };
      return target;
    };
    return tx;
  };
  await assert.rejects(store.mergeBackupEntries(plan.descriptors, same), /Quota exhausted/);
  assert.equal((await store.listEntries()).length, 0);
});
