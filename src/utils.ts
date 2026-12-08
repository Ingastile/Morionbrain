// ===== Общие утилиты =====
import { format } from 'date-fns';

export const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

/** true, если код выполняется внутри Tauri WebView */
export const isTauri = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export function stripHtml(html: string): string {
  // Блочные теги разделяем пробелом, иначе текст соседних абзацев слипается
  const spaced = html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|blockquote|tr|td|th|section|article|ul|ol)>/gi, '$& ');
  const d = document.createElement('div');
  d.innerHTML = spaced;
  return (d.textContent ?? '').replace(/\s+/g, ' ').trim();
}

export function bytesToSize(n: number): string {
  if (n < 1024) return `${n} Б`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} КБ`;
  return `${(n / (1024 * 1024)).toFixed(1)} МБ`;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [head, body] = dataUrl.split(',');
  const mime = /data:(.*?);/.exec(head)?.[1] ?? 'application/octet-stream';
  const bin = atob(body);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

export function debounce<A extends unknown[]>(fn: (...args: A) => void, ms: number) {
  let t: ReturnType<typeof setTimeout> | undefined;
  return (...args: A) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

/** Прозрачный пиксель — заглушка превью до первого сохранения рисунка */
export const EMPTY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

/**
 * Русское склонение по числу: pluralRu(3, ['запись', 'записи', 'записей']) → 'записи'.
 * Порядок форм: одна, две-четыре, много.
 */
export function pluralRu(n: number, forms: [string, string, string]): string {
  const abs = Math.abs(Math.trunc(n));
  const tail100 = abs % 100;
  const tail10 = abs % 10;
  if (tail100 >= 11 && tail100 <= 14) return forms[2];
  if (tail10 === 1) return forms[0];
  if (tail10 >= 2 && tail10 <= 4) return forms[1];
  return forms[2];
}

/**
 * Время записи внутри дня: для свежих записей — «только что» / «12 минут назад»,
 * для остальных — просто часы. Сам день показывает разделитель группы в ленте.
 */
export function postClockLabel(ts: number, now = Date.now()): string {
  const diffMs = Math.max(0, now - ts);
  const minutes = Math.round(diffMs / 60_000);

  if (diffMs < 45_000) return 'только что';
  if (minutes < 60) return `${minutes} ${pluralRu(minutes, ['минуту', 'минуты', 'минут'])} назад`;
  return format(new Date(ts), 'HH:mm');
}

export const CARD_COLORS = ['#fef3c7', '#dbeafe', '#dcfce7', '#fce7f3', '#ede9fe', '#fee2e2'];
export const BOARD_COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899'];
