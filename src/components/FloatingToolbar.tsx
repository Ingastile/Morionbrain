// Мобильная панель действий над нижними табами: FAB «+» и быстрые действия.
// Undo/Redo/уместить — в overflow-меню «⋮» сверху (см. MobileHeader).
import { useState } from 'react';
import {
  Plus,
  StickyNote,
  CheckSquare,
  Image as ImageIcon,
  Paperclip,
  PenTool,
  Group,
  Link2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useCanvasStore } from '../stores/canvasStore';
import { useNotesStore } from '../stores/notesStore';
import { useTasksStore } from '../stores/tasksStore';
import { useUiStore } from '../stores/uiStore';
import { canvasApi } from '../canvasApi';
import { pickFiles } from '../services/files';
import { db } from '../db';
import { EMPTY_PNG, uid } from '../utils';

export function FloatingToolbar() {
  const [fabOpen, setFabOpen] = useState(false);
  const canvas = useCanvasStore.getState();
  const ui = useUiStore.getState();
  const center = () => canvasApi.center(useCanvasStore.getState().cards);

  const actions = [
    {
      label: 'Заметка',
      icon: StickyNote,
      run: async () => {
        const note = await useNotesStore.getState().create();
        const card = await canvas.addCard('note', center(), { noteId: note.id, color: '#fef3c7' });
        // Сразу курсор в карточке — быстрая запись без лишних нажатий
        useUiStore.getState().startCardEdit(card.id);
      },
    },
    {
      label: 'Задача',
      icon: CheckSquare,
      run: async () => {
        const task = await useTasksStore.getState().create();
        await canvas.addCard('task', center(), { taskId: task.id });
      },
    },
    {
      label: 'Картинка',
      icon: ImageIcon,
      run: async () => {
        const atts = await pickFiles('unlinked', 'card', true);
        for (const att of atts) {
          const card = await canvas.addCard('image', center(), {
            attachmentId: att.id,
            title: att.fileName,
          });
          await db.attachments.update(att.id, { parentId: card.id });
        }
      },
    },
    {
      label: 'Файл',
      icon: Paperclip,
      run: async () => {
        const atts = await pickFiles('unlinked', 'card', false);
        for (const att of atts) {
          const card = await canvas.addCard('file', center(), {
            attachmentId: att.id,
            title: att.fileName,
          });
          await db.attachments.update(att.id, { parentId: card.id });
        }
      },
    },
    {
      label: 'Рисунок',
      icon: PenTool,
      run: async () => {
        const drawing = { id: uid(), png: EMPTY_PNG, updatedAt: Date.now() };
        await db.drawings.add(drawing);
        const card = await canvas.addCard('drawing', center(), {
          drawingId: drawing.id,
          title: 'Рисунок',
        });
        ui.openDrawing(card.id);
      },
    },
    {
      label: 'Группа',
      icon: Group,
      run: async () => {
        await canvas.addCard('group', center(), { title: 'Группа', color: '#6366f1' });
      },
    },
  ];

  return (
    <>
      <AnimatePresence>
        {fabOpen && (
          <motion.div
            className="fixed inset-0 z-40"
            style={{ background: 'rgba(0,0,0,0.35)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setFabOpen(false)}
          >
            <motion.div
              className="absolute bottom-40 right-4 card-panel p-1.5 w-48"
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 12, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              {actions.map((a) => (
                <button
                  key={a.label}
                  type="button"
                  title={`Создать: ${a.label}`}
                  className="btn w-full justify-start !px-3 !py-3 !text-sm"
                  onClick={() => {
                    setFabOpen(false);
                    void a.run();
                  }}
                >
                  <a.icon size={18} className="text-accent" /> {a.label}
                </button>
              ))}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Плавающая панель над табами */}
      <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-30 card-panel px-2 py-1.5 flex items-center gap-1 shadow-card">
        <button
          type="button"
          title="Режим связывания"
          className={`btn !p-3.5 ${useCanvasStore((s) => s.linking) ? 'btn-active' : ''}`}
          onClick={() =>
            useCanvasStore.getState().linking
              ? useCanvasStore.getState().cancelLink()
              : useCanvasStore.getState().startLink()
          }
        >
          <Link2 size={20} />
        </button>
        <div className="w-px h-6" style={{ background: 'var(--border)' }} />
        <button
          type="button"
          title="Создать карточку"
          aria-label="Создать карточку"
          className="w-14 h-14 rounded-full bg-accent text-white flex items-center justify-center shadow-card active:scale-95 transition-transform"
          onClick={() => setFabOpen(true)}
        >
          <Plus size={26} />
        </button>
      </div>
    </>
  );
}
