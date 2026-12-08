// ===== Шаблоны новых досок =====
// Шаблон — это набор карточек и связей, который создаётся вместе с доской.
// Заметки и задачи создаются как обычные сущности, поэтому их можно править,
// перемещать и удалять наравне со всем остальным.
import { addDays } from 'date-fns';
import { db } from './db';
import type { CardEdge, CardNode, Note, Priority, Task } from './types';
import { uid } from './utils';

export type TemplateId = 'empty' | 'project' | 'retro' | 'diary' | 'study';

export interface TemplateInfo {
  id: TemplateId;
  name: string;
  hint: string;
  /** Сколько карточек появится на доске */
  cards: number;
}

interface NoteSpec {
  title: string;
  html?: string;
}

interface TaskSpec {
  title: string;
  description?: string;
  priority?: Priority;
  /** Дедлайн через сколько дней от момента создания */
  dueInDays?: number;
  checklist?: string[];
}

interface ItemSpec {
  kind: 'note' | 'task' | 'group';
  x: number;
  y: number;
  width?: number;
  height?: number;
  title: string;
  color?: string;
  note?: NoteSpec;
  task?: TaskSpec;
}

interface EdgeSpec {
  /** Индексы элементов в items */
  from: number;
  to: number;
  label?: string;
}

interface Template {
  id: TemplateId;
  name: string;
  hint: string;
  items: ItemSpec[];
  edges: EdgeSpec[];
}

const CARD_H = 160;

