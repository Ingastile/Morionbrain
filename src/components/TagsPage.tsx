// Все теги с количеством использований; клик — переход в поиск по тегу.
import { useMemo } from 'react';
import { Tag as TagIcon } from 'lucide-react';
import { useNotesStore } from '../stores/notesStore';
import { useTasksStore } from '../stores/tasksStore';
import { useUiStore } from '../stores/uiStore';

export function TagsPage() {
  const notes = useNotesStore((s) => s.notes);
  const tasks = useTasksStore((s) => s.tasks);
  const { setSearchQuery, navigate } = useUiStore();

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    Object.values(notes).forEach((n) => n.tags.forEach((t) => m.set(t, (m.get(t) ?? 0) + 1)));
    tasks.forEach((t) => t.tags.forEach((x) => m.set(x, (m.get(x) ?? 0) + 1)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [notes, tasks]);

  return (
    <div className="h-full flex flex-col">
      <div className="px-4 py-3 border-b border-app bg-panel">
        <h1 className="text-base font-semibold max-w-2xl mx-auto">Теги</h1>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <div className="max-w-2xl mx-auto flex flex-wrap gap-2">
          {counts.map(([tag, count]) => (
            <button key={tag} type="button" title={`Найти всё с тегом #${tag}`}
              className="card-panel px-3 py-2 flex items-center gap-2 hover:border-accent transition-colors"
              onClick={() => { setSearchQuery(tag); navigate('search'); }}>
              <TagIcon size={14} className="text-accent" />
              <span className="text-sm font-medium">#{tag}</span>
              <span className="text-[11px] text-dim">{count}</span>
            </button>
          ))}
          {counts.length === 0 && (
            <div className="text-center text-dim text-sm py-16 w-full">
              Тегов пока нет. Добавляйте их в заметках и задачах через запятую.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
