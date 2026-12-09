import { describe, expect, it } from 'vitest';
import {
  MAX_EMBED_IMAGE_BYTES,
  borderPoint,
  buildBoardHtml,
  escapeHtml,
  htmlSnapshotFileName,
  plainTextFromHtml,
} from './boardHtml';
import type { Attachment, CardEdge, CardNode, Note, Task } from '../types';

const exportedAt = new Date(2026, 11, 9, 10, 0).getTime();

function card(patch: Partial<CardNode> & Pick<CardNode, 'id' | 'type'>): CardNode {
  return {
    boardId: 'board-1',
    x: 0,
    y: 0,
    width: 260,
    height: 160,
    z: 0,
    ...patch,
  };
}

function note(id: string, title: string, html: string): Note {
  return { id, title, html, tags: [], createdAt: exportedAt, updatedAt: exportedAt };
}

function attachment(patch: Partial<Attachment> & Pick<Attachment, 'id' | 'fileName'>): Attachment {
  return {
    parentId: 'card-1',
    parentType: 'card',
    mime: 'image/png',
    size: 1024,
    createdAt: exportedAt,
    ...patch,
  };
}

function baseInput() {
  const noteCard = card({
    id: 'card-1',
    type: 'note',
    noteId: 'note-1',
    x: 0,
    y: 0,
    color: '#fef3c7',
  });
  const taskCard = card({ id: 'card-2', type: 'task', taskId: 'task-1', x: 400, y: 120 });
  return {
    board: { name: 'Моя доска' },
    cards: [noteCard, taskCard],
    edges: [] as CardEdge[],
    notes: [note('note-1', 'План', '<p>Купить хлеб</p><p>и молоко</p>')],
    tasks: [
      {
        id: 'task-1',
        title: 'Позвонить',
        description: '',
        deadline: new Date(2026, 11, 20).getTime(),
        priority: 'high',
        status: 'todo',
        checklist: [],
        tags: [],
        createdAt: exportedAt,
      } satisfies Task,
    ],
    drawings: [],
    attachments: [] as Attachment[],
    exportedAt,
  };
}

describe('escapeHtml', () => {
  it('закрывает теги и кавычки', () => {
    expect(escapeHtml('<script>alert("x")</script>')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;',
    );
    expect(escapeHtml("O'Reilly & sons")).toBe('O&#39;Reilly &amp; sons');
  });
});

describe('plainTextFromHtml', () => {
  it('склеивает абзацы и снимает разметку', () => {
    expect(plainTextFromHtml('<p>Купить хлеб</p><p>и молоко</p>')).toBe('Купить хлеб и молоко');
    expect(plainTextFromHtml('<h2>Заголовок</h2><p>текст</p><br>ещё')).toBe('Заголовок текст ещё');
  });

  it('раскрывает сущности', () => {
    expect(plainTextFromHtml('Чай&nbsp;&amp;&nbsp;кофе')).toBe('Чай & кофе');
  });
});

describe('htmlSnapshotFileName', () => {
  it('приводит имя доски к безопасному имени файла', () => {
    expect(htmlSnapshotFileName('Моя доска')).toBe('board-Моя-доска.html');
    expect(htmlSnapshotFileName('План/2026: итоги?')).toBe('board-План-2026--итоги-.html');
    expect(htmlSnapshotFileName('   ')).toBe('board-без-названия.html');
  });
});

describe('borderPoint', () => {
  const wide = card({ id: 'c', type: 'note', x: 0, y: 0, width: 260, height: 160 });

  it('упирается в правый край, когда цель справа', () => {
    const p = borderPoint(wide, 0, 0, { x: 600, y: 80 }, 4);
    expect(Math.round(p.x)).toBe(264);
    expect(Math.round(p.y)).toBe(80);
  });

  it('упирается в нижний край, когда цель снизу', () => {
    const p = borderPoint(wide, 0, 0, { x: 130, y: 600 }, 4);
    expect(Math.round(p.x)).toBe(130);
    expect(Math.round(p.y)).toBe(164);
  });

  it('совпадающая точка остаётся центром', () => {
    expect(borderPoint(wide, 0, 0, { x: 130, y: 80 })).toEqual({ x: 130, y: 80 });
  });
});