const TEMPLATES: Template[] = [
  {
    id: 'empty',
    name: 'Пустая доска',
    hint: 'Чистый холст — дальше всё как обычно',
    items: [],
    edges: [],
  },
  {
    id: 'project',
    name: 'План проекта',
    hint: 'Цель, этапы и ресурсы на одной доске',
    items: [
      { kind: 'group', x: -940, y: -420, width: 300, height: 400, title: 'Цель' },
      {
        kind: 'note',
        x: -920,
        y: -376,
        width: 260,
        height: CARD_H,
        title: 'Цель проекта',
        color: '#dbeafe',
        note: {
          title: 'Цель проекта',
          html: '<h3>Что делаем</h3><p>Одно предложение о том, каким будет результат.</p><h3>Зачем</h3><p>Какая задача решается и для кого.</p>',
        },
      },
      {
        kind: 'note',
        x: -920,
        y: -200,
        width: 260,
        height: 140,
        title: 'Критерии успеха',
        color: '#dcfce7',
        note: {
          title: 'Критерии успеха',
          html: '<ul><li>Как поймём, что получилось</li><li>Что считаем готовым</li></ul>',
        },
      },
      { kind: 'group', x: -600, y: -420, width: 300, height: 580, title: 'Этапы' },
      {
        kind: 'task',
        x: -580,
        y: -376,
        width: 260,
        height: 150,
        title: 'Шаг 1. Разобраться',
        task: {
          title: 'Шаг 1. Разобраться',
          description: 'Собрать вводные и понять ограничения.',
          priority: 'high',
          dueInDays: 3,
          checklist: ['Найти источники', 'Записать вопросы'],
        },
      },
      {
        kind: 'task',
        x: -580,
        y: -210,
        width: 260,
        height: 150,
        title: 'Шаг 2. Сделать прототип',
        task: {
          title: 'Шаг 2. Сделать прототип',
          description: 'Самое простое, что уже можно показать.',
          priority: 'medium',
          dueInDays: 10,
          checklist: ['Черновик', 'Показать близкому человеку'],
        },
      },
      {
        kind: 'task',
        x: -580,
        y: -44,
        width: 260,
        height: 150,
        title: 'Шаг 3. Проверить',
        task: {
          title: 'Шаг 3. Проверить',
          description: 'Сверить результат с критериями успеха.',
          priority: 'low',
          dueInDays: 20,
        },
      },
      { kind: 'group', x: -260, y: -420, width: 300, height: 400, title: 'Ресурсы' },
      {
        kind: 'note',
        x: -240,
        y: -376,
        width: 260,
        height: CARD_H,
        title: 'Люди и помощь',
        color: '#fce7f3',
        note: {
          title: 'Люди и помощь',
          html: '<p>Кто может помочь, кого стоит спросить, у кого уже есть опыт.</p>',
        },
      },
      {
        kind: 'note',
        x: -240,
        y: -200,
        width: 260,
        height: 140,
        title: 'Что понадобится',
        color: '#ede9fe',
        note: {
          title: 'Что понадобится',
          html: '<p>Время, деньги, доступы, инструменты.</p>',
        },
      },
    ],
    edges: [
      { from: 1, to: 3, label: 'начинаем с' },
      { from: 5, to: 2, label: 'сверяем с' },
      { from: 7, to: 1, label: 'помогает' },
    ],
  },
  {
    id: 'retro',
    name: 'Ретроспектива',
    hint: 'Что получилось, что мешало, что попробовать',
    items: [
      { kind: 'group', x: -960, y: -400, width: 300, height: 560, title: 'Что получилось' },
      {
        kind: 'note',
        x: -940,
        y: -356,
        width: 260,
        height: CARD_H,
        title: 'Работало хорошо',
        color: '#dcfce7',
        note: {
          title: 'Работало хорошо',
          html: '<p>Что стоит продолжать делать так же.</p>',
        },
      },
      {
        kind: 'note',
        x: -940,
        y: -180,
        width: 260,
        height: CARD_H,
        title: 'Чем довольны',
        color: '#dcfce7',
        note: { title: 'Чем довольны', html: '<p>Моменты, которые хочется запомнить.</p>' },
      },
      { kind: 'group', x: -620, y: -400, width: 300, height: 560, title: 'Что мешало' },
      {
        kind: 'note',
        x: -600,
        y: -356,
        width: 260,
        height: CARD_H,
        title: 'Трудности',
        color: '#fee2e2',
        note: { title: 'Трудности', html: '<p>Где застряли и почему.</p>' },
      },
      {
        kind: 'note',
        x: -600,
        y: -180,
        width: 260,
        height: CARD_H,
        title: 'Что отняло время',
        color: '#fee2e2',
        note: { title: 'Что отняло время', html: '<p>Дела, которые можно было не делать.</p>' },
      },
      { kind: 'group', x: -280, y: -400, width: 300, height: 560, title: 'Что попробовать' },
      {
        kind: 'task',
        x: -260,
        y: -356,
        width: 260,
        height: 150,
        title: 'Идея на следующий раз',
        task: {
          title: 'Идея на следующий раз',
          description: 'Одно изменение, которое проверим в следующий раз.',
          priority: 'medium',
          dueInDays: 7,
          checklist: ['Сформулировать', 'Попробовать'],
        },
      },
      {
        kind: 'note',
        x: -260,
        y: -180,
        width: 260,
        height: CARD_H,
        title: 'Правила на будущее',
        color: '#dbeafe',
        note: {
          title: 'Правила на будущее',
          html: '<p>Договорённости, которые берём с собой.</p>',
        },
      },
    ],
    edges: [{ from: 4, to: 6, label: 'исправляем' }],
  },
  {
    id: 'diary',
    name: 'Дневник дня',
    hint: 'Как прошёл день и что важно завтра',
    items: [
      { kind: 'group', x: -560, y: -380, width: 460, height: 540, title: 'Сегодня' },
      {
        kind: 'note',
        x: -540,
        y: -336,
        width: 420,
        height: 260,
        title: 'Как прошёл день',
        color: '#fef3c7',
        note: {
          title: 'Как прошёл день',
          html: '<p>Пишите свободно, без ограничений: события, мысли, что зацепило.</p>',
        },
      },
      {
        kind: 'note',
        x: -540,
        y: -56,
        width: 420,
        height: 180,
        title: 'За что благодарна',
        color: '#dcfce7',
        note: { title: 'За что благодарна', html: '<p>Три маленькие хорошие вещи.</p>' },
      },
      { kind: 'group', x: -80, y: -380, width: 420, height: 540, title: 'Завтра' },
      {
        kind: 'task',
        x: -60,
        y: -336,
        width: 380,
        height: 190,
        title: 'Три дела на завтра',
        task: {
          title: 'Три дела на завтра',
          description: 'Не больше трёх — так реально сделать.',
          priority: 'medium',
          dueInDays: 1,
          checklist: ['Первое', 'Второе', 'Третье'],
        },
      },
      {
        kind: 'note',
        x: -60,
        y: -126,
        width: 380,
        height: 250,
        title: 'Мысли на будущее',
        color: '#ede9fe',
        note: { title: 'Мысли на будущее', html: '<p>Что хочется не забыть.</p>' },
      },
    ],
    edges: [{ from: 2, to: 4, label: 'выходит из' }],
  },
  {
    id: 'study',
    name: 'Конспект',
    hint: 'Тема, тезисы, примеры и повторение',
    items: [
      {
        kind: 'note',
        x: -900,
        y: -400,
        width: 320,
        height: 200,
        title: 'Тема',
        color: '#dbeafe',
        note: {
          title: 'Тема',
          html: '<p>О чём это и зачем мне знать.</p><p><em>Источник:</em></p>',
        },
      },
      {
        kind: 'note',
        x: -540,
        y: -400,
        width: 360,
        height: 300,
        title: 'Тезисы',
        color: '#fef3c7',
        note: {
          title: 'Тезисы',
          html: '<ol><li>Главная мысль</li><li>Второстепенная</li><li>Деталь</li></ol>',
        },
      },
      {
        kind: 'note',
        x: -140,
        y: -400,
        width: 360,
        height: 300,
        title: 'Примеры и вопросы',
        color: '#fce7f3',
        note: {
          title: 'Примеры и вопросы',
          html: '<p>Свои примеры и то, что осталось непонятным.</p>',
        },
      },
      {
        kind: 'task',
        x: -540,
        y: -60,
        width: 360,
        height: 150,
        title: 'Повторить',
        task: {
          title: 'Повторить',
          description: 'Вспомнить тезисы без подглядывания и проверить себя.',
          priority: 'medium',
          dueInDays: 3,
          checklist: ['Пересказать по памяти', 'Сверить с заметкой'],
        },
      },
    ],
    edges: [
      { from: 1, to: 0, label: 'раскрывает' },
      { from: 2, to: 0, label: 'уточняет' },
    ],
  },
];

