import type { NodeProps } from '@xyflow/react';
import { ImageOff } from 'lucide-react';
import { CardChrome } from './CardChrome';
import type { CardNode } from '../../types';
import { useAttachment } from '../../hooks/useAttachment';

export function ImageCard({ data, selected }: NodeProps) {
  const card = (data as { card: CardNode }).card;
  const { att, src } = useAttachment(card.attachmentId);
  return (
    <CardChrome card={card} selected={selected} minW={120} minH={90}>
      {src ? (
        <img src={src} alt={att?.fileName ?? 'Картинка'} className="w-full h-full object-cover" draggable={false} />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-dim">
          <ImageOff size={20} />
          <span className="text-[11px]">Изображение недоступно</span>
        </div>
      )}
      {att && (
        <div className="absolute bottom-0 inset-x-0 px-2 py-1 text-[10px] truncate bg-black/40 text-white">
          {att.fileName}
        </div>
      )}
    </CardChrome>
  );
}
