// Общая «рамка» карточки: ресайз, невидимые точки для связей, кнопка удаления.
import { useState, type ReactNode } from 'react';
import { Handle, NodeResizer, Position } from '@xyflow/react';
import { useCanvasStore } from '../../stores/canvasStore';
import { formatCardSize } from '../../services/cardSize';
import type { CardNode } from '../../types';

export function CardChrome({
  card,
  selected,
  children,
  style,
  className = '',
  minW = 180,
  minH = 90,
  overflowVisible = false,
}: {
  card: CardNode;
  selected: boolean;
  children: ReactNode;
  style?: React.CSSProperties;
  className?: string;
  minW?: number;
  minH?: number;
  /** Нужно панелям, которые рисуются за пределами карточки (панель форматирования) */
  overflowVisible?: boolean;
}) {
  const updateCard = useCanvasStore((s) => s.updateCard);
  // Живой размер для подписи. Состояние карточки не трогаем: содержимое
  // приходит готовым элементом и при обновлении CardChrome не перерисовывается,
  // а в базу пишем только по отпусканию ручки.
  const [liveSize, setLiveSize] = useState<{ w: number; h: number } | null>(null);
  const showSize = (width: number, height: number) => {
    const w = Math.round(width);
    const h = Math.round(height);
    setLiveSize((prev) => (prev && prev.w === w && prev.h === h ? prev : { w, h }));
  };

  return (
    // Внешний слой не обрезает содержимое: иначе ручки изменения размера,
    // стоящие на границе, срезались бы и за них нельзя было взяться.
    <div className="relative w-full h-full">
      <div
        className={`absolute inset-0 rounded-2xl shadow-card ${overflowVisible ? 'overflow-visible' : 'overflow-hidden'} flex flex-col ${card.type === 'note' && card.color ? 'card-tinted' : ''} ${className}`}
        style={{
          background: 'var(--panel)',
          border: selected ? '2px solid var(--accent)' : '1px solid var(--border)',
          ...style,
        }}
      >
        {/* Невидимые точки подключения связей */}
        <Handle type="target" position={Position.Top} className="!opacity-0 !w-2 !h-2" />
        <Handle type="source" position={Position.Bottom} className="!opacity-0 !w-2 !h-2" />
        {children}
      </div>

      {/* Подсказка размера — висит над карточкой, пока тянут ручку */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 z-30 -translate-x-1/2 -translate-y-[calc(100%+10px)] whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums"
        style={{
          background: 'var(--panel)',
          border: '1px solid var(--accent)',
          color: 'var(--text)',
          boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
          opacity: liveSize ? 1 : 0,
          transition: 'opacity 120ms ease',
        }}
      >
        {liveSize ? formatCardSize(liveSize.w, liveSize.h) : ''}
      </div>

      <NodeResizer
        isVisible={selected}
        minWidth={minW}
        minHeight={minH}
        // Картинку растягивать нельзя: угол тянет оба размера вместе,
        // иначе фотография превращается в сплющенный прямоугольник.
        keepAspectRatio={card.type === 'image'}
        onResize={(_e, params) => showSize(params.width, params.height)}
        onResizeEnd={(_e, params) => {
          setLiveSize(null);
          void updateCard(
            card.id,
            { width: params.width, height: params.height, x: params.x, y: params.y },
            false,
          );
        }}
      />
    </div>
  );
}
