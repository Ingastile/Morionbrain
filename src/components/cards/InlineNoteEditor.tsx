// Быстрая запись прямо на карточке канваса.
// Панель форматирования вынесена ЗА пределы области набора текста: она плавает
// над карточкой (или под ней, если сверху нет места) и не занимает место в карточке.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { useViewport } from '@xyflow/react';
import {
  Bold,
  Italic,
  Strikethrough,
  Code,
  Heading2,
  List,
  ListOrdered,
  ListChecks,
  Quote,
  Check,
  MoreHorizontal,
} from 'lucide-react';
import { useNotesStore } from '../../stores/notesStore';
import { useUiStore } from '../../stores/uiStore';
import { debounce, stripHtml } from '../../utils';
import type { CardNode } from '../../types';

const NBSP = /\s+/g;

/** Сохранить контент + подставить заголовок из первой строки, если его ещё нет. */
function persist(noteId: string, html: string) {
  const notes = useNotesStore.getState();
  void notes.setContent(noteId, html);
  const note = notes.notes[noteId];
  const title = stripHtml(html).replace(NBSP, ' ').trim().slice(0, 60);
  if (title && (!note?.title || note.title === 'Без названия')) {
    void notes.update(noteId, { title });
  }
}

type TbProps = {
  icon: typeof Bold;
  label: string;
  onClick: () => void;
  active?: boolean;
};

function Tb({ icon: Icon, label, onClick, active }: TbProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={`btn !rounded-lg ${active ? 'btn-active' : ''}`}
    >
      <Icon size={18} />
    </button>
  );
}

export function InlineNoteEditor({ card }: { card: CardNode }) {
  const noteId = card.noteId!;
  const note = useNotesStore((s) => s.notes[noteId]);
  const stopCardEdit = useUiStore((s) => s.stopCardEdit);
  const isMobile = useUiStore((s) => s.isMobile);
  const { zoom, y: viewportY } = useViewport();
  const [moreOpen, setMoreOpen] = useState(false);
  const latest = useRef('');

  const flush = useMemo(() => debounce((html: string) => persist(noteId, html), 300), [noteId]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Placeholder.configure({ placeholder: 'Пишите прямо здесь…' }),
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content: note?.html ?? '',
    autofocus: 'end',
    editorProps: {
      attributes: { class: 'inline-note-prose', spellcheck: 'false' },
    },
    onUpdate: ({ editor: e }) => {
      latest.current = e.getHTML();
      flush(latest.current);
    },
  });

  // Перед уходом с карточки — дописать накопленное (debounce может не успеть)
  useEffect(
    () => () => {
      if (latest.current) persist(noteId, latest.current);
    },
    [noteId],
  );

  const above = card.y * zoom + viewportY > 96;
  const scale = 1 / (zoom || 1);

  return (
    <>
      <div className="absolute inset-0 flex flex-col overflow-hidden rounded-2xl">
        <div className="flex-1 min-h-0 overflow-y-auto nowheel nodrag nopan">
          <div className="px-3 py-2.5 h-full">
            <EditorContent editor={editor} className="h-full" />
          </div>
        </div>
      </div>

      {/* Панель форматирования: снаружи карточки, постоянного размера на любом зуме */}
      <div
        className="absolute left-0 right-0 flex justify-center pointer-events-none z-20"
        style={
          above
            ? {
                bottom: '100%',
                marginBottom: 6,
                transform: `scale(${scale})`,
                transformOrigin: 'bottom center',
              }
            : {
                top: '100%',
                marginTop: 6,
                transform: `scale(${scale})`,
                transformOrigin: 'top center',
              }
        }
      >
        <div className="inline-format-bar card-untinted pointer-events-auto card-panel nodrag nopan flex items-center gap-0.5 px-1 py-1 shadow-card">
          <Tb
            icon={Bold}
            label="Жирный"
            active={editor?.isActive('bold')}
            onClick={() => editor?.chain().focus().toggleBold().run()}
          />
          <Tb
            icon={Italic}
            label="Курсив"
            active={editor?.isActive('italic')}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
          />
          <Tb
            icon={Strikethrough}
            label="Зачёркнутый"
            active={editor?.isActive('strike')}
            onClick={() => editor?.chain().focus().toggleStrike().run()}
          />
          <Tb
            icon={Heading2}
            label="Заголовок"
            active={editor?.isActive('heading', { level: 2 })}
            onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
          />
          <Tb
            icon={List}
            label="Список"
            active={editor?.isActive('bulletList')}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
          />
          <Tb
            icon={ListChecks}
            label="Чек-лист"
            active={editor?.isActive('taskList')}
            onClick={() => editor?.chain().focus().toggleTaskList().run()}
          />

          {/* Остальное — по кнопке «…», чтобы на телефоне панель оставалась короткой */}
          {moreOpen && (
            <>
              <Tb
                icon={ListOrdered}
                label="Нумерованный список"
                active={editor?.isActive('orderedList')}
                onClick={() => editor?.chain().focus().toggleOrderedList().run()}
              />
              <Tb
                icon={Quote}
                label="Цитата"
                active={editor?.isActive('blockquote')}
                onClick={() => editor?.chain().focus().toggleBlockquote().run()}
              />
              <Tb
                icon={Code}
                label="Код"
                active={editor?.isActive('codeBlock')}
                onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
              />
            </>
          )}
          {!isMobile && (
            <Tb
              icon={MoreHorizontal}
              label={moreOpen ? 'Меньше' : 'Ещё оформление'}
              onClick={() => setMoreOpen((v) => !v)}
            />
          )}

          <div className="w-px h-5 mx-0.5" style={{ background: 'var(--border)' }} />
          <button
            type="button"
            className="btn btn-active !rounded-lg !px-2.5 font-semibold"
            title="Готово (Esc)"
            onClick={() => stopCardEdit()}
          >
            <Check size={16} />
            <span className="hidden sm:inline">Готово</span>
          </button>
        </div>
      </div>
    </>
  );
}
