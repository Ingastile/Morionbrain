// Небольшой мост к экземпляру React Flow, чтобы тулбар/меню могли
// вызывать fitView/zoom и позиционировать карточки без прокидывания пропсов.
import type { ReactFlowInstance } from '@xyflow/react';
import type { CardNode } from './types';

let inst: ReactFlowInstance | null = null;

export const canvasApi = {
  set(i: ReactFlowInstance | null) {
    inst = i;
  },
  fit() {
    inst?.fitView({ padding: 0.2, duration: 300 });
  },
  /**
   * Приблизить только выделенные карточки — как «вписать выделенное» в графике.
   * Пустой список равносилен «уместить всё»: иначе вид улетел бы в никуда.
   */
  fitSelection(ids: string[] = []) {
    if (!inst) return;
    if (ids.length === 0) {
      inst.fitView({ padding: 0.2, duration: 300 });
      return;
    }
    // maxZoom не даёт крошечной карточке раздуться на весь экран
    inst.fitView({ nodes: ids.map((id) => ({ id })), padding: 0.25, maxZoom: 2, duration: 300 });
  },
  zoomIn() {
    inst?.zoomIn({ duration: 200 });
  },
  zoomOut() {
    inst?.zoomOut({ duration: 200 });
  },
  /** Поставить конкретный масштаб (0.5 = 50 %). */
  zoomTo(zoom: number) {
    inst?.zoomTo(zoom, { duration: 200 });
  },
  center(cards: CardNode[] = []): { x: number; y: number } {
    if (!inst) return { x: 0, y: 0 };
    const rect = document.querySelector('.react-flow')?.getBoundingClientRect();
    const screenCenter = {
      x: rect ? rect.left + rect.width / 2 : window.innerWidth / 2,
      y: rect ? rect.top + rect.height / 2 : window.innerHeight / 2,
    };
    for (let ring = 0; ring <= 20; ring += 1) {
      for (let dx = -ring; dx <= ring; dx += 1) {
        for (let dy = -ring; dy <= ring; dy += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
          const screen = { x: screenCenter.x + dx * 48, y: screenCenter.y + dy * 48 };
          if (
            rect &&
            (screen.x < rect.left + 24 ||
              screen.x > rect.right - 24 ||
              screen.y < rect.top + 24 ||
              screen.y > rect.bottom - 24)
          )
            continue;
          const point = inst.screenToFlowPosition(screen);
          const occupied = cards.some(
            (c) =>
              point.x > c.x && point.x < c.x + c.width && point.y > c.y && point.y < c.y + c.height,
          );
          if (!occupied) return point;
        }
      }
    }
    return inst.screenToFlowPosition(screenCenter);
  },
  fromScreen(x: number, y: number): { x: number; y: number } {
    if (!inst) return { x, y };
    return inst.screenToFlowPosition({ x, y });
  },
};
