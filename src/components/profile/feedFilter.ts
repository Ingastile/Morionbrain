// ===== Поиск и фильтр по ленте =====
// Чистые функции: по ним решается, какие записи показать. Всё локально,
// поиск идёт по тексту самой записи.
import type { Post } from '../../types';

export type FeedPeriod = 'all' | 'today' | 'yesterday' | 'week' | 'month';

export const FEED_PERIODS: { id: FeedPeriod; label: string }[] = [
  { id: 'all', label: 'Всё' },
  { id: 'today', label: 'Сегодня' },
  { id: 'yesterday', label: 'Вчера' },
  { id: 'week', label: '7 дней' },
  { id: 'month', label: '30 дней' },
];

/** Слова запроса без знаков препинания; короче двух символов не учитываем. */
function queryWords(query: string): string[] {
  return query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= 2);
}

/**
 * Совпадает ли запись с поиском: нужны все слова запроса, порядок не важен.
 * Пустой запрос совпадает со всем.
 */
export function matchesQuery(text: string, query: string): boolean {
  const words = queryWords(query);
  if (words.length === 0) return true;
  const haystack = text.toLowerCase();
  return words.every((word) => haystack.includes(word));
}

/** Попадает ли метка времени в выбранный период. */
export function inPeriod(ts: number, period: FeedPeriod, now = Date.now()): boolean {
  if (period === 'all') return true;
  const date = new Date(ts);
  const today = new Date(now);
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

  if (period === 'today') return date.toDateString() === today.toDateString();
  if (period === 'yesterday') {
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    return date.toDateString() === yesterday.toDateString();
  }
  const days = period === 'week' ? 7 : 30;
  // Считаем от начала дня: «7 дней» — это семь календарных дней, включая сегодняшний
  return ts >= startOfDay(today) - (days - 1) * 24 * 3600 * 1000;
}

/** Записи, подходящие под поиск и период; порядок сохраняется. */
export function filterPosts(
  posts: Post[],
  query: string,
  period: FeedPeriod = 'all',
  now = Date.now(),
): Post[] {
  return posts.filter((p) => inPeriod(p.createdAt, period, now) && matchesQuery(p.text, query));
}

/** Активен ли хоть один фильтр (для подписи «Сбросить» и счётчика). */
export function filtersActive(query: string, period: FeedPeriod): boolean {
  return query.trim() !== '' || period !== 'all';
}
