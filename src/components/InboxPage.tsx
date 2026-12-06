// Inbox — быстрый сбор: поле ввода создаёт заметку или задачу одной кнопкой.
import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { StickyNote, CheckSquare } from 'lucide-react';
import { useNotesStore } from '../stores/notesStore';
import { useTasksStore } from '../stores/tasksStore';
import { useUiStore } from '../stores/uiStore';
import { stripHtml } from '../utils';

export function InboxPage() {
  const notes = useNotesStore((s) => s.notes);
  const tasks = useTasksStore((s) => s.tasks);
  const createNote = useNotesStore((s) => s.create);
  const createTask = useTasksStore((s) => s.create);
  const openNote = useUiStore((s) => s.openNote);
  const navigate = useUiStore((s) => s.navigate);
  const [text, setText] = useState('');

  const recent = useMemo(() => {
    const ns = Object.values(notes).map((n) => ({ kind: 'note' as const, id: n.id, title: n.title, text: stripHtml(n.html), ts: n.updatedAt }));
    const ts = tasks.map((t) => ({ kind: 'task' as const, id: t.id, title: t.title, text: t.description, ts: t.createdAt }));
    return [
      ...ns.map((n) => ({ ...n, ts: n.ts })),
      ...ts.map((t) => ({ ...t, ts: t.ts })),
    ].sort((a, b) => b.ts - a.ts).slice(0, 30);
  }, [notes, tasks]);

  return (
    <div className="h-full flex flex-col">
      <div className="px-4 py-3 border-b border-app bg-panel">
        <h1 className="text-base font-semibold max-w-2xl mx-auto">Inbox — быстрый сбор</h1>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <div className="max-w-2xl mx-auto space-y-3">
          <div className="card-panel p-3 space-y-2">
            <input
              className="input"
              title="Быстрая запись"
              placeholder="Записать мысль, пока не забыли…"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <div className="flex gap-2">
              <button type="button" className="btn-primary !py-1.5 !text-xs" title="Сохранить как заметку"
                disabled={!text.trim()}
                onClick={async () => { const n = await createNote(text.trim()); setText(''); openNote(n.id); }}>
                <StickyNote size={14} /> В заметку
              </button>
              <button type="button" className="btn-primary !py-1.5 !text-xs" title="Сохранить как задачу"
                disabled={!text.trim()}
                onClick={async () => { await createTask({ title: text.trim() }); setText(''); }}>
                <CheckSquare size={14} /> В задачу
              </button>
            </div>
          </div>
          {recent.map((r) => (
            <button key={`${r.kind}:${r.id}`} type="button"
              title={r.kind === 'note' ? 'Открыть заметку' : 'Открыть в задачах'}
              className="card-panel w-full text-left p-3 flex items-center gap-3 hover:border-accent transition-colors"
              onClick={() => (r.kind === 'note' ? openNote(r.id) : navigate('tasks'))}>
              <span className="w-8 h-8 rounded-xl bg-accent-soft flex items-center justify-center shrink-0">
                {r.kind === 'note' ? <StickyNote size={15} className="text-accent" /> : <CheckSquare size={15} className="text-accent" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium truncate">{r.title}</span>
                {r.text && <span className="block text-xs text-dim truncate">{r.text}</span>}
              </span>
              <span className="text-[10px] text-dim shrink-0">{format(r.ts, 'd MMM', { locale: ru })}</span>
            </button>
          ))}
          {recent.length === 0 && (
            <div className="text-center text-dim text-sm py-12">
              Пока пусто. Запишите первую мысль в поле выше и нажмите «В заметку» или «В задачу».
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
