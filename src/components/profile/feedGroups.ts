// ===== Группировка ленты по дням =====
// Записи идут от новых к старым. Разделители «Сегодня», «Вчера», «5 декабря»
// дают глазу опору: где кончается сегодняшний день и начинается вчерашний.
import { format, isSameDay } from 'date-fns';
import { ru } from 'date-fns/locale';
import type { Post } from '../../types';

export interface FeedGroup {
  /** Ключ дня: локальная дата без времени, годится для key в React */
  key: string;
  label: string;
  posts: Post[];
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

/** Подпись дня: «Сегодня», «Вчера», «5 декабря», для другого года — с годом. */
export function dayLabel(ts: number, now = Date.now()): string {
  const date = new Date(ts);
  const today = new Date(now);
  if (isSameDay(date, today)) return 'Сегодня';
  // «Вчера» считаем от переданного now, а не от реальных часов: иначе подпись
  // зависит от того, когда её показали, и тест на конкретную дату ломается сам.
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (isSameDay(date, yesterday)) return 'Вчера';
  if (date.getFullYear() === today.getFullYear()) {
    return format(date, 'd MMMM', { locale: ru });
  }
  return format(date, 'd MMMM yyyy', { locale: ru });
}

/**
 * Собирает записи в группы по дням, сохраняя порядок.
 * Пустой список — пустые группы: интерфейс сам покажет заглушку.
 */
export function groupPostsByDay(posts: Post[], now = Date.now()): FeedGroup[] {
  const groups: FeedGroup[] = [];
  for (const post of posts) {
    const key = dayKey(new Date(post.createdAt));
    const last = groups[groups.length - 1];
    if (last && last.key === key) {
      last.posts.push(post);
    } else {
      groups.push({ key, label: dayLabel(post.createdAt, now), posts: [post] });
    }
  }
  return groups;
}
