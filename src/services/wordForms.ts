// ===== Словоформы без словарей =====
// Поиск по ленте должен находить слово в другой форме: «недели» → «неделю»,
// «книги» → «книга». Полная морфология без словаря невозможна, поэтому идём
// простым путём: срезаем у слова окончание и сравниваем основы — у форм одного
// слова основа общая.
//
// Ограничения честные: у глаголов и исключений основа может отличаться
// («бежать» → «бежит»), а короткие слова (основа короче четырёх букв) не режем,
// чтобы «поле» не превращалось в «пол». Точное вхождение слова при этом
// продолжает работать как раньше.

/** Окончания, которые срезаем. Сначала длинные: «иями» раньше, чем «и». */
const ENDINGS = [
  'иями',
  'ями',
  'ами',
  'ов',
  'ев',
  'ей',
  'ой',
  'ий',
  'ый',
  'ая',
  'яя',
  'ое',
  'ее',
  'ые',
  'ие',
  'ам',
  'ям',
  'ах',
  'ях',
  'ом',
  'ем',
  'ью',
  'ию',
  'ия',
  'ии',
  'а',
  'я',
  'о',
  'е',
  'у',
  'ю',
  'ы',
  'и',
  'ь',
  'й',
];

/** Основа короче четырёх букв — слишком грубо: «коты» пусть остаются «коты». */
const MIN_STEM = 4;

const CYRILLIC = /[а-яё]/u;
/** Слово — цепочка букв или цифр: знаки препинания не склеиваем. */
const TOKEN = /[\p{L}\p{N}]+/gu;

/** Нижний регистр и ё → е: «ёлка» и «елка» — одно слово. */
function normalize(word: string): string {
  return word.toLowerCase().replace(/ё/gu, 'е');
}

/** Слова запроса: короче двух символов не учитываем. */
export function splitQuery(query: string): string[] {
  return [
    ...new Set(
      normalize(query)
        .split(/[^\p{L}\p{N}]+/u)
        .filter((word) => word.length >= 2),
    ),
  ];
}

/**
 * Основа слова. Для не-кириллицы (латиница, цифры) ничего не срезаем:
 * правила рассчитаны на русские окончания.
 */
export function stemWord(word: string): string {
  const w = normalize(word);
  if (!CYRILLIC.test(w)) return w;
  for (const ending of ENDINGS) {
    if (!w.endsWith(ending)) continue;
    const stem = w.slice(0, -ending.length);
    return stem.length >= MIN_STEM ? stem : w;
  }
  return w;
}

export interface WordSpan {
  start: number;
  end: number;
}

/**
 * Куски текста, которые совпали с запросом.
 *
 * Слово считается найденным, если оно содержит слово запроса как часть
 * (печатают же «прог» вместо «прогулка») или если совпали основы.
 * Точное вхождение отдаётся узким куском, совпадение по основе — целым словом.
 */
export function matchSpans(text: string, query: string): WordSpan[] {
  const words = splitQuery(query);
  if (words.length === 0 || !text) return [];
  const stems = new Set(words.map(stemWord));
  const spans: WordSpan[] = [];
  for (const match of text.matchAll(TOKEN)) {
    const token = match[0];
    const start = match.index ?? 0;
    const lower = normalize(token);
    // Самое раннее вхождение одного из слов запроса внутри слова
    let best: { at: number; length: number } | null = null;
    for (const word of words) {
      const at = lower.indexOf(word);
      if (at < 0) continue;
      if (!best || at < best.at) best = { at, length: word.length };
    }
    if (best) {
      spans.push({ start: start + best.at, end: start + best.at + best.length });
    } else if (stems.has(stemWord(lower))) {
      spans.push({ start, end: start + token.length });
    }
  }
  return spans;
}

/** Есть ли в тексте все слова запроса (пустой запрос совпадает со всем). */
export function hasAllWords(text: string, query: string): boolean {
  const words = splitQuery(query);
  if (words.length === 0) return true;
  const lower = normalize(text ?? '');
  const stems = new Set<string>();
  for (const match of lower.matchAll(TOKEN)) stems.add(stemWord(match[0]));
  return words.every((word) => lower.includes(word) || stems.has(stemWord(word)));
}
