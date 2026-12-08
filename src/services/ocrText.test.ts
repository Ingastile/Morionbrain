import { describe, expect, it } from 'vitest';
import {
  hasMeaningfulOcrText,
  isOcrCandidate,
  normalizeOcrText,
  ocrSearchText,
  ocrSnippet,
  ocrStatusLabel,
  OCR_TEXT_LIMIT,
} from './ocrText';

describe('isOcrCandidate', () => {
  it('берёт обычные картинки', () => {
    expect(isOcrCandidate({ mime: 'image/png', size: 1000 })).toBe(true);
    expect(isOcrCandidate({ mime: 'image/jpeg', size: 2_000_000 })).toBe(true);
  });

  it('не берёт не-картинки, svg и пустые файлы', () => {
    expect(isOcrCandidate({ mime: 'application/pdf', size: 1000 })).toBe(false);
    expect(isOcrCandidate({ mime: 'image/svg+xml', size: 1000 })).toBe(false);
    expect(isOcrCandidate({ mime: 'image/png', size: 0 })).toBe(false);
    expect(isOcrCandidate({})).toBe(false);
  });

  it('не берёт картинки больше лимита', () => {
    expect(isOcrCandidate({ mime: 'image/png', size: 16 * 1024 * 1024 })).toBe(false);
  });
});

describe('normalizeOcrText', () => {
  it('убирает хвостовые пробелы и лишние пустые строки', () => {
    expect(normalizeOcrText('Привет   \n\n\n\nМир\t\n')).toBe('Привет\n\nМир');
  });

  it('сохраняет переносы строк как они есть', () => {
    expect(normalizeOcrText('строка 1\nстрока 2')).toBe('строка 1\nстрока 2');
  });

  it('нормализует переводы строк CRLF', () => {
    expect(normalizeOcrText('а\r\nб')).toBe('а\nб');
  });

  it('режет слишком длинный текст и ставит многоточие', () => {
    const long = 'а'.repeat(OCR_TEXT_LIMIT + 50);
    const out = normalizeOcrText(long, 100);
    expect(out).toHaveLength(101);
    expect(out.endsWith('…')).toBe(true);
  });

  it('пустой ввод даёт пустую строку', () => {
    expect(normalizeOcrText('   \n\n \t ')).toBe('');
  });
});

describe('ocrSearchText', () => {
  it('складывает переносы в один пробел', () => {
    expect(ocrSearchText('Москва\n\n  улица   Ленина ')).toBe('Москва улица Ленина');
  });
});

describe('ocrSnippet', () => {
  it('обрезает длинный текст', () => {
    expect(ocrSnippet('а'.repeat(200), 20)).toHaveLength(21);
  });

  it('короткий текст не трогает', () => {
    expect(ocrSnippet('коротко', 20)).toBe('коротко');
  });
});

describe('hasMeaningfulOcrText', () => {
  it('настоящий текст считается текстом', () => {
    expect(hasMeaningfulOcrText('Привет')).toBe(true);
    expect(hasMeaningfulOcrText('Итого: 1250 руб.')).toBe(true);
    expect(hasMeaningfulOcrText('42')).toBe(true);
  });

  it('мусор из палок и одиночных символов — нет', () => {
    expect(hasMeaningfulOcrText('')).toBe(false);
    expect(hasMeaningfulOcrText('| ! l i 1 . ,')).toBe(false);
  });
});

describe('ocrStatusLabel', () => {
  it('переводит известные статусы', () => {
    expect(ocrStatusLabel('recognizing text')).toBe('Читаю текст');
  });

  it('на незнакомый статус не падает', () => {
    expect(ocrStatusLabel('что-то новое')).toBe('Работаю');
  });
});
