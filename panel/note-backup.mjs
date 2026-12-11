// Portable note data only. No handles, executable content or model caches.
export const BACKUP_FORMAT = "jotit-note-backup";
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 128 * 1024 * 1024;
export const MAX_BACKUP_NOTES = 10000;

const fail = message => { throw new Error(`Invalid note backup: ${message}`); };
const record = (value, label, keys) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(`${label} must be an object.`);
  if (Object.keys(value).some(key => !keys.includes(key))) fail(`${label} contains unsupported fields.`);
  return value;
};
const string = (value, label, max = MAX_BACKUP_BYTES) => {
  if (typeof value !== "string" || value.length > max) fail(`${label} must be text within the size limit.`);
  return value;
};
const id = value => {
  string(value, "note id", 200);
  if (!value || /[\u0000-\u001f]/.test(value)) fail("note ids must be nonempty and contain no control characters.");
  return value;
};
const timestamp = (value, label) => {
  if (!Number.isFinite(value) || value < 0 || value > 8640000000000000) fail(`${label} must be a timestamp.`);
  return value;
};
const date = value => {
  string(value, "note date", 40);
  if (value) {
    const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value)?.slice(1).map(Number);
    if (!parts) fail("note date must use local YYYY-MM-DDTHH:MM.");
    const [year, month, day, hour, minute] = parts;
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if (month < 1 || month > 12 || day < 1 || day > days[month - 1] || hour > 23 || minute > 59) fail("note date is invalid.");
  }
  return value;
};
const history = value => {
  if (!Array.isArray(value) || value.length > 100) fail("page history must contain at most 100 pages.");
  return value.map(page => {
    record(page, "page", ["url", "title", "visitedAt"]);
    return { url: string(page.url, "page URL", 100000), title: string(page.title, "page title", 100000),
      visitedAt: timestamp(page.visitedAt, "page visit") };
  });
};
const note = value => {
  record(value, "note", ["id", "title", "meetingDate", "notes", "pageHistory", "createdAt", "updatedAt", "pinned"]);
  if (value.pinned !== undefined && typeof value.pinned !== "boolean") fail("pinned must be a boolean.");
  return { id: id(value.id), title: string(value.title, "note title", 100000),
    meetingDate: date(value.meetingDate), notes: string(value.notes, "note body"),
    pageHistory: history(value.pageHistory), createdAt: timestamp(value.createdAt, "creation date"),
    updatedAt: timestamp(value.updatedAt, "update date"), pinned: value.pinned ?? false };
};
const draft = value => {
  if (value === null) return null;
  record(value, "draft", ["meetingName", "meetingDate", "notes", "pageUrl", "pageHistory", "cursorOffset", "editorFocused", "libraryEntryId"]);
  const notes = string(value.notes, "draft body");
  if (value.cursorOffset !== null && (!Number.isInteger(value.cursorOffset) || value.cursorOffset < 0 || value.cursorOffset > notes.length)) fail("draft cursor must be a valid offset or null.");
  if (typeof value.editorFocused !== "boolean") fail("draft focus must be a boolean.");
  return { meetingName: string(value.meetingName, "draft title", 100000), meetingDate: date(value.meetingDate),
    notes, pageUrl: string(value.pageUrl, "draft page URL", 100000),
    pageHistory: history(value.pageHistory), cursorOffset: value.cursorOffset, editorFocused: value.editorFocused,
    libraryEntryId: value.libraryEntryId === null ? null : id(value.libraryEntryId) };
};

export function validateBackup(value) {
  record(value, "file", ["format", "schemaVersion", "appVersion", "exportedAt", "notes", "draft"]);
  if (value.format !== BACKUP_FORMAT || value.schemaVersion !== BACKUP_VERSION) fail("unsupported format or version.");
  const appVersion = string(value.appVersion, "app version", 40);
  const exportedAt = string(value.exportedAt, "backup date", 40);
  if (!Number.isFinite(Date.parse(exportedAt)) || new Date(exportedAt).toISOString() !== exportedAt) fail("backup date is invalid.");
  if (!Array.isArray(value.notes) || value.notes.length > MAX_BACKUP_NOTES) fail(`at most ${MAX_BACKUP_NOTES} notes are supported.`);
  const notes = value.notes.map(note);
  if (new Set(notes.map(entry => entry.id)).size !== notes.length) fail("duplicate note ids.");
  return { format: BACKUP_FORMAT, schemaVersion: BACKUP_VERSION, appVersion, exportedAt, notes, draft: draft(value.draft) };
}

const checkSize = text => {
  if (new Blob([text]).size > MAX_BACKUP_BYTES) throw new Error("Note backups are limited to 128 MiB. No notes were changed or truncated.");
};
export function serializeBackup({ notes, draft, appVersion, exportedAt = new Date().toISOString() }) {
  const text = JSON.stringify(validateBackup({ format: BACKUP_FORMAT, schemaVersion: BACKUP_VERSION,
    appVersion, exportedAt, notes, draft })) + "\n";
  checkSize(text);
  return text;
}
export function parseBackup(text) {
  checkSize(text);
  let value;
  try { value = JSON.parse(text); }
  catch { fail("the file is not complete JSON."); }
  return validateBackup(value);
}

// Ignore save timestamps when recognising an already restored note: opening a
// note normally bumps updatedAt. All content, context and pin state still match.
export const noteContent = entry => JSON.stringify([entry.title, entry.meetingDate,
  entry.notes, entry.pageHistory, Boolean(entry.pinned)]);
const digest = async text => [...new Uint8Array(await crypto.subtle.digest("SHA-256",
  new TextEncoder().encode(text)))].map(byte => byte.toString(16).padStart(2, "0")).join("");

export async function prepareRestore(backup) {
  const checked = validateBackup(backup), entries = [...checked.notes];
  let draftId = null;
  if (checked.draft) {
    const saved = checked.draft;
    const linked = entries.find(entry => entry.id === saved.libraryEntryId);
    const candidate = { title: saved.meetingName, meetingDate: saved.meetingDate, notes: saved.notes,
      pageHistory: saved.pageHistory, pinned: linked?.pinned ?? false };
    if (linked && noteContent(linked) === noteContent(candidate)) draftId = linked.id;
    else {
      const base = `draft-${await digest(JSON.stringify(saved))}`;
      draftId = base;
      // A deliberately crafted backup may already use the generated id.
      for (let suffix = 1; entries.some(entry => entry.id === draftId); suffix++) draftId = `${base}-${suffix}`;
      const at = Date.parse(checked.exportedAt);
      entries.push({ ...candidate, id: draftId, createdAt: at, updatedAt: at });
    }
  }
  const descriptors = [];
  for (const entry of entries) {
    descriptors.push({ entry, conflictId: `restored-${await digest(entry.id + "\n" + noteContent(entry))}` });
  }
  return { descriptors, draftId, draft: checked.draft };
}
