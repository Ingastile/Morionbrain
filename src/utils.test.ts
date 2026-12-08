import { describe, expect, it } from 'vitest';
import { bytesToSize, uid } from './utils';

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
