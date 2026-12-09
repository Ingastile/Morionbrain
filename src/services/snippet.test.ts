import { describe, expect, it } from 'vitest';
import { highlightParts, snippetAround } from './snippet';

describe('snippetAround', () => {
  it('короткий текст отдаёт целиком', () => {
    expect(snippetAround('Чек из магазина', 'чек')).toBe('Чек из магазина');
  });

  it('складывает переносы и лишние пробелы', () => {
    expect(snippetAround('Молоко  2.5%\n\nХлеб', 'хлеб')).toBe('Молоко 2.5% Хлеб');
  });

  it('обрезает длинный текст с конца, если совпадение в начале', () => {
    const text = `молоко ${'дальше '.repeat(60)}`;
    const out = snippetAround(text, 'молоко', 100);
    expect(out.startsWith('молоко')).toBe(true);
    expect(out.endsWith('…')).toBe(true);
    expect(out.length).toBeLessThanOrEqual(101);
  });

  it('показывает кусок вокруг совпадения в середине текста', () => {
    const text = `${'начало '.repeat(40)}молоко в конце чека ${'хвост '.repeat(40)}`;
    const out = snippetAround(text, 'молоко', 80);
    expect(out).toContain('молоко');
    expect(out.startsWith('…')).toBe(true);
    expect(out.length).toBeLessThanOrEqual(81);
  });

  it('без совпадения отдаёт начало текста', () => {
    const text = 'слово '.repeat(60);
    const out = snippetAround(text, 'молоко', 60);
    expect(out.startsWith('слово')).toBe(true);
    expect(out.endsWith('…')).toBe(true);
  });

  it('находит совпадение в другой форме', () => {
    const text = `${'начало '.repeat(40)}неделю вперёд ${'хвост '.repeat(40)}`;
    const out = snippetAround(text, 'недели', 80);
    expect(out).toContain('неделю');
  });

  it('не падает на спецсимволах в запросе', () => {
    const text = `итого 1250 руб. ${'ещё '.repeat(40)}`;
    expect(() => snippetAround(text, '(итого 2.5%', 40)).not.toThrow();
    expect(snippetAround(text, 'руб', 40)).toContain('руб');
  });

  it('пустой запрос не ломает выжимку', () => {
    const out = snippetAround('просто текст '.repeat(20), '', 40);
    expect(out.startsWith('просто текст')).toBe(true);
  });
});

describe('highlightParts', () => {
  it('помечает совпадение', () => {
    const parts = highlightParts('Молоко 2.5%', 'молоко');
    expect(parts).toEqual([
      { text: 'Молоко', hit: true },
      { text: ' 2.5%', hit: false },
    ]);
  });

  it('находит несколько совпадений и не зависит от регистра', () => {
    const parts = highlightParts('Чек: чек №5', 'чек');
    expect(parts.filter((p) => p.hit)).toHaveLength(2);
    expect(parts.filter((p) => p.hit).map((p) => p.text)).toEqual(['Чек', 'чек']);
  });

  it('без совпадения возвращает один кусок', () => {
    expect(highlightParts('Молоко', 'хлеб')).toEqual([{ text: 'Молоко', hit: false }]);
  });

  it('не ломается на точках и скобках в запросе', () => {
    // «2.5%» распадается на односимвольные куски — их не подсвечиваем,
    // но и падать не должны
    expect(highlightParts('Итого 2.5% (скидка)', '2.5%')).toEqual([
      { text: 'Итого 2.5% (скидка)', hit: false },
    ]);
  });

  it('подсвечивает слово в другой форме', () => {
    const parts = highlightParts('На следующей неделе', 'недели');
    expect(parts.filter((p) => p.hit).map((p) => p.text)).toEqual(['неделе']);
  });

  it('подсвечивает слово из составного запроса', () => {
    const parts = highlightParts('Итого 2.5% скидка', '2.5% скидка');
    expect(parts.some((p) => p.hit && p.text === 'скидка')).toBe(true);
  });

  it('пустой запрос — просто текст', () => {
    expect(highlightParts('текст', '')).toEqual([{ text: 'текст', hit: false }]);
  });
});
