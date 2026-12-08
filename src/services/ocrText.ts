// ===== Текст с картинок: чистка и правила отбора =====
// Здесь только чистые функции без DOM и базы — их удобно тестировать.

/** С какими картинками вообще имеет смысл возиться. */
export const OCR_MAX_BYTES = 15 * 1024 * 1024;

/**
 * Годится ли вложение для распознавания.
 * SVG не трогаем: это не картинка-снимок, а разметка, и PNG из неё для OCR
 * пришлось бы рисовать отдельно — овчинка выделки не стоит.
 */
export function isOcrCandidate(att: { mime?: string; size?: number }): boolean {
  const mime = (att.mime ?? '').toLowerCase();
  if (!mime.startsWith('image/')) return false;
  if (mime === 'image/svg+xml') return false;
  const size = att.size ?? 0;
  return size > 0 && size <= OCR_MAX_BYTES;
}

/** Сколько символов текста храним на одну картинку. */
export const OCR_TEXT_LIMIT = 20_000;

/**
 * Приводит сырой вывод Tesseract к виду, который не стыдно показать:
 * убирает хвостовые пробелы, схлопывает пустые строки, режет хвост по лимиту.
 * Переносы строк сохраняем — так текст читается как текст.
 */
export function normalizeOcrText(raw: string, limit = OCR_TEXT_LIMIT): string {
  const lines = raw
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    // Tesseract любит «висячие» строки из пары символов и мусора
    .filter((line, i, all) => line.trim() !== '' || (i > 0 && all[i - 1].trim() !== ''));

  const text = lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return text.length > limit ? `${text.slice(0, limit).trimEnd()}…` : text;
}

/** Текст для поискового индекса: одна строка, без переносов. */
export function ocrSearchText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

/** Короткая выжимка для подписи под результатом поиска. */
export function ocrSnippet(raw: string, max = 120): string {
  const text = ocrSearchText(raw);
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

/** Есть ли в тексте хоть слово: строки из «i», «!», «|» текстом не считаем. */
export function hasMeaningfulOcrText(raw: string): boolean {
  return /[\p{L}\p{N}]{2,}/u.test(raw);
}

/** Человеческие подписи для статусов Tesseract. */
const STATUS_LABELS: Record<string, string> = {
  'loading tesseract core': 'Загружаю движок распознавания',
  'initializing tesseract': 'Готовлю движок',
  'loading language traineddata': 'Загружаю языковую модель',
  'initializing api': 'Настраиваю распознавание',
  'recognizing text': 'Читаю текст',
};

export function ocrStatusLabel(status: string): string {
  return STATUS_LABELS[status] ?? 'Работаю';
}
