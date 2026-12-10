export const emptyProjects = () => ({ version: 1, activeId: null, items: [] });
export const projectSessionKey = id => `project-session:${id || "loose"}`;
export function validateProjectSession(value) {
  if (!value || value.version !== 1 || !Array.isArray(value.documents) || !value.documents.length || value.documents.length > 1000 || value.documents.some(doc => !doc || typeof doc.id !== "string" || typeof doc.text !== "string") || value.documents.reduce((sum, doc) => sum + doc.text.length, 0) > 100 * 1024 * 1024) throw new Error("Unsupported or oversized project workspace. Existing data was kept.");
  return value;
}
export function validateProjectCatalog(value) {
  if (value === undefined) return emptyProjects();
  if (!value || value.version !== 1 || !Array.isArray(value.items) || value.items.length > 30 || !(value.activeId === null || typeof value.activeId === "string")) throw new Error("Unsupported project catalog. Existing data was kept.");
  const ids = new Set(), names = new Set();
  for (const item of value.items) {
    if (!item || typeof item.id !== "string" || !item.id || item.id === "loose" || item.id.length > 100 || ids.has(item.id) || typeof item.name !== "string" || !item.name.trim() || item.name.length > 80 || names.has(item.name.trim().toLowerCase()) || !Array.isArray(item.folders) || item.folders.length > 20) throw new Error("Use unique project names up to 80 characters, at most 30 projects and 20 folders each.");
    ids.add(item.id); names.add(item.name.trim().toLowerCase());
    const folders = new Set();
    for (const folder of item.folders) {
      if (!folder || typeof folder.id !== "string" || folders.has(folder.id) || !folder.handle || folder.handle.kind !== "directory" || typeof folder.excluded !== "string") throw new Error("Invalid project folder.");
      folders.add(folder.id);
    }
    if (item.activeFolderId !== null && !folders.has(item.activeFolderId)) throw new Error("The active project folder is missing.");
  }
  if (value.activeId !== null && !ids.has(value.activeId)) throw new Error("The active project is missing.");
  return value;
}
export const activeProjectFolder = item => {
  const folder = item?.folders.find(folder => folder.id === item.activeFolderId);
  return folder ? { ...folder, handle: folder.handle } : null;
};
