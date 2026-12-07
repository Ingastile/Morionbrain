// Карточка-заметка на канвасе.
// Обычный режим — превью и кнопка «карандаш»; режим записи — редактор прямо в карточке.
import type { NodeProps } from '@xyflow/react';
import { Maximize2, Pencil, StickyNote } from 'lucide-react';
import { CardChrome } from './CardChrome';
import { InlineNoteEditor } from './InlineNoteEditor';
import type { CardNode } from '../../types';
import { useNotesStore } from '../../stores/notesStore';
import { useUiStore } from '../../stores/uiStore';
import { stripHtml } from '../../utils';

export function NoteCard({ data, selected }: NodeProps) {
  const card = (data as { card: CardNode }).card;
  const note = useNotesStore((s) => (card.noteId ? s.notes[card.noteId] : undefined));
  const openNote = useUiStore((s) => s.openNote);
  const startCardEdit = useUiStore((s) => s.startCardEdit);
  const editing = useUiStore((s) => s.editingCardId === card.id);
  const preview = note ? stripHtml(note.html).replace(/\s+/g, ' ').trim().slice(0, 200) : '';

  if (editing) {
    return (
      <CardChrome
        card={card}
        selected
        overflowVisible
        style={{ background: card.color ?? 'var(--panel)' }}
      >
        <InlineNoteEditor card={card} />
      </CardChrome>
    );
  }

  return (
    <CardChrome
      card={card}
      selected={selected}
      style={{ background: card.color ?? 'var(--panel)' }}
    >
      <div className="flex items-center gap-1.5 px-3 pt-2.5 pb-1">
        <StickyNote size={13} className="text-dim shrink-0" />
        <div className="text-xs font-semibold truncate flex-1">{note?.title ?? 'Заметка'}</div>
        <button
          type="button"
          title="Писать на карточке"
          aria-label="Писать на карточке"
          className="nodrag btn !p-1"
          onClick={(e) => {
            e.stopPropagation();
            startCardEdit(card.id);
          }}
        >
          <Pencil size={13} />
        </button>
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
      <div
        className={`px-3 pb-2 text-[11px] leading-snug overflow-hidden flex-1 cursor-move ${preview ? 'text-dim' : 'text-dim italic'}`}
        title={selected ? 'Нажмите, чтобы писать' : undefined}
        onClick={(e) => {
          // Второй тап по уже выбранной карточке — сразу писать, без меню и модалок
          if (selected) {
            e.stopPropagation();
            startCardEdit(card.id);
          }
        }}
      >
        {preview || 'Пусто — карандаш справа или двойной клик, чтобы писать'}
      </div>
      {note && note.tags.length > 0 && (
        <div className="px-3 pb-2 flex flex-wrap gap-1">
          {note.tags.slice(0, 4).map((t) => (
            <span
              key={t}
              className="text-[10px] px-1.5 py-0.5 rounded-full bg-black/10 dark:bg-white/10"
            >
              #{t}
            </span>
          ))}
        </div>
      )}
    </CardChrome>
  );
}
