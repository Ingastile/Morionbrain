import { describe, expect, it } from 'vitest';
import { filterPosts, filtersActive, inPeriod, matchesQuery } from './feedFilter';
import type { Post } from '../../types';

const now = new Date(2026, 11, 8, 15, 0).getTime();

function post(id: string, text: string, at: Date): Post {
  return {
    id,
    text,
    images: [],
    visibility: 'me',
    createdAt: at.getTime(),
    updatedAt: at.getTime(),
  };
}

const posts = [
  post('a', 'Разобрал входящие, доска «Неделя» дышит', new Date(2026, 11, 8, 10, 0)),
  post('b', 'Схема недели: три блока по два часа', new Date(2026, 11, 7, 20, 0)),
  post('c', 'Прогулка и фото для памяти', new Date(2026, 11, 5, 11, 0)),
  post('d', 'Старая запись про неделю', new Date(2026, 10, 1, 9, 0)),
];

describe('matchesQuery', () => {
  it('ищет без регистра и по части слова', () => {
    expect(matchesQuery('Разобрал входящие', 'входящ')).toBe(true);
    expect(matchesQuery('Разобрал входящие', 'РАЗОБРАЛ')).toBe(true);
  });

  it('находит слово в другой форме', () => {
    expect(matchesQuery('Планы на неделю вперёд', 'недели')).toBe(true);
    expect(matchesQuery('Планы на неделю вперёд', 'неделя')).toBe(true);
    expect(matchesQuery('Книга на полке', 'книги')).toBe(true);
  });

  it('не считает однокоренные слова одинаковыми', () => {
    expect(matchesQuery('Стол на кухне', 'столовой')).toBe(false);
  });

  it('нужны все слова, порядок не важен', () => {
    expect(matchesQuery('Схема недели', 'недели схема')).toBe(true);
    expect(matchesQuery('Схема недели', 'схема месяца')).toBe(false);
  });

  it('пустой запрос совпадает со всем', () => {
    expect(matchesQuery('что угодно', '')).toBe(true);
    expect(matchesQuery('что угодно', '   ')).toBe(true);
  });

  it('однобуквенные обрывки не считаются словом', () => {
    expect(matchesQuery('Схема недели', 'с')).toBe(true);
    expect(matchesQuery('Схема недели', 'я')).toBe(true);
  });
});

describe('inPeriod', () => {
  it('«Всё» пропускает любой год', () => {
    expect(inPeriod(new Date(2020, 0, 1).getTime(), 'all', now)).toBe(true);
  });

  it('сегодня и вчера — по календарным дням', () => {
    expect(inPeriod(new Date(2026, 11, 8, 0, 5).getTime(), 'today', now)).toBe(true);
    expect(inPeriod(new Date(2026, 11, 7, 23, 55).getTime(), 'today', now)).toBe(false);
    expect(inPeriod(new Date(2026, 11, 7, 23, 55).getTime(), 'yesterday', now)).toBe(true);
  });

  it('7 и 30 дней считаются от начала сегодняшнего дня', () => {
    expect(inPeriod(new Date(2026, 11, 2, 12, 0).getTime(), 'week', now)).toBe(true);
    expect(inPeriod(new Date(2026, 11, 1, 12, 0).getTime(), 'week', now)).toBe(false);
    expect(inPeriod(new Date(2026, 10, 20, 12, 0).getTime(), 'month', now)).toBe(true);
    expect(inPeriod(new Date(2026, 10, 1, 12, 0).getTime(), 'month', now)).toBe(false);
  });
});

describe('filterPosts', () => {
  it('фильтрует по запросу и периоду вместе', () => {
    // «недели» теперь находит и «Неделя», и «неделю» — это одна словоформа
    expect(filterPosts(posts, 'недели', 'all', now).map((p) => p.id)).toEqual(['a', 'b', 'd']);
    expect(filterPosts(posts, 'недели', 'today', now).map((p) => p.id)).toEqual(['a']);
    expect(filterPosts(posts, '', 'yesterday', now).map((p) => p.id)).toEqual(['b']);
  });

  it('без фильтров возвращает всё в исходном порядке', () => {
    expect(filterPosts(posts, '', 'all', now).map((p) => p.id)).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('filtersActive', () => {
  it('понимает, включён ли хоть один фильтр', () => {
    expect(filtersActive('', 'all')).toBe(false);
    expect(filtersActive('  ', 'all')).toBe(false);
    expect(filtersActive('схема', 'all')).toBe(true);
    expect(filtersActive('', 'week')).toBe(true);
  });
});
