import { test } from "node:test";
import assert from "node:assert/strict";
import { IDBFactory } from "fake-indexeddb";
import { createEditorStore, createSessionWriter } from "../editor/storage.mjs";
import { validateProjectCatalog, validateProjectSession } from "../lib/editor-projects.mjs";
import { createDocument } from "../editor/documents.mjs";
const session = (text, projectId = null) => {
  const doc = createDocument({ text, language: "markdown", indent: "tab", wrap: true, bookmarks: [1], selection: { ranges: [{ anchor: 1, head: 1 }], main: 0 } });
  return { version: 1, documents: [doc], activeId: doc.id, primaryId: doc.id, secondaryId: null, previewOpen: true, previewSplit: projectId ? .62 : .38, projectId };
};
const project = (id = "alpha") => ({ id, name: id, folders: [], activeFolderId: null });
test("projects preserve loose and named workspaces, settings and exact text across ordered saves", async () => {
  const store = createEditorStore(new IDBFactory()), loose = session("Loose\nα"), named = session("Named\nβ", "alpha");
  await store.save(loose); await store.saveProject(project(), named);
  assert.deepEqual((await store.switchProject("alpha", loose)).session, named);
  const write = createSessionWriter(store); named.documents[0].text += " unsaved";
  await write(named);
  assert.deepEqual((await store.switchProject(null, named)).session, loose);
  assert.deepEqual((await store.switchProject("alpha", loose)).session, named);
  assert.deepEqual(await store.load(), named);
});
test("switching snapshots and folder selection commit together, including pre-project folder migration", async () => {
  const store = createEditorStore(new IDBFactory()), loose = session("loose");
  const handle = { kind: "directory", name: "old-folder" };
  await store.saveFolder({ handle, excluded: ".git" }); await store.save(loose);
  const p = project(); p.folders = [{ id: "f1", handle: { kind: "directory", name: "named-folder" }, excluded: "build" }]; p.activeFolderId = "f1";
  await store.saveProject(p, session("project", p.id));
  const switched = await store.switchProject(p.id, loose);
  assert.equal((await store.loadFolder()).handle.name, "named-folder");
  await store.switchProject(null, switched.session);
  assert.deepEqual(await store.loadFolder(), { handle, excluded: ".git" });
});
test("failed and stale operations keep active recovery and all previous snapshots intact", async () => {
  const store = createEditorStore(new IDBFactory()), loose = session("preserve");
  await store.save(loose); await store.saveProject(project());
  await assert.rejects(store.switchProject("alpha", loose), /Unsupported/);
  assert.deepEqual(await store.load(), loose);
  assert.equal((await store.loadProjects()).activeId, null);
  await store.saveProject(project(), session("target", "alpha"));
  await store.switchProject("alpha", loose);
  await assert.rejects(store.save(loose), /workspace changed/);
  await assert.rejects(store.deleteProject("alpha"), /another workspace/);
  assert.equal((await store.load()).documents[0].text, "target");
});
test("project rename/deletion and bounds never write disk or delete library records", async () => {
  const store = createEditorStore(new IDBFactory()), loose = session("loose");
  await store.save(loose); await store.saveProject(project(), session("a", "alpha"));
  await store.saveProject({ ...project(), name: "Renamed" });
  assert.equal((await store.loadProjects()).items[0].name, "Renamed");
  await assert.rejects(store.saveProject({ ...project("beta"), name: "renamed" }), /unique/);
  await store.deleteProject("alpha");
  assert.equal(await store.loadProjectSession("alpha"), undefined);
  assert.deepEqual(await store.load(), loose);
  assert.throws(() => validateProjectCatalog({ version: 2, items: [], activeId: null }));
  assert.throws(() => validateProjectSession({ version: 1, documents: [] }));
});
