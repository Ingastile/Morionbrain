// Мобильная нижняя навигация (<768px).
import { Inbox, Map, CheckSquare, Calendar, Menu } from 'lucide-react';
import { useUiStore, type View } from '../stores/uiStore';

const TABS: { view: View; label: string; icon: typeof Inbox }[] = [
  { view: 'inbox', label: 'Inbox', icon: Inbox },
  { view: 'board', label: 'Карта', icon: Map },
  { view: 'tasks', label: 'Задачи', icon: CheckSquare },
  { view: 'calendar', label: 'Календарь', icon: Calendar },
  { view: 'more', label: 'Ещё', icon: Menu },
];

export function BottomTabs() {
  const { view, navigate } = useUiStore();
  return (
    <nav className="shrink-0 border-t border-app bg-panel grid grid-cols-5 safe-bottom">
      {TABS.map(({ view: v, label, icon: Icon }) => {
        const active =
          v === 'more'
            ? ['more', 'settings', 'files', 'tags', 'search', 'profile'].includes(view)
            : view === v;
        const target: View = v;
        return (
          <button
            key={v}
            type="button"
            title={label}
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[52px] text-[10px] ${active ? 'text-accent' : 'text-dim'}`}
            onClick={() => navigate(target)}
          >
            <Icon size={21} />
            {label}
          </button>
        );
      })}
    </nav>
  );
}
