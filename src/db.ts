// ===== Dexie (IndexedDB): схема, миграции, первичное наполнение =====
import Dexie, { type Table } from 'dexie';
import type {
  Attachment,
  Board,
  CardEdge,
  CardNode,
  Drawing,
  Note,
  Post,
  Tag,
  Task,
} from './types';
import { uid } from './utils';

export interface KVRow {
  key: string;
  value: unknown;
}

export class BrainDB extends Dexie {
  boards!: Table<Board, string>;
  cards!: Table<CardNode, string>;
  edges!: Table<CardEdge, string>;
  notes!: Table<Note, string>;
  tasks!: Table<Task, string>;
  attachments!: Table<Attachment, string>;
  tags!: Table<Tag, string>;
  drawings!: Table<Drawing, string>;
  posts!: Table<Post, string>;
  kv!: Table<KVRow, string>;

  constructor() {
    super('second-brain');
    // Версия 1 — начальная схема
    this.version(1).stores({
      boards: 'id, name, createdAt',
      cards: 'id, boardId, type',
      edges: 'id, boardId, source, target',
      notes: 'id, title, updatedAt, *tags',
      tasks: 'id, status, priority, deadline, *tags',
      attachments: 'id, parentId, parentType',
      tags: 'id, name',
      drawings: 'id',
      kv: 'key',
    });
    // Версия 2 — индексы связей карточек с заметками и задачами
    this.version(2).stores({
      cards: 'id, boardId, type, noteId, taskId',
    });
    // Версия 3 — личная лента профиля
    this.version(3).stores({
      posts: 'id, createdAt',
    });
    // Версия 4 — у записи появились картинки и видимость (задел на друзей)
    this.version(4)
      .stores({
        posts: 'id, createdAt, visibility',
      })
      .upgrade((tx) =>
        tx
          .table('posts')
          .toCollection()
          .modify((post: { images?: string[]; visibility?: string }) => {
            if (!Array.isArray(post.images)) post.images = [];
            if (!post.visibility) post.visibility = 'me';
          }),
      );
    // Версия 5 — распознавание текста на картинках: очередь и результат
    this.version(5).stores({
      attachments: 'id, parentId, parentType, ocrStatus',
    });
  }
}

export const db = new BrainDB();

/** Создаёт стартовую доску с примерами при самом первом запуске. */
export async function seedIfEmpty(): Promise<Board> {
  return db.transaction('rw', [db.boards, db.notes, db.tasks, db.cards, db.edges], async () => {
    const existing = await db.boards.orderBy('createdAt').toArray();
    if (existing.length > 0) return existing[0];

    const board: Board = {
      id: uid(),
      name: 'Моя первая доска',
      color: '#6366f1',
      createdAt: Date.now(),
    };

    const note: Note = {
      id: uid(),
      title: 'Добро пожаловать!',
      html: '<h2>Это ваш второй мозг</h2><p>Двойной клик по карточке открывает редактор. Кнопка «Связать» в тулбаре соединяет карточки стрелками. Правый клик — контекстное меню.</p><ul><li>Создавайте заметки, задачи, рисунки</li><li>Прикрепляйте файлы и картинки</li><li>Всё хранится локально и офлайн</li></ul>',
      tags: ['приветствие'],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    const task: Task = {
      id: uid(),
      title: 'Осмотреться в приложении',
      description: 'Откройте Календарь, Задачи и Поиск в левой панели.',
      deadline: Date.now() + 24 * 3600 * 1000,
      priority: 'medium',
      status: 'todo',
      checklist: [
        { id: uid(), text: 'Открыть заметку двойным кликом', done: false },
        { id: uid(), text: 'Связать две карточки', done: false },
      ],
      tags: ['приветствие'],
      createdAt: Date.now(),
    };

    const noteCard: CardNode = {
      id: uid(),
      boardId: board.id,
      type: 'note',
      x: -260,
      y: -80,
      width: 260,
      height: 160,
      z: 0,
      noteId: note.id,
      color: '#fef3c7',
    };
    const taskCard: CardNode = {
      id: uid(),
      boardId: board.id,
      type: 'task',
      x: 80,
      y: -60,
      width: 260,
      height: 180,
      z: 0,
      taskId: task.id,
    };
    const edge: CardEdge = {
      id: uid(),
      boardId: board.id,
      source: noteCard.id,
      target: taskCard.id,
      label: 'первые шаги',
      style: 'solid',
    };

    await db.boards.add(board);
    await db.notes.add(note);
    await db.tasks.add(task);
    await db.cards.bulkAdd([noteCard, taskCard]);
    await db.edges.add(edge);
    return board;
  });
}