describe('buildBoardHtml', () => {
  it('экранирует заголовок доски и вставляет метаданные', () => {
    const html = buildBoardHtml({ ...baseInput(), board: { name: 'Доска <b>Инги</b>' } });
    expect(html).toContain('<title>Доска «Доска &lt;b&gt;Инги&lt;/b&gt;»</title>');
    expect(html).toContain('снимок от 9 декабря 2026, 10:00');
    expect(html).toContain('карточек: 2');
  });

  it('ставит карточки по координатам и сдвигает их в положительную область', () => {
    const input = baseInput();
    input.cards = [
      card({ id: 'card-1', type: 'note', noteId: 'note-1', x: -300, y: -200 }),
      card({ id: 'card-2', type: 'task', taskId: 'task-1', x: 100, y: 0 }),
    ];
    const html = buildBoardHtml(input);
    // minX = -300, pad = 60 → сдвиг 360; minY = -200 → сдвиг 260
    expect(html).toContain('left:60px;top:60px');
    expect(html).toContain('left:460px;top:260px');
  });

  it('показывает текст заметки без разметки и экранирует его', () => {
    const input = baseInput();
    input.notes = [note('note-1', 'Заметка <i>1</i>', '<p>строка &lt;b&gt;жирная&lt;/b&gt;</p>')];
    const html = buildBoardHtml(input);
    expect(html).toContain('Заметка &lt;i&gt;1&lt;/i&gt;');
    expect(html).toContain('строка &lt;b&gt;жирная&lt;/b&gt;');
  });

  it('вшивает картинку как dataURL и ставит заглушку без неё', () => {
    const input = baseInput();
    input.cards = [
      card({ id: 'card-1', type: 'image', attachmentId: 'att-1', width: 300, height: 200 }),
      card({ id: 'card-2', type: 'image', attachmentId: 'att-2' }),
    ];
    input.attachments = [
      attachment({ id: 'att-1', fileName: 'photo.png', dataUrl: 'data:image/png;base64,AAAA' }),
      attachment({ id: 'att-2', fileName: 'broken.png' }),
    ];
    const html = buildBoardHtml(input);
    expect(html).toContain('<img src="data:image/png;base64,AAAA"');
    expect(html).toContain('картинка не вшита');
  });

  it('не вшивает слишком большую картинку', () => {
    const input = baseInput();
    input.cards = [card({ id: 'card-1', type: 'image', attachmentId: 'att-1' })];
    input.attachments = [
      attachment({
        id: 'att-1',
        fileName: 'huge.png',
        dataUrl: `data:image/png;base64,${'a'.repeat(MAX_EMBED_IMAGE_BYTES * 1.4 + 10)}`,
      }),
    ];
    const html = buildBoardHtml(input);
    expect(html).toContain('картинка слишком большая');
  });

  it('рисует связь по границам карточек и подписывает её', () => {
    const input = baseInput();
    input.edges = [
      {
        id: 'edge-1',
        boardId: 'board-1',
        source: 'card-1',
        target: 'card-2',
        label: 'зависит от',
        style: 'dashed',
      },
    ];
    const html = buildBoardHtml(input);
    // card-1: 60..320 по x, 60..220 по y; card-2: 460..720, 180..340
    // Линия выходит из правого края первой и входит в левый край второй
    expect(html).toMatch(/<line x1="32[0-9]" y1="1[0-9][0-9]" x2="45[0-9]" y2="2[0-9][0-9]"/);
    expect(html).toContain('marker-end="url(#arrow)"');
    expect(html).toContain('stroke-dasharray="6 5"');
    expect(html).toContain('зависит от');
  });

  it('подписывает задачу статусом, сроком и приоритетом', () => {
    const html = buildBoardHtml(baseInput());
    expect(html).toContain('Позвонить');
    expect(html).toContain('Сделать · 20.12.2026 · Высокий');
  });

  it('не тянет ничего из сети: снимок автономен', () => {
    const input = baseInput();
    input.cards.push(card({ id: 'card-3', type: 'note', noteId: 'note-1' }));
    const html = buildBoardHtml(input);
    expect(html).not.toMatch(/https?:\/\//);
    expect(html).not.toContain('<link');
    expect(html).not.toContain('@import');
  });
});
