import { useState } from 'react';
import {
  Inbox,
  CheckSquare,
  Calendar,
  Paperclip,
  Tags,
  Search,
  UserRound,
  Settings as SettingsIcon,
  Plus,
  MoreHorizontal,
  Pencil,
  Trash2,
} from 'lucide-react';
import { useBoardsStore } from '../stores/boardsStore';
import { useUiStore, type View } from '../stores/uiStore';
import { useSettingsStore } from '../stores/settingsStore';
import { Avatar } from './Avatar';
import { BOARD_COLORS } from '../utils';

const NAV: { view: View; label: string; icon: typeof Inbox }[] = [
  { view: 'inbox', label: 'Inbox', icon: Inbox },
  { view: 'tasks', label: 'Задачи', icon: CheckSquare },
  { view: 'calendar', label: 'Календарь', icon: Calendar },
  { view: 'files', label: 'Файлы', icon: Paperclip },
  { view: 'tags', label: 'Теги', icon: Tags },
  { view: 'search', label: 'Поиск', icon: Search },
  { view: 'profile', label: 'Профиль', icon: UserRound },
];

export function Sidebar() {
  const { boards, currentBoardId, setCurrent, createBoard, renameBoard, deleteBoard } =
    useBoardsStore();
  const { view, navigate } = useUiStore();
  const userName = useSettingsStore((s) => s.userName);
  const userAvatar = useSettingsStore((s) => s.userAvatar);
  const [menuFor, setMenuFor] = useState<string | null>(null);

  const addBoard = async () => {
    const name = window.prompt('Название новой доски:', 'Новая доска');
    if (name) {
      await createBoard(name, BOARD_COLORS[boards.length % BOARD_COLORS.length]);
      navigate('board');
    }
  };

  return (
    <aside className="w-60 shrink-0 flex flex-col border-r border-app bg-panel">
      <button
        type="button"
        className="px-3 py-3 flex items-center gap-2 border-b border-app w-full text-left hover:bg-soft transition-colors"
        title="Открыть профиль"
        onClick={() => navigate('profile')}
      >
        <Avatar name={userName} avatar={userAvatar} size={30} />
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-sm truncate leading-tight">Второй мозг</div>
          <div className="text-[11px] text-dim truncate leading-tight">{userName}</div>
        </div>
      </button>

      <nav className="flex-1 overflow-y-auto p-2 space-y-0.5">
        <div className="px-2 pt-1 pb-1 text-[11px] uppercase tracking-wide text-dim">Доски</div>
        {boards.map((b) => (
          <div
            key={b.id}
            role="button"
            tabIndex={0}
            aria-label={`Выбрать доску ${b.name}`}
            className={`group relative flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-400 ${
              view === 'board' && currentBoardId === b.id
                ? 'bg-accent-soft text-accent'
                : 'hover:bg-soft'
            }`}
            onClick={() => {
              setCurrent(b.id);
              navigate('board');
            }}
            onKeyDown={(e) => {
              if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
              e.preventDefault();
              setCurrent(b.id);
              navigate('board');
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              setMenuFor(menuFor === b.id ? null : b.id);
            }}
          >
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: b.color }} />
            <span className="truncate flex-1">{b.name}</span>
            <button
              type="button"
              title="Действия с доской"
              aria-label="Действия с доской"
              className="btn !p-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100"
              onClick={(e) => {
                e.stopPropagation();
                setMenuFor(menuFor === b.id ? null : b.id);
              }}
            >
              <MoreHorizontal size={14} />
            </button>
            {menuFor === b.id && (
              <div
                className="absolute right-2 top-8 z-40 card-panel p-1 w-44"
                onMouseLeave={() => setMenuFor(null)}
              >
                <button
                  type="button"
                  className="btn w-full justify-start"
                  title="Переименовать доску"
                  onClick={() => {
                    const name = window.prompt('Новое название доски:', b.name);
                    if (name) void renameBoard(b.id, name);
                    setMenuFor(null);
                  }}
                >
                  <Pencil size={14} /> Переименовать
                </button>
                <button
                  type="button"
                  className="btn w-full justify-start"
                  style={{ color: 'var(--danger)' }}
                  title="Удалить доску"
                  onClick={() => {
                    void deleteBoard(b.id);
                    setMenuFor(null);
                  }}
                >
                  <Trash2 size={14} /> Удалить
                </button>
              </div>
            )}
          </div>
        ))}
        <button
          type="button"
          className="btn w-full justify-start text-dim"
          title="Создать доску"
          onClick={() => void addBoard()}
        >
          <Plus size={15} /> Новая доска
        </button>

        <div className="px-2 pt-4 pb-1 text-[11px] uppercase tracking-wide text-dim">Разделы</div>
        {NAV.map(({ view: v, label, icon: Icon }) => (
          <button
            key={v}
            type="button"
            title={label}
            className={`btn w-full justify-start !px-2.5 !py-2 !text-sm ${view === v ? 'btn-active' : ''}`}
            onClick={() => navigate(v)}
          >
            <Icon size={16} /> {label}
          </button>
        ))}
      </nav>

      <div className="p-2 border-t border-app">
        <button
          type="button"
          title="Настройки"
          className={`btn w-full justify-start !px-2.5 !py-2 !text-sm ${view === 'settings' ? 'btn-active' : ''}`}
          onClick={() => navigate('settings')}
        >
          <SettingsIcon size={16} /> Настройки
        </button>
        <div className="px-2.5 pt-2 text-xs text-dim truncate" title={userName}>
          {userName}
        </div>
      </div>
    </aside>
  );
}
