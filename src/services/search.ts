// ===== Глобальный поиск (Fuse.js) =====
import Fuse from 'fuse.js';
import type { Attachment, Board, CardNode, Note, Post, Task } from '../types';
import { stripHtml } from '../utils';
import { ocrSearchText } from './ocrText';

export interface SearchItem {
  id: string;
  /** image — текст, прочитанный с картинки-вложения; post — запись ленты */
  kind: 'note' | 'task' | 'board' | 'card' | 'tag' | 'image' | 'post';
  title: string;
  text: string;
  tags: string[];
  boardId?: string;
  cardId?: string;
  /** Для картинок из заметки — куда перейти, чтобы её увидеть */
  noteId?: string;
}

export function buildSearchIndex(data: {
  notes: Note[];
  tasks: Task[];
  boards: Board[];
  cards: CardNode[];
  tags: string[];
  /** Вложения: ищем по тексту, прочитанному с картинок */
  attachments?: Attachment[];
  /** Записи личной ленты профиля */
  posts?: Post[];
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
      items.push({
        id: c.id,
        cardId: c.id,
        boardId: c.boardId,
        kind: 'card',
        title: c.title,
        text: c.type,
        tags: [],
      });
    }
  }
  for (const post of data.posts ?? []) {
    const text = ocrSearchText(post.text);
    if (!text) continue;
    // Заголовком берём первую строку: по ней видно, о чём запись
    const title = text.length > 70 ? `${text.slice(0, 70).trimEnd()}…` : text;
    items.push({ id: `post:${post.id}`, kind: 'post', title, text, tags: [] });
  }
  for (const t of data.tags) {
    items.push({ id: `tag:${t}`, kind: 'tag', title: `#${t}`, text: '', tags: [t] });
  }
  for (const att of data.attachments ?? []) {
    const text = ocrSearchText(att.ocrText ?? '');
    if (!text) continue;
    const card = data.cards.find((c) => c.attachmentId === att.id);
    items.push({
      id: `ocr:${att.id}`,
      kind: 'image',
      // Подпись карточки информативнее имени файла вроде IMG_2043.jpg
      title: card?.title?.trim() || att.fileName,
      text,
      tags: [],
      boardId: card?.boardId,
      cardId: card?.id,
      noteId: att.parentType === 'note' ? att.parentId : undefined,
    });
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
