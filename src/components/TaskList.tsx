// Страница задач: Сегодня / Просрочено / Скоро (7 дней) / Kanban.
import { useMemo, useState } from 'react';
import { addDays, endOfDay, isBefore, isToday } from 'date-fns';
import { Plus } from 'lucide-react';
import { Segmented } from './ui';
import { TaskCard } from './TaskCard';
import { Kanban } from './Kanban';
import { useTasksStore } from '../stores/tasksStore';

type View = 'today' | 'overdue' | 'soon' | 'kanban';

export function TaskList() {
  const tasks = useTasksStore((s) => s.tasks);
  const create = useTasksStore((s) => s.create);
  const [view, setView] = useState<View>('today');

  const filtered = useMemo(() => {
    const now = Date.now();
    if (view === 'today')
      return tasks.filter((t) => t.deadline != null && isToday(t.deadline) && t.status !== 'done');
    if (view === 'overdue')
      return tasks.filter((t) => t.deadline != null && t.status !== 'done' && t.deadline < now);
    if (view === 'soon') {
      const week = endOfDay(addDays(now, 7));
      return tasks.filter(
        (t) =>
          t.deadline != null &&
          t.status !== 'done' &&
          t.deadline >= now &&
          isBefore(t.deadline, week),
      );
    }
    return tasks;
  }, [tasks, view]);

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-3 px-4 py-3 border-b border-app bg-panel flex-wrap">
        <h1 className="text-base font-semibold">Задачи</h1>
        <Segmented<View>
          value={view}
          onChange={setView}
          options={[
            { value: 'today', label: 'Сегодня' },
            { value: 'overdue', label: 'Просрочено' },
            { value: 'soon', label: 'Скоро (7 дней)' },
            { value: 'kanban', label: 'Kanban' },
          ]}
        />
        <div className="flex-1" />
        <button
          type="button"
          className="btn-primary !py-1.5"
          title="Создать задачу"
          onClick={() => {
            const currentView = view;
            void create({
              deadline: currentView === 'today' ? endOfDay(new Date()).getTime() : undefined,
            }).then(() => {
              if (currentView === 'overdue' || currentView === 'soon') setView('kanban');
            });
          }}
        >
          <Plus size={15} /> Новая задача
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        {view === 'kanban' ? (
          <Kanban />
        ) : (
          <div className="max-w-2xl mx-auto space-y-2.5">
            {filtered.map((t) => (
              <TaskCard key={t.id} task={t} />
            ))}
            {filtered.length === 0 && (
              <div className="text-center text-dim text-sm py-16">
                {view === 'today' &&
                  'На сегодня задач нет. Отдохните или запланируйте что-то новое.'}
                {view === 'overdue' && 'Просроченных задач нет — отличная работа!'}
                {view === 'soon' && 'На ближайшие 7 дней ничего не запланировано.'}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
