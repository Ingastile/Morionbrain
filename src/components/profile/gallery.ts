// ===== Раскладка картинок в записи =====
// Правило простое и предсказуемое: одна картинка — во всю ширину стены,
// две — рядом, четыре — сеткой 2×2, остальное — по три в ряд.
// Больше девяти не показываем: на девятой стоит счётчик «+N», остальные
// открываются в просмотрщике.

export interface GalleryPlan {
  /** Колонок в сетке; 1 — картинка во всю ширину */
  columns: 1 | 2 | 3;
  /** Сколько картинок показать на стене */
  visible: number;
  /** Сколько спрятано за счётчиком */
  hidden: number;
}

export function galleryPlan(count: number): GalleryPlan {
  const total = Math.max(0, Math.trunc(count));
  if (total <= 1) return { columns: 1, visible: total, hidden: 0 };
  if (total === 2) return { columns: 2, visible: 2, hidden: 0 };
  if (total === 3) return { columns: 3, visible: 3, hidden: 0 };
  if (total === 4) return { columns: 2, visible: 4, hidden: 0 };
  if (total <= 9) return { columns: 3, visible: total, hidden: 0 };
  return { columns: 3, visible: 9, hidden: total - 9 };
}
