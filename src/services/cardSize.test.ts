import { describe, expect, it } from 'vitest';
import { formatCardSize } from './cardSize';

describe('formatCardSize', () => {
  it('целые пиксели показывает как есть', () => {
    expect(formatCardSize(360, 240)).toBe('360 × 240');
  });

  it('округляет дробные размеры — тянут мышью, там всегда доли', () => {
    expect(formatCardSize(359.6, 240.4)).toBe('360 × 240');
    expect(formatCardSize(259.5, 89.49)).toBe('260 × 89');
  });

  it('не пускает в интерфейс NaN и бесконечность', () => {
    expect(formatCardSize(Number.NaN, 120)).toBe('0 × 120');
    expect(formatCardSize(Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY)).toBe('0 × 0');
  });

  it('отрицательный размер превращает в ноль', () => {
    expect(formatCardSize(-12, 90)).toBe('0 × 90');
  });
});
