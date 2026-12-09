// Палитра команд — открывается ТОЛЬКО кликом по кнопке «Команды» (⌘) в тулбаре
// или пунктом меню. Поле ввода внутри палитры фильтрует список.
import { useMemo, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { UserRound } from 'lucide-react';
import {
  StickyNote,
  CheckSquare,
  Image as ImageIcon,
  Paperclip,
  PenTool,
  Group,
  Link2,
  Undo2,
  Redo2,
  Maximize,
  Focus,
  FileCode2,
  BoxSelect,
  Download,
  Upload,
  Search,
  Settings as SettingsIcon,
  Calendar,
  Inbox,
  Trash2,
  Copy,
  ClipboardPaste,
  Command,
  Map,
  Tags,
  Info,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useCanvasStore } from '../stores/canvasStore';
import { useNotesStore } from '../stores/notesStore';
import { useTasksStore } from '../stores/tasksStore';
import { useUiStore } from '../stores/uiStore';
import { useBoardsStore } from '../stores/boardsStore';
import { canvasApi } from '../canvasApi';
import { exportAll, importAll, exportBoard, exportBoardHtml } from '../services/storage';
import { pickFiles } from '../services/files';
import { db } from '../db';
import { EMPTY_PNG, uid } from '../utils';

interface Cmd {
  id: string;
  label: string;
  hint: string;
  icon: LucideIcon;
  run: () => void | Promise<void>;
}

export function CommandPalette() {
  const open = useUiStore((s) => s.paletteOpen);
  // Подписка нужна, чтобы команды вроде «Вставить» честно гасились, когда делать нечего
  const pastLen = useCanvasStore((st) => st.past.length);
  const futureLen = useCanvasStore((st) => st.future.length);
  const hasClipboard = useCanvasStore((st) => st.clipboard !== null);
  const selectionLen = useCanvasStore((st) => st.selectedIds.length);
  const close = () => useUiStore.getState().setPaletteOpen(false);
  const [q, setQ] = useState('');

  const commands = useMemo<Cmd[]>(() => {
    const canvas = useCanvasStore.getState();
    const ui = useUiStore.getState();
    const center = () => canvasApi.center(useCanvasStore.getState().cards);
    const wrap = (fn: () => void | Promise<void>) => async () => {
      await fn();
      close();
    };
    return [
      {
        id: 'new-note',
        label: 'Новая заметка',
        hint: 'Создать карточку-заметку в центре доски',
        icon: StickyNote,
        run: wrap(async () => {
          const note = await useNotesStore.getState().create();
          await canvas.addCard('note', center(), { noteId: note.id, color: '#fef3c7' });
          ui.navigate('board');
        }),
      },
      {
        id: 'new-task',
        label: 'Новая задача',
        hint: 'Создать карточку-задачу в центре доски',
        icon: CheckSquare,
        run: wrap(async () => {
          const task = await useTasksStore.getState().create();
          await canvas.addCard('task', center(), { taskId: task.id });
          ui.navigate('board');
        }),
      },
      {
        id: 'add-image',
        label: 'Добавить картинку',
        hint: 'Выбрать изображение и поместить на доску',
        icon: ImageIcon,
        run: wrap(async () => {
          const atts = await pickFiles('unlinked', 'card', true);
          for (const att of atts) {
            const card = await canvas.addCard('image', center(), {
              attachmentId: att.id,
              title: att.fileName,
            });
            await db.attachments.update(att.id, { parentId: card.id });
          }
          ui.navigate('board');
        }),
      },
      {
        id: 'add-file',
        label: 'Добавить файл',
        hint: 'Прикрепить произвольный файл на доску',
        icon: Paperclip,
        run: wrap(async () => {
          const atts = await pickFiles('unlinked', 'card', false);
          for (const att of atts) {
            const card = await canvas.addCard('file', center(), {
              attachmentId: att.id,
              title: att.fileName,
            });
            await db.attachments.update(att.id, { parentId: card.id });
          }
          ui.navigate('board');
        }),
      },
      {
        id: 'add-drawing',
        label: 'Новый рисунок',
        hint: 'Открыть холст tldraw и нарисовать от руки',
        icon: PenTool,
        run: wrap(async () => {
          const drawing = { id: uid(), png: EMPTY_PNG, updatedAt: Date.now() };
          await db.drawings.add(drawing);
          const card = await canvas.addCard('drawing', center(), {
            drawingId: drawing.id,
            title: 'Рисунок',
          });
          ui.navigate('board');
          ui.openDrawing(card.id);
        }),
      },
      {
        id: 'add-group',
        label: 'Создать группу',
        hint: 'Рамка для визуальной группировки карточек',
        icon: Group,
        run: wrap(async () => {
          await canvas.addCard('group', center(), { title: 'Группа', color: '#6366f1' });
          ui.navigate('board');
        }),
      },
      {
        id: 'link',
        label: 'Связать карточки',
        hint: 'Режим связывания: кликните две карточки по очереди',
        icon: Link2,
        run: wrap(() => {
          ui.navigate('board');
          canvas.startLink();
        }),
      },
      {
        id: 'undo',
        label: 'Отменить',
        hint: 'Отменить последнее действие на доске',
        icon: Undo2,
        run: wrap(() => void canvas.undo()),
      },
      {
        id: 'redo',
        label: 'Повторить',
        hint: 'Повторить отменённое действие',
        icon: Redo2,
        run: wrap(() => void canvas.redo()),
      },
      {
        id: 'copy',
        label: 'Копировать выбранное',
        hint: 'Скопировать выделенные карточки',
        icon: Copy,
        run: wrap(() => canvas.copySelection()),
      },
      {
        id: 'paste',
        label: 'Вставить',
        hint: 'Вставить скопированные карточки',
        icon: ClipboardPaste,
        run: wrap(() => void canvas.paste()),
      },
      {
        id: 'delete',
        label: 'Удалить выбранное',
        hint: 'Удалить выделенные карточки и их связи',
        icon: Trash2,
        run: wrap(() => void canvas.deleteSelected()),
      },
      {
        id: 'select-mode',
        label: 'Рамка выбора',
        hint: 'Переключить перетаскивание на выделение рамкой',
        icon: BoxSelect,
        run: wrap(() => canvas.toggleSelectMode()),
      },
      {
        id: 'fit',
        label: 'Уместить на экране',
        hint: 'Показать все карточки доски',
        icon: Maximize,
        run: wrap(() => {
          ui.navigate('board');
          setTimeout(() => canvasApi.fit(), 50);
        }),
      },
      {
        id: 'fit-selection',
        label: 'Вписать выделенное',
        hint: 'Приблизить только выделенные карточки',
        icon: Focus,
        run: wrap(() => {
          ui.navigate('board');
          const ids = useCanvasStore.getState().selectedIds;
          setTimeout(() => canvasApi.fitSelection(ids), 50);
        }),
      },
      {
        id: 'export-board-html',
        label: 'Снимок доски в HTML',
        hint: 'Один файл, который откроется в любом браузере без приложения',
        icon: FileCode2,
        run: wrap(async () => {
          const boardId = useBoardsStore.getState().currentBoardId;
          if (boardId) await exportBoardHtml(boardId);
        }),
      },
      {
        id: 'export-board',
        label: 'Экспорт доски',
        hint: 'Сохранить текущую доску в JSON-файл',
        icon: Download,
        run: wrap(async () => {
          const boardId = useBoardsStore.getState().currentBoardId;
          if (boardId) await exportBoard(boardId);
        }),
      },
      {
        id: 'export-all',
        label: 'Экспорт всей базы',
        hint: 'Полная резервная копия в один JSON-файл',
        icon: Download,
        run: wrap(() => exportAll()),
      },
      {
        id: 'import-all',
        label: 'Импорт базы',
        hint: 'Восстановить данные из JSON-файла',
        icon: Upload,
        run: wrap(async () => {
          await importAll();
        }),
      },
      {
        id: 'go-inbox',
        label: 'Открыть Inbox',
        hint: 'Быстрый сбор заметок и задач',
        icon: Inbox,
        run: wrap(() => ui.navigate('inbox')),
      },
      {
        id: 'go-tasks',
        label: 'Открыть Задачи',
        hint: 'Сегодня / Просрочено / Скоро / Kanban',
        icon: CheckSquare,
        run: wrap(() => ui.navigate('tasks')),
      },
      {
        id: 'go-calendar',
        label: 'Открыть Календарь',
        hint: 'Месячный вид задач с дедлайнами',
        icon: Calendar,
        run: wrap(() => ui.navigate('calendar')),
      },
      {
        id: 'go-profile',
        label: 'Открыть профиль',
        hint: 'Статус, описание и лента',
        icon: UserRound,
        run: wrap(() => ui.navigate('profile')),
      },
      {
        id: 'go-board',
        label: 'Открыть доску',
        hint: 'Вернуться к майндкарте',
        icon: Map,
        run: wrap(() => ui.navigate('board')),
      },
      {
        id: 'go-search',
        label: 'Открыть Поиск',
        hint: 'Глобальный поиск по всему',
        icon: Search,
        run: wrap(() => ui.navigate('search')),
      },
      {
        id: 'go-tags',
        label: 'Открыть Теги',
        hint: 'Все теги заметок и задач',
        icon: Tags,
        run: wrap(() => ui.navigate('tags')),
      },
      {
        id: 'go-settings',
        label: 'Открыть Настройки',
        hint: 'Тема, напоминания, профиль',
        icon: SettingsIcon,
        run: wrap(() => ui.navigate('settings')),
      },
      {
        id: 'about',
        label: 'О приложении',
        hint: 'Версия и описание',
        icon: Info,
        run: wrap(() => ui.setAboutOpen(true)),
      },
    ];
  }, []);

  const unavailable = new Set<string>();
  if (pastLen === 0) unavailable.add('undo');
  if (futureLen === 0) unavailable.add('redo');
  if (!hasClipboard) unavailable.add('paste');
  if (selectionLen === 0) {
    unavailable.add('copy');
    unavailable.add('delete');
    unavailable.add('fit-selection');
  }

  const filtered = q.trim()
    ? commands.filter((c) =>
        (c.label + ' ' + c.hint).toLowerCase().includes(q.trim().toLowerCase()),
      )
    : commands;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-3"
          style={{ background: 'rgba(0,0,0,0.4)' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={close}
        >
          <motion.div
            className="card-panel w-full max-w-xl max-h-[70vh] flex flex-col"
            initial={{ y: -12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -12, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 px-3 py-2.5 border-b border-app">
              <Command size={16} className="text-accent shrink-0" />
              <input
                className="input !border-0 !bg-transparent !p-0 text-sm"
                aria-label="Фильтр команд"
                placeholder="Фильтр команд (необязательно)…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                autoFocus
              />
              <button type="button" className="btn" title="Закрыть палитру" onClick={close}>
                Закрыть
              </button>
            </div>
            <div className="overflow-y-auto p-1.5">
              {filtered.length === 0 && (
                <div className="px-3 py-6 text-sm text-dim text-center">Ничего не найдено</div>
              )}
              {filtered.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={c.hint}
                  disabled={unavailable.has(c.id)}
                  className="btn w-full justify-start !px-3 !py-2.5"
                  onClick={() => void c.run()}
                >
                  <c.icon size={16} className="text-accent shrink-0" />
                  <span className="text-sm">{c.label}</span>
                  <span className="text-xs text-dim ml-auto text-right truncate pl-3">
                    {c.hint}
                  </span>
                </button>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
