import { describe, expect, it } from 'vitest';
import { hasAllWords, matchSpans, splitQuery, stemWord } from './wordForms';

describe('stemWord', () => {
  it('сводит формы одного слова к общей основе', () => {
    expect(stemWord('недели')).toBe('недел');
    expect(stemWord('неделю')).toBe('недел');
    expect(stemWord('неделя')).toBe('недел');
    expect(stemWord('недель')).toBe('недел');
  });

  it('срезает длинные окончания прилагательных', () => {
    expect(stemWord('столовая')).toBe('столов');
    expect(stemWord('быстрый')).toBe('быстр');
    expect(stemWord('быстрая')).toBe('быстр');
  });

  it('короткие слова не трогает: «поле» не должно стать «пол»', () => {
    expect(stemWord('поле')).toBe('поле');
    expect(stemWord('поля')).toBe('поля');
    expect(stemWord('стол')).toBe('стол');
    expect(stemWord('дом')).toBe('дом');
  });

  it('латиницу и цифры оставляет как есть', () => {
    expect(stemWord('Notes')).toBe('notes');
    expect(stemWord('2026')).toBe('2026');
  });

  it('ё и е — одна буква', () => {
    expect(stemWord('Ёлки')).toBe('елки');
    expect(stemWord('елки')).toBe(stemWord('ёлки'));
  });
});

describe('splitQuery', () => {
  it('убирает знаки, дубли и совсем короткие слова', () => {
    expect(splitQuery('Чек, чек №5')).toEqual(['чек']);
    expect(splitQuery('  ')).toEqual([]);
    // однобуквенные обрывки не считаются словом — «7» отбрасывается
    expect(splitQuery('7 дней')).toEqual(['дней']);
    expect(splitQuery('2026 год')).toEqual(['2026', 'год']);
  });
});

describe('matchSpans', () => {
  it('совпадение по форме подсвечивает слово целиком', () => {
    const spans = matchSpans('Прогулка в парке', 'прогулки');
    expect(spans).toHaveLength(1);
    expect('Прогулка в парке'.slice(spans[0].start, spans[0].end)).toBe('Прогулка');
  });

  it('частичное слово подсвечивает только свою часть', () => {
    const spans = matchSpans('Прогулка в парке', 'прог');
    expect(spans).toHaveLength(1);
    expect('Прогулка в парке'.slice(spans[0].start, spans[0].end)).toBe('Прог');
  });

  it('пустой запрос не даёт совпадений', () => {
    expect(matchSpans('Любой текст', '')).toEqual([]);
  });
});

describe('hasAllWords', () => {
  it('находит слово в другой форме', () => {
    expect(hasAllWords('Купил билеты на неделю вперёд', 'недели')).toBe(true);
    expect(hasAllWords('Книга на полке', 'книги')).toBe(true);
    expect(hasAllWords('Прогулка и фото', 'прогулки')).toBe(true);
  });

  it('не считает однокоренные слова одинаковыми', () => {
    expect(hasAllWords('Стол на кухне', 'столовой')).toBe(false);
    expect(hasAllWords('Купил хлеб', 'недели')).toBe(false);
  });

  it('требует все слова запроса', () => {
    expect(hasAllWords('Схема недели', 'недели схема')).toBe(true);
    expect(hasAllWords('Схема недели', 'недели месяца')).toBe(false);
  });
});
