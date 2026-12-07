// Общая «рамка» карточки: ресайз, невидимые точки для связей, кнопка удаления.
import type { ReactNode } from 'react';
import { Handle, NodeResizer, Position } from '@xyflow/react';
import { X } from 'lucide-react';
import { useCanvasStore } from '../../stores/canvasStore';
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
  const deleteCards = useCanvasStore((s) => s.deleteCards);
  return (
    <div
      className={`relative w-full h-full rounded-2xl shadow-card ${overflowVisible ? 'overflow-visible' : 'overflow-hidden'} flex flex-col ${card.type === 'note' && card.color ? 'card-tinted' : ''} ${className}`}
      style={{
        background: 'var(--panel)',
        border: selected ? '2px solid var(--accent)' : '1px solid var(--border)',
        ...style,
      }}
    >
      <NodeResizer
        isVisible={selected}
        minWidth={minW}
        minHeight={minH}
        onResizeEnd={(_e, params) => {
          void updateCard(
            card.id,
            { width: params.width, height: params.height, x: params.x, y: params.y },
            false,
          );
        }}
      />
      {/* Невидимые точки подключения связей */}
      <Handle type="target" position={Position.Top} className="!opacity-0 !w-2 !h-2" />
      <Handle type="source" position={Position.Bottom} className="!opacity-0 !w-2 !h-2" />
      {children}
      {selected && (
        <button
          type="button"
          title="Удалить карточку"
          aria-label="Удалить карточку"
          className="nodrag absolute top-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center bg-black/10 hover:bg-red-500 hover:text-white transition-colors"
          onClick={(e) => {
            e.stopPropagation();
            void deleteCards([card.id]);
          }}
        >
          <X size={13} />
        </button>
      )}
    </div>
  );
}
