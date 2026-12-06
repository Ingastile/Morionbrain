import type { NodeProps } from '@xyflow/react';
import { CardChrome } from './CardChrome';
import type { CardNode } from '../../types';
import { useCanvasStore } from '../../stores/canvasStore';

export function GroupCard({ data, selected }: NodeProps) {
  const card = (data as { card: CardNode }).card;
  const updateCard = useCanvasStore((s) => s.updateCard);
  return (
    <CardChrome
      card={card}
      selected={selected}
      minW={140}
      minH={110}
      style={{
        background: 'transparent',
        border: `2px dashed ${card.color ?? 'var(--accent)'}`,
        boxShadow: 'none',
      }}
    >
      <input
        className="nodrag bg-transparent text-xs font-semibold px-3 pt-2 outline-none w-[calc(100%-2rem)]"
        style={{ color: card.color ?? 'var(--accent)' }}
        title="Название группы"
        value={card.title ?? ''}
        placeholder="Группа"
        onChange={(e) => void updateCard(card.id, { title: e.target.value }, false)}
      />
    </CardChrome>
  );
}
