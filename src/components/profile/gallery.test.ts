import { describe, expect, it } from 'vitest';
import { galleryPlan } from './gallery';

describe('galleryPlan', () => {
  it('одна картинка — во всю ширину', () => {
    expect(galleryPlan(1)).toEqual({ columns: 1, visible: 1, hidden: 0 });
  });

  it('две и три — рядом', () => {
    expect(galleryPlan(2).columns).toBe(2);
    expect(galleryPlan(3).columns).toBe(3);
  });

  it('четыре — сетка 2×2', () => {
    expect(galleryPlan(4)).toEqual({ columns: 2, visible: 4, hidden: 0 });
  });

  it('пять и шесть — по три в ряд', () => {
    expect(galleryPlan(5)).toEqual({ columns: 3, visible: 5, hidden: 0 });
    expect(galleryPlan(6)).toEqual({ columns: 3, visible: 6, hidden: 0 });
  });

  it('семь и девять помещаются целиком', () => {
    expect(galleryPlan(7)).toEqual({ columns: 3, visible: 7, hidden: 0 });
    expect(galleryPlan(9)).toEqual({ columns: 3, visible: 9, hidden: 0 });
  });

  it('больше девяти — девять и счётчик спрятанного', () => {
    expect(galleryPlan(10)).toEqual({ columns: 3, visible: 9, hidden: 1 });
    expect(galleryPlan(24)).toEqual({ columns: 3, visible: 9, hidden: 15 });
  });

  it('пустой список не ломает раскладку', () => {
    expect(galleryPlan(0)).toEqual({ columns: 1, visible: 0, hidden: 0 });
  });
});
