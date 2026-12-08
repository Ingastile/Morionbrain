import { describe, expect, it } from 'vitest';
import { dayLabel, groupPostsByDay } from './feedGroups';
import type { Post } from '../../types';

const now = new Date(2026, 11, 8, 15, 0).getTime();

function post(id: string, at: Date): Post {
  return {
    id,
    text: id,
    images: [],
    visibility: 'me',
    createdAt: at.getTime(),
    updatedAt: at.getTime(),
  };
}

describe('dayLabel', () => {
  it('сегодня и вчера — словами', () => {
    expect(dayLabel(new Date(2026, 11, 8, 9, 0).getTime(), now)).toBe('Сегодня');
    expect(dayLabel(new Date(2026, 11, 7, 23, 59).getTime(), now)).toBe('Вчера');
  });

  it('раньше — числом и месяцем', () => {
    expect(dayLabel(new Date(2026, 11, 5, 10, 0).getTime(), now)).toBe('5 декабря');
  });

  it('другой год — с годом', () => {
    expect(dayLabel(new Date(2025, 11, 31, 10, 0).getTime(), now)).toBe('31 декабря 2025');
  });
});

describe('groupPostsByDay', () => {
  it('склеивает записи одного дня и сохраняет порядок', () => {
    const groups = groupPostsByDay(
      [
        post('a', new Date(2026, 11, 8, 14, 0)),
        post('b', new Date(2026, 11, 8, 9, 0)),
        post('c', new Date(2026, 11, 7, 20, 0)),
        post('d', new Date(2026, 11, 5, 11, 0)),
      ],
      now,
    );
    expect(groups.map((g) => g.posts.map((p) => p.id))).toEqual([['a', 'b'], ['c'], ['d']]);
    expect(groups.map((g) => g.label)).toEqual(['Сегодня', 'Вчера', '5 декабря']);
  });

  it('идёт по порядку и создаёт новую группу, если день вернулся', () => {
    const groups = groupPostsByDay(
      [
        post('a', new Date(2026, 11, 8, 14, 0)),
        post('b', new Date(2026, 11, 6, 14, 0)),
        post('c', new Date(2026, 11, 8, 10, 0)),
      ],
      now,
    );
    expect(groups.map((g) => g.label)).toEqual(['Сегодня', '6 декабря', 'Сегодня']);
  });

  it('пустой список — пустые группы', () => {
    expect(groupPostsByDay([], now)).toEqual([]);
  });
});
