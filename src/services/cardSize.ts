// ===== Подпись размера карточки =====
// Пока карточку тянут за угол, рядом висит «360 × 240» — как в графическом
// редакторе. Формат держим отдельно от DOM: так его можно проверить тестом.

/**
 * Размер карточки для подсказки: целые пиксели через знак умножения.
 * Мусорные значения (NaN, бесконечность) не должны лезть в интерфейс —
 * показываем ноль вместо «NaN × Infinity».
 */
export function formatCardSize(width: number, height: number): string {
  const w = Number.isFinite(width) ? Math.max(0, Math.round(width)) : 0;
  const h = Number.isFinite(height) ? Math.max(0, Math.round(height)) : 0;
  return `${w} × ${h}`;
}
