import type { NodeProps } from '@xyflow/react';
import { ImageOff, ScanText } from 'lucide-react';
import { CardChrome } from './CardChrome';
import type { CardNode } from '../../types';
import { useAttachment } from '../../hooks/useAttachment';
import { useOcrProgress } from '../../hooks/useOcrProgress';
import { ocrStatusLabel } from '../../services/ocrText';

export function ImageCard({ data, selected }: NodeProps) {
  const card = (data as { card: CardNode }).card;
  const { att, src } = useAttachment(card.attachmentId);
  const progress = useOcrProgress();
  // Проценты показываем только когда распознавание действительно пошло
  const ocrPercent =
    progress && progress.progress >= 0.01 ? `${Math.round(progress.progress * 100)}%` : '';
  return (
    <CardChrome card={card} selected={selected} minW={120} minH={90}>
      {src ? (
        <img
          src={src}
          alt={att?.fileName ?? 'Картинка'}
          className="w-full h-full object-cover"
          draggable={false}
        />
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
      {/* Ненавязчивая отметка, что с картинки прочитан текст (или читается сейчас) */}
      {att?.ocrStatus === 'running' && (
        <div
          className="absolute bottom-6 right-1 px-1.5 py-0.5 rounded-full text-[9px] bg-black/55 text-white flex items-center gap-1"
          title={ocrStatusLabel(progress?.status ?? '')}
        >
          <ScanText size={10} />
          {ocrPercent && <span>{ocrPercent}</span>}
        </div>
      )}
      {att?.ocrStatus === 'done' && att.ocrText && (
        <div
          className="absolute bottom-6 right-1 p-1 rounded-full bg-black/55 text-white"
          title="Текст с картинки прочитан — он есть в поиске"
        >
          <ScanText size={10} />
        </div>
      )}
    </CardChrome>
  );
}
