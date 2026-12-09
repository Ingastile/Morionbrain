// Главный верхний тулбар доски: действия с карточками — кнопки с иконкой и подписью.
// Никаких горячих клавиш.
import {
  StickyNote,
  Image as ImageIcon,
  Group,
  Link2,
  Undo2,
  Redo2,
  Maximize,
  Focus,
  BoxSelect,
  Download,
  Command,
  Trash2,
  Copy,
  ClipboardPaste,
  Paperclip,
} from 'lucide-react';
import { ToolButton, Divider } from './ui';
import { useCanvasStore } from '../stores/canvasStore';
import { useNotesStore } from '../stores/notesStore';
import { useUiStore } from '../stores/uiStore';
import { useBoardsStore } from '../stores/boardsStore';
import { useFilePicker } from '../hooks/useFilePicker';
import { pickFiles } from '../services/files';
import { canvasApi } from '../canvasApi';
import { exportBoard } from '../services/storage';
import { db } from '../db';

export function TopToolbar() {
  const canvas = useCanvasStore();
  const notes = useNotesStore();
  const ui = useUiStore();
  const currentBoardId = useBoardsStore((s) => s.currentBoardId);
  const { pickImages } = useFilePicker();

  const center = () => canvasApi.center(useCanvasStore.getState().cards);

  const addNote = async () => {
    const note = await notes.create();
    await canvas.addCard('note', center(), { noteId: note.id, color: '#fef3c7' });
  };
  const addImage = async () => {
    const atts = await pickImages('unlinked', 'card');
    for (const att of atts) {
      const card = await canvas.addCard('image', center(), {
        attachmentId: att.id,
        title: att.fileName,
      });
      await db.attachments.update(att.id, { parentId: card.id });
    }
  };
  const addFile = async () => {
    const atts = await pickFiles('unlinked', 'card', false);
    for (const att of atts) {
      const card = await canvas.addCard('file', center(), {
        attachmentId: att.id,
        title: att.fileName,
      });
      await db.attachments.update(att.id, { parentId: card.id });
    }
  };
  const addGroup = async () => {
    await canvas.addCard('group', center(), { title: 'Группа', color: '#6366f1' });
  };

  return (
    <div className="flex flex-wrap items-center gap-x-0.5 gap-y-0.5 px-1.5 py-1.5 border-b border-app bg-panel">
      <div className="flex items-center gap-0.5">
        <span className="text-[10px] uppercase tracking-wide text-dim px-1 hidden 2xl:inline">
          Создать
        </span>
        <ToolButton icon={StickyNote} label="Заметка" onClick={() => void addNote()} />
        <ToolButton icon={ImageIcon} label="Картинка" onClick={() => void addImage()} />
        <ToolButton icon={Paperclip} label="Файл" onClick={() => void addFile()} />
        <ToolButton icon={Group} label="Группа" onClick={() => void addGroup()} />
      </div>
      <Divider />
      <div className="flex items-center gap-0.5">
        <span className="text-[10px] uppercase tracking-wide text-dim px-1 hidden 2xl:inline">
          Правка
        </span>
        <ToolButton
          icon={Link2}
          label={canvas.linking ? 'Отмена связи' : 'Связать'}
          active={canvas.linking}
          onClick={() => (canvas.linking ? canvas.cancelLink() : canvas.startLink())}
        />
        <ToolButton
          icon={Copy}
          label="Копировать"
          disabled={canvas.selectedIds.length === 0}
          onClick={() => canvas.copySelection()}
        />
        <ToolButton
          icon={ClipboardPaste}
          label="Вставить"
          disabled={!canvas.clipboard}
          onClick={() => void canvas.paste()}
        />
        <ToolButton
          icon={Undo2}
          label="Отменить"
          disabled={canvas.past.length === 0}
          onClick={() => void canvas.undo()}
        />
        <ToolButton
          icon={Redo2}
          label="Повторить"
          disabled={canvas.future.length === 0}
          onClick={() => void canvas.redo()}
        />
        <ToolButton
          icon={Trash2}
          label="Удалить"
          danger
          disabled={canvas.selectedIds.length === 0}
          onClick={() => void canvas.deleteSelected()}
        />
      </div>
      <Divider />
      <div className="flex items-center gap-0.5">
        <span className="text-[10px] uppercase tracking-wide text-dim px-1 hidden 2xl:inline">
          Вид
        </span>
        <ToolButton
          icon={BoxSelect}
          label="Рамка выбора"
          active={canvas.selectMode}
          onClick={() => canvas.toggleSelectMode()}
        />
        <ToolButton icon={Maximize} label="Уместить" onClick={() => canvasApi.fit()} />
        <ToolButton
          icon={Focus}
          label="Вписать выделенное"
          disabled={canvas.selectedIds.length === 0}
          onClick={() => canvasApi.fitSelection(useCanvasStore.getState().selectedIds)}
        />
        <ToolButton
          icon={Download}
          label="Экспорт"
          onClick={() => currentBoardId && void exportBoard(currentBoardId)}
        />
      </div>
      <div className="ml-auto">
        <ToolButton icon={Command} label="Команды" onClick={() => ui.setPaletteOpen(true)} />
      </div>
    </div>
  );
}
