// ===== Глобальный поиск (Fuse.js) =====
import Fuse from 'fuse.js';
import type { Board, CardNode, Note, Task } from '../types';
import { stripHtml } from '../utils';

export interface SearchItem {
  id: string;
  kind: 'note' | 'task' | 'board' | 'card' | 'tag';
  title: string;
  text: string;
  tags: string[];
  boardId?: string;
  cardId?: string;
}

export function buildSearchIndex(data: {
  notes: Note[];
  tasks: Task[];
  boards: Board[];
  cards: CardNode[];
  tags: string[];
}): Fuse<SearchItem> {
  const items: SearchItem[] = [];
  for (const n of data.notes) {
    items.push({ id: n.id, kind: 'note', title: n.title, text: stripHtml(n.html), tags: n.tags });
  }
  for (const t of data.tasks) {
    items.push({
      id: t.id,
      kind: 'task',
      title: t.title,
      text: [t.description, ...t.checklist.map((c) => c.text)].join(' '),
      tags: t.tags,
    });
  }
  for (const b of data.boards) {
    items.push({ id: b.id, kind: 'board', title: b.name, text: '', tags: [] });
  }
  for (const c of data.cards) {
    if (c.title) {
      items.push({ id: c.id, cardId: c.id, boardId: c.boardId, kind: 'card', title: c.title, text: c.type, tags: [] });
    }
  }
  for (const t of data.tags) {
    items.push({ id: `tag:${t}`, kind: 'tag', title: `#${t}`, text: '', tags: [t] });
  }
  return new Fuse(items, {
    keys: [
      { name: 'title', weight: 0.6 },
      { name: 'text', weight: 0.3 },
      { name: 'tags', weight: 0.1 },
    ],
    threshold: 0.35,
    ignoreLocation: true,
  });
}

export function runSearch(index: Fuse<SearchItem>, query: string, limit = 40): SearchItem[] {
  if (!query.trim()) return [];
  return index.search(query, { limit }).map((r) => r.item);
}
