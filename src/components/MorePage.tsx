// Мобильная страница «Ещё»: разделы, не влезшие в нижние табы.
import {
  Paperclip,
  Tags,
  Search,
  Settings as SettingsIcon,
  Command,
  Download,
  Upload,
  Info,
  ChevronRight,
  UserRound,
} from 'lucide-react';
import { useUiStore, type View } from '../stores/uiStore';
import { exportAll, importAll } from '../services/storage';

export function MorePage() {
  const { navigate, setPaletteOpen, setAboutOpen } = useUiStore();
  const items: { label: string; hint: string; icon: typeof Paperclip; run: () => void }[] = [
    {
      label: 'Профиль',
      hint: 'Статус, био и лента',
      icon: UserRound,
      run: () => navigate('profile' as View),
    },
    { label: 'Файлы', hint: 'Все вложения', icon: Paperclip, run: () => navigate('files' as View) },
    { label: 'Теги', hint: 'Все теги', icon: Tags, run: () => navigate('tags' as View) },
    {
      label: 'Поиск',
      hint: 'Глобальный поиск',
      icon: Search,
      run: () => navigate('search' as View),
    },
    {
      label: 'Команды',
      hint: 'Все действия списком',
      icon: Command,
      run: () => setPaletteOpen(true),
    },
    {
      label: 'Экспорт базы',
      hint: 'Резервная копия в JSON',
      icon: Download,
      run: () => void exportAll(),
    },
    {
      label: 'Импорт базы',
      hint: 'Восстановление из JSON',
      icon: Upload,
      run: () => void importAll(),
    },
    {
      label: 'Настройки',
      hint: 'Внешний вид, доска, уведомления',
      icon: SettingsIcon,
      run: () => navigate('settings'),
    },
    { label: 'О приложении', hint: 'Версия и описание', icon: Info, run: () => setAboutOpen(true) },
  ];
  return (
    <div className="h-full overflow-y-auto p-4">
      <div
        className="max-w-lg mx-auto card-panel divide-y"
        style={{ borderColor: 'var(--border)' }}
      >
        {items.map((it) => (
          <button
            key={it.label}
            type="button"
            title={it.hint}
            className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-soft transition-colors"
            onClick={it.run}
          >
            <span className="w-9 h-9 rounded-xl bg-accent-soft flex items-center justify-center shrink-0">
              <it.icon size={16} className="text-accent" />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-medium">{it.label}</span>
              <span className="block text-[11px] text-dim">{it.hint}</span>
            </span>
            <ChevronRight size={16} className="text-dim" />
          </button>
        ))}
      </div>
    </div>
  );
}