export const TEMPLATE_LIST: TemplateInfo[] = TEMPLATES.map((t) => ({
  id: t.id,
  name: t.name,
  hint: t.hint,
  cards: t.items.filter((i) => i.kind !== 'group').length,
}));

/** Готовое содержимое шаблона — чистые данные, без записи в базу. */
export interface TemplateContent {
  notes: Note[];
  tasks: Task[];
  cards: CardNode[];
  edges: CardEdge[];
}

const EMPTY_CONTENT: TemplateContent = { notes: [], tasks: [], cards: [], edges: [] };

/**
 * Собирает карточки, заметки, задачи и связи шаблона.
 * Функция чистая: одинаковый результат при одном и том же `now`,
 * поэтому её можно проверять тестами без IndexedDB.
 */
export function buildTemplate(
  boardId: string,
  templateId: TemplateId,
  now: number = Date.now(),
): TemplateContent {
  const template = TEMPLATES.find((t) => t.id === templateId);
  if (!template || template.items.length === 0) return EMPTY_CONTENT;

  const notes: Note[] = [];
  const tasks: Task[] = [];
  const cards: CardNode[] = [];
  const ids: string[] = [];

  template.items.forEach((item, index) => {
    const id = uid();
    ids[index] = id;

    let noteId: string | undefined;
    let taskId: string | undefined;

    if (item.kind === 'note' && item.note) {
      const note: Note = {
        id: uid(),
        title: item.note.title,
        html: item.note.html ?? '',
        tags: [],
        createdAt: now,
        updatedAt: now,
      };
      notes.push(note);
      noteId = note.id;
    }

    if (item.kind === 'task' && item.task) {
      const spec = item.task;
      const task: Task = {
        id: uid(),
        title: spec.title,
        description: spec.description ?? '',
        priority: spec.priority ?? 'medium',
        status: 'todo',
        checklist: (spec.checklist ?? []).map((text) => ({ id: uid(), text, done: false })),
        tags: [],
        deadline: spec.dueInDays != null ? addDays(now, spec.dueInDays).getTime() : undefined,
        createdAt: now,
      };
      tasks.push(task);
      taskId = task.id;
    }

    cards.push({
      id,
      boardId,
      type: item.kind,
      x: item.x,
      y: item.y,
      width: item.width ?? 260,
      height: item.height ?? CARD_H,
      z: item.kind === 'group' ? -1 : index,
      title: item.title,
      color: item.color,
      noteId,
      taskId,
    });
  });

  const edges: CardEdge[] = template.edges
    .filter((edge) => ids[edge.from] && ids[edge.to])
    .map((edge) => ({
      id: uid(),
      boardId,
      source: ids[edge.from],
      target: ids[edge.to],
      label: edge.label,
      style: 'solid',
    }));

  return { notes, tasks, cards, edges };
}

/** Создаёт содержимое шаблона на доске. Пустой шаблон ничего не пишет. */
export async function applyTemplate(boardId: string, templateId: TemplateId): Promise<void> {
  const { notes, tasks, cards, edges } = buildTemplate(boardId, templateId);
  if (cards.length === 0) return;

  await db.transaction('rw', [db.notes, db.tasks, db.cards, db.edges], async () => {
    if (notes.length) await db.notes.bulkAdd(notes);
    if (tasks.length) await db.tasks.bulkAdd(tasks);
    if (cards.length) await db.cards.bulkAdd(cards);
    if (edges.length) await db.edges.bulkAdd(edges);
  });
}
