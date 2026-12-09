// ===== Выжимка и подсветка в результатах поиска =====
// Чистые функции: показываем не начало длинного текста, а кусок вокруг
// найденного слова, и подсвечиваем его. Без DOM — только строки.
// Совпадение ищем с учётом словоформ (wordForms): «недели» подсветит «неделю».

import { matchSpans } from './wordForms';

function collapse(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Кусок текста вокруг первого совпадения с запросом.
 * Если совпадения нет — просто начало текста.
 */
export function snippetAround(text: string, query: string, max = 140): string {
  const flat = collapse(text);
  if (flat.length <= max) return flat;

  const hit = matchSpans(flat, query)[0];
  if (!hit) return `${flat.slice(0, max).trimEnd()}…`;
  const hitLength = hit.end - hit.start;

  // Совпадение ставим не в самое начало, а примерно в первую треть — так виден контекст
  const lead = Math.min(hit.start, Math.floor((max - hitLength) / 3));
  let start = Math.max(0, hit.start - lead);
  let end = Math.min(flat.length, start + max);

  // Не режем слова посередине, если это возможно
  if (start > 0) {
    const space = flat.indexOf(' ', start);
    if (space >= 0 && space < hit.start) start = space + 1;
  }
  if (end < flat.length) {
    const space = flat.lastIndexOf(' ', end);
    if (space > hit.end) end = space;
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
  const spans = matchSpans(text, query);
  if (!spans.length) return [{ text, hit: false }];

  const parts: HighlightPart[] = [];
  let last = 0;
  for (const span of spans) {
    if (span.start > last) parts.push({ text: text.slice(last, span.start), hit: false });
    parts.push({ text: text.slice(span.start, span.end), hit: true });
    last = span.end;
  }
  if (last < text.length) parts.push({ text: text.slice(last), hit: false });
  return parts;
}
