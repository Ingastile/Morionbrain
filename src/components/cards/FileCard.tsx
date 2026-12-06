import type { NodeProps } from '@xyflow/react';
import { ExternalLink, FileText } from 'lucide-react';
import { CardChrome } from './CardChrome';
import type { CardNode } from '../../types';
import { useAttachment } from '../../hooks/useAttachment';
import { openAttachment } from '../../services/files';
import { bytesToSize } from '../../utils';

export function FileCard({ data, selected }: NodeProps) {
  const card = (data as { card: CardNode }).card;
  const { att } = useAttachment(card.attachmentId);
  return (
    <CardChrome card={card} selected={selected} minW={200} minH={90}>
      <div className="flex items-center gap-2.5 p-3 flex-1 min-h-0">
        <div className="w-9 h-9 rounded-xl bg-accent-soft flex items-center justify-center shrink-0">
          <FileText size={17} className="text-accent" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold truncate" title={att?.fileName}>{att?.fileName ?? 'Файл'}</div>
          <div className="text-[10px] text-dim">{att ? bytesToSize(att.size) : '—'}</div>
        </div>
      </div>
      <div className="px-3 pb-2.5">
        <button
          type="button"
          className="nodrag btn !text-[11px] btn-active w-full justify-center"
          title="Открыть файл (сохранить копию)"
          disabled={!att}
          onClick={(e) => {
            e.stopPropagation();
            if (att) void openAttachment(att);
          }}
        >
          <ExternalLink size={12} /> Открыть
        </button>
      </div>
    </CardChrome>
  );
}
