// Мобильная шапка: название раздела, overflow-меню «⋮» (отменить/повторить/уместить),
// кнопка «Команды». Выпадающие списки досок — кнопкой слева.
import { useEffect, useState } from 'react';
import {
  Command,
  MoreVertical,
  Undo2,
  Redo2,
  Maximize,
  Focus,
  BoxSelect,
  Download,
  SlidersHorizontal,
  ChevronDown,
  Plus,
} from 'lucide-react';
import { useUiStore } from '../stores/uiStore';
import { useBoardsStore } from '../stores/boardsStore';
import { useCanvasStore } from '../stores/canvasStore';
import { canvasApi } from '../canvasApi';
import { exportBoard } from '../services/storage';
import { useSettingsStore } from '../stores/settingsStore';
import { Avatar } from './Avatar';

const TITLES: Record<string, string> = {
  board: 'Карта',
  inbox: 'Inbox',
  tasks: 'Задачи',
  calendar: 'Календарь',
  files: 'Файлы',
  tags: 'Теги',
  search: 'Поиск',
  profile: 'Профиль',
  settings: 'Настройки',
  more: 'Ещё',
};

export function MobileHeader() {
  const { view, navigate, setPaletteOpen } = useUiStore();
  const { boards, currentBoardId, setCurrent } = useBoardsStore();
  const canvas = useCanvasStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [boardsOpen, setBoardsOpen] = useState(false);
  const board = boards.find((b) => b.id === currentBoardId);

  // Меню не должны «висеть» поверх другого раздела после перехода
  useEffect(() => {
    setBoardsOpen(false);
    setMenuOpen(false);
  }, [view]);
  const userName = useSettingsStore((st) => st.userName);
  const userAvatar = useSettingsStore((st) => st.userAvatar);

  return (
    <div className="shrink-0 border-b border-app bg-panel px-1.5 py-1 flex items-center gap-1 relative">
      {view === 'board' ? (
        <button
          type="button"
          className="btn !text-sm font-semibold"
          title="Выбрать доску"
          onClick={() => setBoardsOpen(!boardsOpen)}
        >
          <span
            className="w-2.5 h-2.5 rounded-full"
            style={{ background: board?.color ?? '#6366f1' }}
          />
          <span className="max-w-36 truncate">{board?.name ?? 'Доска'}</span>
          <ChevronDown size={14} />
        </button>
      ) : (
        <div className="text-sm font-semibold px-2">{TITLES[view]}</div>
      )}
      <div className="flex-1" />
      <button
        type="button"
        className="btn"
        title="Открыть палитру команд"
        onClick={() => setPaletteOpen(true)}
      >
        <Command size={17} />
      </button>
      <button
        type="button"
        className="ml-0.5 shrink-0"
        title="Профиль"
        aria-label="Открыть профиль"
        onClick={() => navigate('profile')}
      >
        <Avatar name={userName} avatar={userAvatar} size={30} />
      </button>
      {view === 'board' && (
        <button
          type="button"
          className="btn"
          title="Ещё действия"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <MoreVertical size={17} />
        </button>
      )}

      {boardsOpen && (
        <div
          className="absolute left-2 top-12 z-40 card-panel p-1.5 w-56"
          onMouseLeave={() => setBoardsOpen(false)}
        >
          {boards.map((b) => (
            <button
              key={b.id}
              type="button"
              title={b.name}
              className={`btn w-full justify-start !px-3 !py-2.5 !text-sm ${b.id === currentBoardId ? 'btn-active' : ''}`}
              onClick={() => {
                setCurrent(b.id);
                navigate('board');
                setBoardsOpen(false);
              }}
            >
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: b.color }} />
              <span className="truncate">{b.name}</span>
            </button>
          ))}
          <button
            type="button"
            className="btn w-full justify-start !px-3 !py-2.5 text-dim"
            title="Создать доску"
            onClick={() => {
              setBoardsOpen(false);
              useUiStore.getState().setNewBoardOpen(true);
            }}
          >
            <Plus size={15} /> Новая доска
          </button>
        </div>
      )}

      {menuOpen && (
        <div
          className="absolute right-2 top-12 z-40 card-panel p-1.5 w-56"
          onMouseLeave={() => setMenuOpen(false)}
        >
          <button
            type="button"
            className="btn w-full justify-start !px-3 !py-2.5 !text-sm"
            title="Отменить"
            disabled={canvas.past.length === 0}
            onClick={() => {
              void canvas.undo();
              setMenuOpen(false);
            }}
          >
            <Undo2 size={15} /> Отменить
          </button>
          <button
            type="button"
            className="btn w-full justify-start !px-3 !py-2.5 !text-sm"
            title="Повторить"
            disabled={canvas.future.length === 0}
            onClick={() => {
              void canvas.redo();
              setMenuOpen(false);
            }}
          >
            <Redo2 size={15} /> Повторить
          </button>
          <button
            type="button"
            className="btn w-full justify-start !px-3 !py-2.5 !text-sm"
            title="Уместить на экране"
            onClick={() => {
              canvasApi.fit();
              setMenuOpen(false);
            }}
          >
            <Maximize size={15} /> Уместить на экране
          </button>
          <button
            type="button"
            className="btn w-full justify-start !px-3 !py-2.5 !text-sm"
            title="Приблизить только выделенные карточки"
            disabled={canvas.selectedIds.length === 0}
            onClick={() => {
              canvasApi.fitSelection(useCanvasStore.getState().selectedIds);
              setMenuOpen(false);
            }}
          >
            <Focus size={15} /> Вписать выделенное
          </button>
          <button
            type="button"
            className="btn w-full justify-start !px-3 !py-2.5 !text-sm"
            title="Свойства карточки"
            disabled={canvas.selectedIds.length !== 1}
            onClick={() => {
              useUiStore.getState().setDetailsOpen(true);
              setMenuOpen(false);
            }}
          >
            <SlidersHorizontal size={15} /> Свойства карточки
          </button>
          <button
            type="button"
            className={`btn w-full justify-start !px-3 !py-2.5 !text-sm ${canvas.selectMode ? 'btn-active' : ''}`}
            title="Рамка выбора"
            onClick={() => {
              canvas.toggleSelectMode();
              setMenuOpen(false);
            }}
          >
            <BoxSelect size={15} /> Рамка выбора
          </button>
          <button
            type="button"
            className="btn w-full justify-start !px-3 !py-2.5 !text-sm"
            title="Экспорт доски"
            onClick={() => {
              if (currentBoardId) void exportBoard(currentBoardId);
              setMenuOpen(false);
            }}
          >
            <Download size={15} /> Экспорт доски
          </button>
        </div>
      )}
    </div>
  );
}
