import { describe, expect, it } from 'vitest';
import { bytesToSize, pluralRu, postClockLabel, uid } from './utils';

describe('bytesToSize', () => {
  it('переводит байты, килобайты и мегабайты', () => {
    expect(bytesToSize(0)).toBe('0 Б');
    expect(bytesToSize(512)).toBe('512 Б');
    expect(bytesToSize(1536)).toBe('1.5 КБ');
    expect(bytesToSize(5 * 1024 * 1024)).toBe('5.0 МБ');
  });
});

describe('uid', () => {
  it('возвращает непустые уникальные идентификаторы', () => {
    const ids = new Set(Array.from({ length: 500 }, () => uid()));
    expect(ids.size).toBe(500);
    for (const id of ids) expect(id.length).toBeGreaterThan(8);
  });
});

describe('pluralRu', () => {
  it('склоняет по числу', () => {
    const forms: [string, string, string] = ['запись', 'записи', 'записей'];
    expect(pluralRu(1, forms)).toBe('запись');
    expect(pluralRu(2, forms)).toBe('записи');
    expect(pluralRu(4, forms)).toBe('записи');
    expect(pluralRu(5, forms)).toBe('записей');
    expect(pluralRu(11, forms)).toBe('записей');
    expect(pluralRu(21, forms)).toBe('запись');
    expect(pluralRu(0, forms)).toBe('записей');
  });
});

describe('postClockLabel', () => {
  // 8 декабря 2026, 15:00 по местному времени
  const now = new Date(2026, 11, 8, 15, 0).getTime();
  const minutesAgo = (m: number) => now - m * 60_000;

  it('совсем свежее — «только что»', () => {
    expect(postClockLabel(now - 10_000, now)).toBe('только что');
  });

  it('считает минуты со склонением', () => {
    expect(postClockLabel(minutesAgo(1), now)).toBe('1 минуту назад');
    expect(postClockLabel(minutesAgo(3), now)).toBe('3 минуты назад');
    expect(postClockLabel(minutesAgo(42), now)).toBe('42 минуты назад');
  });

  it('старше часа — только часы и минуты (день показывает разделитель)', () => {
    expect(postClockLabel(new Date(2026, 11, 8, 9, 5).getTime(), now)).toBe('09:05');
    expect(postClockLabel(new Date(2026, 11, 5, 7, 46).getTime(), now)).toBe('07:46');
  });

  it('время из будущего не ломает подпись', () => {
    expect(postClockLabel(now + 60_000, now)).toBe('только что');
  });
});
