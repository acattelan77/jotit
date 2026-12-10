import { validateProjectCatalog } from "../lib/editor-projects.mjs";
import { createDocument } from "./documents.mjs";
export function createProjectManager({ store, snapshot, prepare, switchWorkspace, restoreFolder, withWorkspace, message }) {
  const $ = id => document.getElementById(id), dialog = $("projectDialog");
  let catalog, selected = null, working = false;
  const error = error => { $("projectMessage").textContent = error.message; };
  const item = () => catalog.items.find(item => item.id === selected);
  function render() {
    const active = catalog.items.find(item => item.id === catalog.activeId);
    $("activeProjectName").textContent = active?.name || "Projects";
    $("projectButton").title = active ? `Project: ${active.name}` : "Projects — loose workspace";
    $("projectList").replaceChildren(new Option("Loose workspace", ""), ...catalog.items.map(item => new Option(`${item.name}${item.id === catalog.activeId ? " · open" : ""}`, item.id)));
    $("projectList").value = selected || "";
    const value = item();
    $("projectName").value = value?.name || "";
    $("projectFolders").replaceChildren(...(value?.folders || []).map(folder => new Option(folder.handle.name, folder.id)));
    for (const id of ["projectRename", "projectAddFolder"]) $(id).disabled = !value;
    $("projectRemoveFolder").disabled = !value?.folders.length;
    $("projectDelete").disabled = !value || value.id === catalog.activeId;
    $("projectOpen").disabled = selected === catalog.activeId;
    $("projectFolderBar").hidden = !active?.folders.length;
    $("projectFolder").replaceChildren(new Option("Choose a project folder…", ""), ...(active?.folders || []).map(folder => new Option(folder.handle.name, folder.id)));
    $("projectFolder").value = active?.activeFolderId || "";
  }
  async function refresh() { catalog = validateProjectCatalog(await store.loadProjects()); render(); }
  async function operation(action) {
    if (working) return;
    working = true; $("projectMessage").textContent = "";
    dialog.querySelectorAll("button,select,input").forEach(element => element.disabled = true);
    try { await action(); await refresh(); }
    catch (failure) { error(failure); }
    finally { working = false; dialog.querySelectorAll("button,select,input").forEach(element => element.disabled = false); if (catalog) render(); }
  }
  async function saveNew(empty) {
    const name = window.prompt("Project name", empty ? "New project" : "My project");
    if (name === null) return;
    await prepare();
    const current = snapshot(), existing = catalog.items.find(item => item.id === catalog.activeId);
    const folder = await store.loadFolder();
    const folders = empty ? [] : existing?.folders.map(item => ({ ...item })) || (folder?.handle ? [{ ...folder, id: crypto.randomUUID(), excluded: folder.excluded || "" }] : []);
    const project = { id: crypto.randomUUID(), name: name.trim(), folders, activeFolderId: empty ? null : existing?.activeFolderId || folders[0]?.id || null };
    const doc = createDocument();
    const session = empty ? { version: 1, documents: [doc], activeId: doc.id, primaryId: doc.id, secondaryId: null, previewOpen: false } : current;
    await store.saveProject(project, session);
    await switchWorkspace(project.id);
  }
  $("projectList").onchange = () => { selected = $("projectList").value || null; $("projectMessage").textContent = ""; render(); };
  $("projectNew").onclick = () => operation(() => saveNew(true));
  $("projectCapture").onclick = () => operation(() => saveNew(false));
  $("projectRename").onclick = () => operation(async () => { await store.saveProject({ ...item(), name: $("projectName").value.trim() }); });
  $("projectDelete").onclick = () => operation(async () => {
    if (!window.confirm(`Delete “${item().name}” and its saved workspace? Unsaved project documents will be removed. Files on disk and library notes are kept.`)) return;
    await store.deleteProject(selected); selected = catalog.activeId;
  });
  $("projectAddFolder").onclick = () => {
    if (working || !item()) return;
    if (!window.showDirectoryPicker) { error(new Error("Folder access is unavailable in this browser.")); return; }
    // Start the native picker in this click's user activation.
    const picked = window.showDirectoryPicker({ mode: "read" });
    operation(async () => {
      const handle = await picked, project = item();
      for (const folder of project.folders) if (await folder.handle.isSameEntry(handle)) throw new Error("This folder is already in the project.");
      const folder = { id: crypto.randomUUID(), handle, excluded: $("excludedFolders").value };
      await store.saveProject({ ...project, folders: [...project.folders, folder], activeFolderId: folder.id });
      if (project.id === catalog.activeId) await restoreFolder();
    });
  };
  $("projectRemoveFolder").onclick = () => operation(async () => {
    const project = item(), id = $("projectFolders").value;
    const folders = project.folders.filter(folder => folder.id !== id);
    await store.saveProject({ ...project, folders, activeFolderId: project.activeFolderId === id ? folders[0]?.id || null : project.activeFolderId });
    if (project.id === catalog.activeId) await restoreFolder();
  });
  $("projectOpen").onclick = () => operation(() => switchWorkspace(selected));
  $("projectClose").onclick = () => { if (!working) dialog.close(); };
  dialog.addEventListener("cancel", event => { if (working) event.preventDefault(); });
  $("projectFolder").onchange = async () => {
    const id = $("projectFolder").value;
    $("projectFolder").disabled = true;
    try {
      await withWorkspace(async () => {
      await refresh();
      const project = catalog.items.find(item => item.id === catalog.activeId);
      if (project) { await store.saveProject({ ...project, activeFolderId: id || null }); await restoreFolder(); await refresh(); }
      });
    } catch (failure) { message(failure.message, true); }
    finally { $("projectFolder").disabled = false; }
  };
  return { refresh, async open() { await refresh(); selected = catalog.activeId; render(); $("projectMessage").textContent = ""; dialog.showModal(); } };
}
