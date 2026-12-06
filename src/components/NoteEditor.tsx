// Полноэкранный редактор заметки на TipTap. Автосохранение при каждом изменении.
import { useMemo } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import LinkExt from '@tiptap/extension-link';
import ImageExt from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import {
  Bold, Italic, Strikethrough, Code, Heading1, Heading2, Heading3,
  List, ListOrdered, ListChecks, Quote, Link as LinkIcon, Image as ImageIcon,
  Minus, Paperclip, Maximize2,
} from 'lucide-react';
import { Modal } from './ui';
import { useNotesStore } from '../stores/notesStore';
import { useUiStore } from '../stores/uiStore';
import { useFilePicker } from '../hooks/useFilePicker';
import { attachmentSrc } from '../services/files';
import { debounce } from '../utils';

export function NoteEditorModal() {
  const editingNoteId = useUiStore((s) => s.editingNoteId);
  const closeNote = useUiStore((s) => s.closeNote);
  if (!editingNoteId) return null;
  return <NoteEditor key={editingNoteId} noteId={editingNoteId} onClose={closeNote} />;
}

function NoteEditor({ noteId, onClose }: { noteId: string; onClose: () => void }) {
  const note = useNotesStore((s) => s.notes[noteId]);
  const update = useNotesStore((s) => s.update);
  const setContent = useNotesStore((s) => s.setContent);
  const { pickImages, pickAnyFiles } = useFilePicker();

  const saveContent = useMemo(() => debounce((html: string) => void setContent(noteId, html), 400), [noteId, setContent]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      LinkExt.configure({ openOnClick: false }),
      ImageExt,
      Placeholder.configure({ placeholder: 'Пишите здесь…' }),
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content: note?.html ?? '',
    onUpdate: ({ editor: e }) => saveContent(e.getHTML()),
  });

  if (!note) return null;

  const insertImage = async () => {
    const atts = await pickImages(noteId, 'note');
    for (const a of atts) {
      const src = await attachmentSrc(a);
      if (src) editor?.chain().focus().setImage({ src, alt: a.fileName }).run();
    }
  };
  const addLink = () => {
    const url = window.prompt('Адрес ссылки (https://…):');
    if (url) editor?.chain().focus().setLink({ href: url }).run();
  };

  const Tb = ({
    icon: Icon, label, onClick, active,
  }: { icon: typeof Bold; label: string; onClick: () => void; active?: boolean }) => (
    <button type="button" title={label} aria-label={label} onClick={onClick}
      className={`btn !p-2 ${active ? 'btn-active' : ''}`}>
      <Icon size={15} />
    </button>
  );

  return (
    <Modal title="Редактор заметки" onClose={onClose} wide>
      <div className="flex flex-col h-full">
        <div className="px-4 pt-3">
          <input
            className="w-full bg-transparent text-xl font-semibold outline-none placeholder:text-dim"
            title="Заголовок заметки"
            placeholder="Заголовок заметки"
            value={note.title}
            onChange={(e) => void update(noteId, { title: e.target.value })}
          />
          <input
            className="w-full bg-transparent text-xs text-dim outline-none mt-1 placeholder:text-dim"
            title="Теги через запятую"
            placeholder="Теги через запятую: идеи, работа…"
            defaultValue={note.tags.join(', ')}
            onBlur={(e) =>
              void update(noteId, {
                tags: e.target.value.split(',').map((t) => t.trim().replace(/^#/, '')).filter(Boolean),
              })
            }
          />
        </div>
        {editor && (
          <div className="flex flex-wrap items-center gap-0.5 px-3 py-2 mt-2 border-y border-app bg-panel-2">
            <Tb icon={Bold} label="Жирный" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()} />
            <Tb icon={Italic} label="Курсив" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()} />
            <Tb icon={Strikethrough} label="Зачёркнутый" active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()} />
            <Tb icon={Code} label="Код" active={editor.isActive('codeBlock')} onClick={() => editor.chain().focus().toggleCodeBlock().run()} />
            <div className="w-px h-5 mx-1" style={{ background: 'var(--border)' }} />
            <Tb icon={Heading1} label="Заголовок 1" active={editor.isActive('heading', { level: 1 })} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} />
            <Tb icon={Heading2} label="Заголовок 2" active={editor.isActive('heading', { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} />
            <Tb icon={Heading3} label="Заголовок 3" active={editor.isActive('heading', { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} />
            <div className="w-px h-5 mx-1" style={{ background: 'var(--border)' }} />
            <Tb icon={List} label="Маркированный список" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()} />
            <Tb icon={ListOrdered} label="Нумерованный список" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()} />
            <Tb icon={ListChecks} label="Чек-лист" active={editor.isActive('taskList')} onClick={() => editor.chain().focus().toggleTaskList().run()} />
            <Tb icon={Quote} label="Цитата" active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()} />
            <Tb icon={Minus} label="Разделитель" onClick={() => editor.chain().focus().setHorizontalRule().run()} />
            <div className="w-px h-5 mx-1" style={{ background: 'var(--border)' }} />
            <Tb icon={LinkIcon} label="Вставить ссылку" active={editor.isActive('link')} onClick={addLink} />
            <Tb icon={ImageIcon} label="Вставить картинку из файла" onClick={() => void insertImage()} />
            <Tb icon={Paperclip} label="Прикрепить файл к заметке" onClick={() => void pickAnyFiles(noteId, 'note')} />
          </div>
        )}
        <div className="flex-1 overflow-y-auto px-5 py-3 text-sm leading-relaxed">
          <EditorContent editor={editor} />
        </div>
        <div className="px-4 py-2 border-t border-app text-[11px] text-dim flex items-center gap-1.5">
          <Maximize2 size={11} />
          Сохраняется автоматически при каждом изменении. Закрыть — кнопка «Закрыть» вверху.
        </div>
      </div>
    </Modal>
  );
}
