import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type { Board } from '../types';
import { db, seedIfEmpty } from '../db';
import { uid } from '../utils';
import { applyTemplate, type TemplateId } from '../templates';
import { useNotesStore } from './notesStore';
import { useTasksStore } from './tasksStore';

const LAST_BOARD_KEY = 'second-brain:last-board';

function rememberBoard(id: string): void {
  try {
    localStorage.setItem(LAST_BOARD_KEY, id);
  } catch {
    // приватный режим или запрет хранилища — не критично
  }
}

function rememberedBoard(): string | null {
  try {
    return localStorage.getItem(LAST_BOARD_KEY);
  } catch {
    return null;
  }
}

interface BoardsState {
  boards: Board[];
  currentBoardId: string | null;
  init(): Promise<void>;
  createBoard(name: string, color: string): Promise<string>;
  /** Создаёт доску и сразу наполняет её содержимым выбранного шаблона. */
  createBoardFromTemplate(name: string, color: string, template: TemplateId): Promise<string>;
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
      const last = rememberedBoard();
      const restore = last && boards.some((b) => b.id === last) ? last : null;
      set((st) => {
        st.boards = boards;
        st.currentBoardId = st.currentBoardId ?? restore ?? seeded.id;
      });
    },

    async createBoard(name, color) {
      const board: Board = {
        id: uid(),
        name: name.trim() || 'Новая доска',
        color,
        createdAt: Date.now(),
      };
      await db.boards.add(board);
      rememberBoard(board.id);
      set((st) => {
        st.boards.push(board);
        st.currentBoardId = board.id;
      });
      return board.id;
    },

    async createBoardFromTemplate(name, color, template) {
      const board: Board = {
        id: uid(),
        name: name.trim() || 'Новая доска',
        color,
        createdAt: Date.now(),
      };
      await db.boards.add(board);
      try {
        await applyTemplate(board.id, template);
      } catch (error) {
        console.error('Не удалось наполнить доску по шаблону', error);
      }
      // Новые заметки и задачи должны появиться в памяти сразу, иначе карточки
      // покажутся пустыми до перезапуска.
      await Promise.all([useNotesStore.getState().load(), useTasksStore.getState().load()]);
      rememberBoard(board.id);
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
      rememberBoard(id);
      set((st) => {
        st.currentBoardId = id;
      });
    },
  })),
);
