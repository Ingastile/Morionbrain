import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type { Task, TaskStatus } from '../types';
import { db } from '../db';
import { uid } from '../utils';
import { addDays, addMonths, addWeeks } from 'date-fns';

interface TasksState {
  tasks: Task[];
  load(): Promise<void>;
  create(partial?: Partial<Task>): Promise<Task>;
  update(id: string, patch: Partial<Omit<Task, 'id'>>): Promise<void>;
  setStatus(id: string, status: TaskStatus): Promise<void>;
  toggleChecklist(taskId: string, itemId: string): Promise<void>;
  addChecklistItem(taskId: string, text: string): Promise<void>;
  remove(id: string): Promise<void>;
}

function nextOccurrence(t: Task): Task {
  const base = t.deadline ?? Date.now();
  const next =
    t.repeat === 'daily'
      ? addDays(base, 1)
      : t.repeat === 'weekly'
        ? addWeeks(base, 1)
        : addMonths(base, 1);
  return {
    ...t,
    id: uid(),
    status: 'todo',
    deadline: next.getTime(),
    checklist: t.checklist.map((c) => ({ ...c, done: false })),
    createdAt: Date.now(),
  };
}

export const useTasksStore = create<TasksState>()(
  immer((set, get) => ({
    tasks: [],

    async load() {
      const all = await db.tasks.toArray();
      set((st) => {
        st.tasks = all.sort((a, b) => a.createdAt - b.createdAt);
      });
    },

    async create(partial = {}) {
      const task: Task = {
        id: uid(),
        title: partial.title ?? 'Новая задача',
        description: partial.description ?? '',
        deadline: partial.deadline,
        priority: partial.priority ?? 'medium',
        status: partial.status ?? 'todo',
        checklist: partial.checklist ?? [],
        tags: partial.tags ?? [],
        repeat: partial.repeat,
        remindMinutes: partial.remindMinutes,
        createdAt: Date.now(),
      };
      await db.tasks.add(task);
      set((st) => {
        st.tasks.push(task);
      });
      return task;
    },

    async update(id, patch) {
      await db.tasks.update(id, patch);
      set((st) => {
        const t = st.tasks.find((x) => x.id === id);
        if (t) Object.assign(t, patch);
      });
    },

    async setStatus(id, status) {
      let changed = false;
      let next: Task | undefined;
      await db.transaction('rw', db.tasks, async () => {
        const t = await db.tasks.get(id);
        if (!t || t.status === status) return;
        await db.tasks.update(id, { status });
        // Повторяющаяся задача: при завершении создаём следующее вхождение
        if (status === 'done' && t.repeat) {
          next = nextOccurrence({ ...t, status });
          await db.tasks.add(next);
        }
        changed = true;
      });
      if (!changed) return;
      set((st) => {
        const t = st.tasks.find((x) => x.id === id);
        if (t) t.status = status;
        if (next) st.tasks.push(next);
      });
    },

    async toggleChecklist(taskId, itemId) {
      const t = get().tasks.find((x) => x.id === taskId);
      if (!t) return;
      const checklist = t.checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c));
      await get().update(taskId, { checklist });
    },

    async addChecklistItem(taskId, text) {
      const t = get().tasks.find((x) => x.id === taskId);
      if (!t || !text.trim()) return;
      await get().update(taskId, {
        checklist: [...t.checklist, { id: uid(), text: text.trim(), done: false }],
      });
    },

    async remove(id) {
      await db.transaction('rw', [db.tasks, db.cards, db.edges, db.attachments], async () => {
        const cards = await db.cards.where('taskId').equals(id).toArray();
        const cardIds = cards.map((c) => c.id);
        await db.tasks.delete(id);
        await db.cards.bulkDelete(cardIds);
        if (cardIds.length) {
          await db.edges.where('source').anyOf(cardIds).delete();
          await db.edges.where('target').anyOf(cardIds).delete();
        }
        await db.attachments.where('parentId').equals(id).delete();
      });
      set((st) => {
        st.tasks = st.tasks.filter((t) => t.id !== id);
      });
    },
  })),
);
