export const NOTE_CHANGE_KEY = "noteLibraryChange";

export class NoteConflictError extends Error {}

// Keep a local edit when the other surface has not changed its baseline.
export function reconcileNoteText(local, baseline, remote) {
  if (local === remote) return { text: local, baseline: remote };
  if (local === baseline) return { text: remote, baseline: remote };
  if (remote === baseline) return { text: local, baseline };
  throw new NoteConflictError("This note changed in another editor. Your text is kept here; copy it before reopening the note to resolve the conflict.");
}

export function createNoteLink({ library, storage, locks = navigator.locks }) {
  return {
    read: id => library.getEntry(id),
    async remove(id) {
      return locks.request(`jotit-note-${id}`, async () => {
        const { noteDraft } = await storage.get("noteDraft");
        const matchingDraft = noteDraft?.libraryEntryId === id;
        // Clear recovery first: an interruption can leave a library entry,
        // but must not leave a deleted entry as the next restored draft.
        if (matchingDraft) await storage.remove("noteDraft");
        try {
          await library.deleteEntry(id);
        } catch (error) {
          if (matchingDraft && !(await storage.get("noteDraft")).noteDraft) {
            await storage.set({ noteDraft });
          }
          throw error;
        }
        // Deletion has committed; a failed wake-up must not prevent UI cleanup.
        await storage.set({ [NOTE_CHANGE_KEY]: { id, token: crypto.randomUUID() } }).catch(() => {});
      });
    },
    async save({ id, text, baseline = null, metadata = {}, draft }) {
      return locks.request(`jotit-note-${id}`, async () => {
        const existing = await library.getEntry(id);
        if (!existing && baseline !== null) {
          throw new NoteConflictError("This note was deleted from the library. Your text is kept here; save a copy to keep it.");
        }
        if (existing && baseline !== null && existing.notes !== baseline && existing.notes !== text) {
          throw new NoteConflictError("This note changed in another editor. Your text is kept here; copy it before reopening the note to resolve the conflict.");
        }
        const stored = await storage.get("noteDraft");
        let nextDraft = draft && { ...draft, libraryEntryId: id };
        if (!draft && stored.noteDraft?.libraryEntryId === id) {
          const currentDraft = stored.noteDraft;
          if (baseline !== null && currentDraft.notes !== baseline && currentDraft.notes !== text) {
            throw new NoteConflictError("The sidebar has newer edits. Your text is kept here; copy it before reopening the note.");
          }
          nextDraft = { ...currentDraft, notes: text };
        }
        const now = Date.now();
        const entry = { ...existing, ...metadata, id, notes: text,
          createdAt: existing?.createdAt ?? metadata.createdAt ?? now, updatedAt: now };
        await library.putEntry(entry);
        await storage.set({ ...(nextDraft && { noteDraft: nextDraft }),
          [NOTE_CHANGE_KEY]: { id, token: crypto.randomUUID() } });
        return entry;
      });
    },
  };
}
