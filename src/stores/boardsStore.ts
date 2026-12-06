import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type { Board } from '../types';
import { db, seedIfEmpty } from '../db';
import { uid } from '../utils';

interface BoardsState {
  boards: Board[];
  currentBoardId: string | null;
  init(): Promise<void>;
  createBoard(name: string, color: string): Promise<string>;
  renameBoard(id: string, name: string): Promise<void>;
  setBoardColor(id: string, color: string): Promise<void>;
  deleteBoard(id: string): Promise<void>;
  setCurrent(id: string): void;
}

export const useBoardsStore = create<BoardsState>()(
  immer((set, get) => ({
    boards: [],
    currentBoardId: null,

    async init() {
      const seeded = await seedIfEmpty();
      const boards = await db.boards.orderBy('createdAt').toArray();
      set((st) => {
        st.boards = boards;
        st.currentBoardId = st.currentBoardId ?? seeded.id;
      });
    },

    async createBoard(name, color) {
      const board: Board = { id: uid(), name: name.trim() || 'Новая доска', color, createdAt: Date.now() };
      await db.boards.add(board);
      set((st) => {
        st.boards.push(board);
        st.currentBoardId = board.id;
      });
      return board.id;
    },

    async renameBoard(id, name) {
      const trimmed = name.trim();
      if (!trimmed) return;
      await db.boards.update(id, { name: trimmed });
      set((st) => {
        const b = st.boards.find((x) => x.id === id);
        if (b) b.name = trimmed;
      });
    },

    async setBoardColor(id, color) {
      await db.boards.update(id, { color });
      set((st) => {
        const b = st.boards.find((x) => x.id === id);
        if (b) b.color = color;
      });
    },

    async deleteBoard(id) {
      const boards = get().boards;
      if (boards.length <= 1) {
        window.alert('Нельзя удалить последнюю доску.');
        return;
      }
      if (!window.confirm('Удалить доску вместе со всеми карточками и связями?')) return;
      await db.transaction('rw', [db.boards, db.cards, db.edges], async () => {
        await db.boards.delete(id);
        await db.cards.where('boardId').equals(id).delete();
        await db.edges.where('boardId').equals(id).delete();
      });
      set((st) => {
        st.boards = st.boards.filter((b) => b.id !== id);
        if (st.currentBoardId === id) st.currentBoardId = st.boards[0]?.id ?? null;
      });
    },

    setCurrent(id) {
      set((st) => {
        st.currentBoardId = id;
      });
    },
  })),
);
