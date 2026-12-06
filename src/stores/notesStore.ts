import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type { Note } from '../types';
import { db } from '../db';
import { uid } from '../utils';

interface NotesState {
  notes: Record<string, Note>;
  load(): Promise<void>;
  create(title?: string): Promise<Note>;
  update(id: string, patch: Partial<Omit<Note, 'id'>>): Promise<void>;
  setContent(id: string, html: string): Promise<void>;
  remove(id: string): Promise<void>;
}

export const useNotesStore = create<NotesState>()(
  immer((set) => ({
    notes: {},

    async load() {
      const all = await db.notes.toArray();
      set((st) => {
        st.notes = Object.fromEntries(all.map((n) => [n.id, n]));
      });
    },

    async create(title = 'Без названия') {
      const note: Note = {
        id: uid(),
        title,
        html: '',
        tags: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await db.notes.add(note);
      set((st) => {
        st.notes[note.id] = note;
      });
      return note;
    },

    async update(id, patch) {
      const full = { ...patch, updatedAt: Date.now() };
      await db.notes.update(id, full);
      set((st) => {
        const n = st.notes[id];
        if (n) Object.assign(n, full);
      });
    },

    async setContent(id, html) {
      await db.notes.update(id, { html, updatedAt: Date.now() });
      set((st) => {
        const n = st.notes[id];
        if (n) {
          n.html = html;
          n.updatedAt = Date.now();
        }
      });
    },

    async remove(id) {
      await db.transaction('rw', [db.notes, db.cards, db.edges, db.attachments], async () => {
        const cards = await db.cards.where('noteId').equals(id).toArray();
        const cardIds = cards.map((c) => c.id);
        await db.notes.delete(id);
        await db.cards.bulkDelete(cardIds);
        if (cardIds.length) {
          await db.edges.where('source').anyOf(cardIds).delete();
          await db.edges.where('target').anyOf(cardIds).delete();
        }
        await db.attachments.where('parentId').equals(id).delete();
      });
      set((st) => {
        delete st.notes[id];
      });
    },
  })),
);
