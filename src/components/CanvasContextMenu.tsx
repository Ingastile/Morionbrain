// Контекстные меню канваса: правый клик / long-press по пустому месту, карточке или связи.
import {
  StickyNote,
  CheckSquare,
  PenTool,
  Group,
  ClipboardPaste,
  Maximize,
  Focus,
  FileCode2,
  BoxSelect,
  Link2,
  Copy,
  CopyPlus,
  Trash2,
  ArrowUpToLine,
  ArrowDownToLine,
  Tag,
  Spline,
} from 'lucide-react';
import { useCanvasStore } from '../stores/canvasStore';
import { useBoardsStore } from '../stores/boardsStore';
import { useNotesStore } from '../stores/notesStore';
import { useTasksStore } from '../stores/tasksStore';
import { useUiStore } from '../stores/uiStore';
import { canvasApi } from '../canvasApi';
import { exportBoardHtml } from '../services/storage';
import { db } from '../db';
import { EMPTY_PNG, uid } from '../utils';

export interface CtxMenuState {
  kind: 'pane' | 'node' | 'edge';
  x: number;
  y: number;
  id?: string;
}

function Item({
  icon: Icon,
  label,
  onClick,
  danger,
  disabled,
}: {
  icon: typeof StickyNote;
  label: string;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      disabled={disabled}
      className="btn w-full justify-start !px-3 !py-2 !text-[13px]"
      style={danger ? { color: 'var(--danger)' } : undefined}
      onClick={onClick}
    >
      <Icon size={15} /> {label}
    </button>
  );
}

export function CanvasContextMenu({ menu, onClose }: { menu: CtxMenuState; onClose: () => void }) {
  const canvas = useCanvasStore.getState();

  const addAt = async (type: 'note' | 'task' | 'drawing' | 'group') => {
    const pos = canvasApi.fromScreen(menu.x, menu.y);
    if (type === 'note') {
      const note = await useNotesStore.getState().create();
      await canvas.addCard('note', pos, { noteId: note.id, color: '#fef3c7' });
    } else if (type === 'task') {
      const task = await useTasksStore.getState().create();
      await canvas.addCard('task', pos, { taskId: task.id });
    } else if (type === 'drawing') {
      const drawing = { id: uid(), png: EMPTY_PNG, updatedAt: Date.now() };
      await db.drawings.add(drawing);
      const card = await canvas.addCard('drawing', pos, {
        drawingId: drawing.id,
        title: 'Рисунок',
      });
      useUiStore.getState().openDrawing(card.id);
    } else {
      await canvas.addCard('group', pos, { title: 'Группа', color: '#6366f1' });
    }
  };

  const left = Math.min(menu.x, window.innerWidth - 230);
  // Высота меню выросла (появилось «Вписать выделенное») — не даём вылезти за низ экрана
  const top = Math.min(menu.y, window.innerHeight - 380);

  return (
    <div
      className="fixed inset-0 z-50"
      onClick={onClose}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        className="absolute card-panel p-1 w-52"
        style={{ left, top }}
        onClick={(e) => e.stopPropagation()}
      >
        {menu.kind === 'pane' && (
          <>
            <Item
              icon={StickyNote}
              label="Новая заметка"
              onClick={() => {
                void addAt('note');
                onClose();
              }}
            />
            <Item
              icon={CheckSquare}
              label="Новая задача"
              onClick={() => {
                void addAt('task');
                onClose();
              }}
            />
            <Item
              icon={PenTool}
              label="Рисунок"
              onClick={() => {
                void addAt('drawing');
                onClose();
              }}
            />
            <Item
              icon={Group}
              label="Группа"
              onClick={() => {
                void addAt('group');
                onClose();
              }}
            />
            <div className="h-px my-1" style={{ background: 'var(--border)' }} />
            <Item
              icon={ClipboardPaste}
              label="Вставить"
              disabled={!canvas.clipboard}
              onClick={() => {
                void canvas.paste();
                onClose();
              }}
            />
            <Item
              icon={BoxSelect}
              label="Выделить всё"
              onClick={() => {
                canvas.selectAll();
                onClose();
              }}
            />
            <Item
              icon={Maximize}
              label="Уместить на экране"
              onClick={() => {
                canvasApi.fit();
                onClose();
              }}
            />
            <Item
              icon={Focus}
              label="Вписать выделенное"
              disabled={canvas.selectedIds.length === 0}
              onClick={() => {
                canvasApi.fitSelection(canvas.selectedIds);
                onClose();
              }}
            />
            <div className="h-px my-1" style={{ background: 'var(--border)' }} />
            <Item
              icon={FileCode2}
              label="Снимок в HTML"
              onClick={() => {
                const boardId = useBoardsStore.getState().currentBoardId;
                if (boardId) void exportBoardHtml(boardId);
                onClose();
              }}
            />
          </>
        )}
        {menu.kind === 'node' && menu.id && (
          <>
            <Item
              icon={Link2}
              label="Связать отсюда"
              onClick={() => {
                canvas.startLink(menu.id);
                onClose();
              }}
            />
            <Item
              icon={Focus}
              label="Вписать выделенное"
              onClick={() => {
                const st = useCanvasStore.getState();
                // Если карточка входит в выделение — вписываем всю группу, иначе только её
                const ids = st.selectedIds.includes(menu.id!) ? st.selectedIds : [menu.id!];
                canvasApi.fitSelection(ids);
                onClose();
              }}
            />
            <div className="h-px my-1" style={{ background: 'var(--border)' }} />
            <Item
              icon={Copy}
              label="Копировать"
              onClick={() => {
                canvas.selectOne(menu.id!);
                canvas.copySelection();
                onClose();
              }}
            />
            <Item
              icon={CopyPlus}
              label="Дублировать"
              onClick={() => {
                void canvas.duplicateCard(menu.id!);
                onClose();
              }}
            />
            <div className="h-px my-1" style={{ background: 'var(--border)' }} />
            <Item
              icon={ArrowUpToLine}
              label="На передний план"
              onClick={() => {
                void canvas.bringToFront(menu.id!);
                onClose();
              }}
            />
            <Item
              icon={ArrowDownToLine}
              label="На задний план"
              onClick={() => {
                void canvas.sendToBack(menu.id!);
                onClose();
              }}
            />
            <div className="h-px my-1" style={{ background: 'var(--border)' }} />
            <Item
              icon={Trash2}
              label="Удалить"
              danger
              onClick={() => {
                void canvas.deleteCards([menu.id!]);
                onClose();
              }}
            />
          </>
        )}
        {menu.kind === 'edge' && menu.id && (
          <>
            <Item
              icon={Tag}
              label="Изменить подпись"
              onClick={() => {
                const e = canvas.edges.find((x) => x.id === menu.id);
                const label = window.prompt('Подпись связи (пусто — убрать):', e?.label ?? '');
                if (label !== null) void canvas.updateEdge(menu.id!, { label: label || undefined });
                onClose();
              }}
            />
            <Item
              icon={Spline}
              label="Пунктир / сплошная"
              onClick={() => {
                const e = canvas.edges.find((x) => x.id === menu.id);
                if (e)
                  void canvas.updateEdge(menu.id!, {
                    style: e.style === 'dashed' ? 'solid' : 'dashed',
                  });
                onClose();
              }}
            />
            <div className="h-px my-1" style={{ background: 'var(--border)' }} />
            <Item
              icon={Trash2}
              label="Удалить связь"
              danger
              onClick={() => {
                void canvas.deleteEdge(menu.id!);
                onClose();
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}
