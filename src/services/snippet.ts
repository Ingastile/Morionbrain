// ===== Выжимка и подсветка в результатах поиска =====
// Чистые функции: показываем не начало длинного текста, а кусок вокруг
// найденного слова, и подсвечиваем его. Без DOM — только строки.

/** Слова запроса, по которым имеет смысл искать совпадение (короче 2 букв — мимо). */
function queryWords(query: string): string[] {
  const words = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 2);
  // Длинные слова точнее, поэтому ищем сначала их
  return [...new Set(words)].sort((a, b) => b.length - a.length);
}

function collapse(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Первое вхождение любого слова запроса: {index, length} или null. */
function firstHit(lowerText: string, words: string[]): { index: number; length: number } | null {
  for (const word of words) {
    const index = lowerText.indexOf(word);
    if (index >= 0) return { index, length: word.length };
  }
  return null;
}

/**
 * Кусок текста вокруг первого совпадения с запросом.
 * Если совпадения нет — просто начало текста.
 */
export function snippetAround(text: string, query: string, max = 140): string {
  const flat = collapse(text);
  if (flat.length <= max) return flat;

  const hit = firstHit(flat.toLowerCase(), queryWords(query));
  if (!hit) return `${flat.slice(0, max).trimEnd()}…`;

  // Совпадение ставим не в самое начало, а примерно в первую треть — так виден контекст
  const lead = Math.min(hit.index, Math.floor((max - hit.length) / 3));
  let start = Math.max(0, hit.index - lead);
  let end = Math.min(flat.length, start + max);

  // Не режем слова посередине, если это возможно
  if (start > 0) {
    const space = flat.indexOf(' ', start);
    if (space >= 0 && space < hit.index) start = space + 1;
  }
  if (end < flat.length) {
    const space = flat.lastIndexOf(' ', end);
    if (space > hit.index + hit.length) end = space;
  }

  const core = flat.slice(start, end).trim();
  return `${start > 0 ? '…' : ''}${core}${end < flat.length ? '…' : ''}`;
}

export interface HighlightPart {
  text: string;
  /** Совпало с запросом — это стоит выделить */
  hit: boolean;
}

/**
 * Режет текст на куски, помеченные как совпадение и как обычный текст.
 * Возвращает готовые данные для рендера без dangerouslySetInnerHTML.
 */
export function highlightParts(text: string, query: string): HighlightPart[] {
  const words = queryWords(query);
  if (!words.length || !text) return [{ text, hit: false }];

  const re = new RegExp(`(${words.map(escapeRegExp).join('|')})`, 'giu');
  const parts: HighlightPart[] = [];
  let last = 0;
  for (const match of text.matchAll(re)) {
    const index = match.index ?? 0;
    if (index > last) parts.push({ text: text.slice(last, index), hit: false });
    parts.push({ text: match[0], hit: true });
    last = index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), hit: false });
  return parts.length ? parts : [{ text, hit: false }];
}
