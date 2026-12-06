import type { NodeProps } from '@xyflow/react';
import { Maximize2, StickyNote } from 'lucide-react';
import { CardChrome } from './CardChrome';
import type { CardNode } from '../../types';
import { useNotesStore } from '../../stores/notesStore';
import { useUiStore } from '../../stores/uiStore';
import { stripHtml } from '../../utils';

export function NoteCard({ data, selected }: NodeProps) {
  const card = (data as { card: CardNode }).card;
  const note = useNotesStore((s) => (card.noteId ? s.notes[card.noteId] : undefined));
  const openNote = useUiStore((s) => s.openNote);
  const preview = note ? stripHtml(note.html).slice(0, 160) : '';

  return (
    <CardChrome card={card} selected={selected} style={{ background: card.color ?? 'var(--panel)' }}>
      <div className="flex items-center gap-1.5 px-3 pt-2.5 pb-1">
        <StickyNote size={13} className="text-dim shrink-0" />
        <div className="text-xs font-semibold truncate flex-1">{note?.title ?? 'Заметка'}</div>
        <button
          type="button"
          title="Развернуть заметку"
          aria-label="Развернуть заметку"
          className="nodrag btn !p-1"
          onClick={(e) => {
            e.stopPropagation();
            if (card.noteId) openNote(card.noteId);
          }}
        >
          <Maximize2 size={13} />
        </button>
      </div>
      <div className="px-3 pb-2 text-[11px] text-dim leading-snug overflow-hidden flex-1 cursor-move">
        {preview || 'Пустая заметка — двойной клик, чтобы писать'}
      </div>
      {note && note.tags.length > 0 && (
        <div className="px-3 pb-2 flex flex-wrap gap-1">
          {note.tags.slice(0, 4).map((t) => (
            <span key={t} className="text-[10px] px-1.5 py-0.5 rounded-full bg-black/10 dark:bg-white/10">#{t}</span>
          ))}
        </div>
      )}
    </CardChrome>
  );
}
