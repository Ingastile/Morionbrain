import { describe, expect, it } from 'vitest';
import { buildTemplate, TEMPLATE_LIST } from './templates';

// Фиксированная «сейчас»: так дедлайны в тестах детерминированы
const NOW = Date.UTC(2026, 11, 7, 12, 0, 0);
const BOARD_ID = 'board-42';

describe('TEMPLATE_LIST', () => {
  it('содержит пять шаблонов с уникальными id и подписями', () => {
    expect(TEMPLATE_LIST).toHaveLength(5);
    expect(new Set(TEMPLATE_LIST.map((t) => t.id)).size).toBe(5);
    for (const template of TEMPLATE_LIST) {
      expect(template.name.length).toBeGreaterThan(0);
      expect(template.hint.length).toBeGreaterThan(0);
    }
  });

  it('пустой шаблон не создаёт ни карточек, ни связей', () => {
    const content = buildTemplate(BOARD_ID, 'empty', NOW);
    expect(content.cards).toEqual([]);
    expect(content.edges).toEqual([]);
    expect(content.notes).toEqual([]);
    expect(content.tasks).toEqual([]);
  });
});

describe('buildTemplate', () => {
  const content = buildTemplate(BOARD_ID, 'project', NOW);

  it('все карточки принадлежат доске и имеют уникальные id', () => {
    expect(content.cards.length).toBeGreaterThan(0);
    expect(new Set(content.cards.map((card) => card.id)).size).toBe(content.cards.length);
    for (const card of content.cards) expect(card.boardId).toBe(BOARD_ID);
  });

  it('карточки ссылаются только на существующие заметки и задачи', () => {
    const noteIds = new Set(content.notes.map((note) => note.id));
    const taskIds = new Set(content.tasks.map((task) => task.id));
    expect(noteIds.size).toBeGreaterThan(0);
    expect(taskIds.size).toBeGreaterThan(0);

    for (const card of content.cards) {
      if (card.noteId) expect(noteIds.has(card.noteId)).toBe(true);
      if (card.taskId) expect(taskIds.has(card.taskId)).toBe(true);
    }
  });

  it('связи соединяют существующие карточки этой же доски', () => {
    const cardIds = new Set(content.cards.map((card) => card.id));
    expect(content.edges.length).toBeGreaterThan(0);
    for (const edge of content.edges) {
      expect(cardIds.has(edge.source)).toBe(true);
      expect(cardIds.has(edge.target)).toBe(true);
      expect(edge.boardId).toBe(BOARD_ID);
    }
  });

  it('задачи получают дедлайн в будущем и чек-лист с id', () => {
    expect(content.tasks.length).toBeGreaterThan(0);
    const withDeadline = content.tasks.filter((task) => task.deadline != null);
    expect(withDeadline.length).toBeGreaterThan(0);

    for (const task of withDeadline) expect(task.deadline).toBeGreaterThan(NOW);
    for (const task of content.tasks) {
      expect(task.status).toBe('todo');
      expect(task.createdAt).toBe(NOW);
      for (const item of task.checklist) expect(item.id.length).toBeGreaterThan(0);
    }
  });

  it('группы уходят под карточки, обычные карточки — над ними', () => {
    const groups = content.cards.filter((card) => card.type === 'group');
    const others = content.cards.filter((card) => card.type !== 'group');
    expect(groups.length).toBeGreaterThan(0);
    expect(others.length).toBeGreaterThan(0);

    for (const group of groups) expect(group.z).toBe(-1);
    for (const card of others) expect(card.z).toBeGreaterThanOrEqual(0);
  });
});
