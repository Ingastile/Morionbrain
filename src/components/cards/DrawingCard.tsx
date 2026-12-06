import type { NodeProps } from '@xyflow/react';
import { PenTool } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CardChrome } from './CardChrome';
import type { CardNode } from '../../types';
import { db } from '../../db';
import { EMPTY_PNG } from '../../utils';
import { useUiStore } from '../../stores/uiStore';

export function DrawingCard({ data, selected }: NodeProps) {
  const card = (data as { card: CardNode }).card;
  const drawing = useLiveQuery(
    () => (card.drawingId ? db.drawings.get(card.drawingId) : undefined),
    [card.drawingId],
  );
  const openDrawing = useUiStore((s) => s.openDrawing);
  const png = drawing?.png;

  return (
    <CardChrome card={card} selected={selected} minW={160} minH={120}>
      <div className="flex items-center gap-1.5 px-3 pt-2 pb-1">
        <PenTool size={13} className="text-dim shrink-0" />
        <div className="text-xs font-semibold truncate flex-1">{card.title ?? 'Рисунок'}</div>
        <button
          type="button"
          title="Редактировать рисунок"
          aria-label="Редактировать рисунок"
          className="nodrag btn !p-1"
          onClick={(e) => {
            e.stopPropagation();
            openDrawing(card.id);
          }}
        >
          <PenTool size={13} />
        </button>
      </div>
      <div className="flex-1 min-h-0 px-2 pb-2">
        {png && png !== EMPTY_PNG ? (
          <img
            src={png}
            alt="Рисунок"
            className="w-full h-full object-contain rounded-xl bg-white"
            draggable={false}
          />
        ) : (
          <div className="w-full h-full rounded-xl bg-soft flex items-center justify-center text-[11px] text-dim">
            Пустой холст — нажмите «Редактировать»
          </div>
        )}
      </div>
    </CardChrome>
  );
}
