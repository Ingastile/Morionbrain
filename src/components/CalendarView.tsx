// Собственный месячный календарь на date-fns: точки на днях, список по клику,
// перетаскивание задачи на другой день меняет дедлайн.
import { useMemo, useState } from 'react';
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { ru } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useTasksStore } from '../stores/tasksStore';
import { useSettingsStore } from '../stores/settingsStore';
import { TaskCard } from './TaskCard';
import type { Task } from '../types';

const DOT_CLS: Record<Task['priority'], string> = {
  high: 'bg-red-500',
  medium: 'bg-amber-500',
  low: 'bg-sky-500',
};

export function CalendarView() {
  const tasks = useTasksStore((s) => s.tasks);
  const update = useTasksStore((s) => s.update);
  const create = useTasksStore((s) => s.create);
  const weekStart = useSettingsStore((s) => s.weekStart);
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDay, setSelectedDay] = useState<Date>(() => new Date());
  const [dragOver, setDragOver] = useState<number | null>(null);

  const changeMonth = (offset: number) => {
    const nextMonth = startOfMonth(addMonths(month, offset));
    const nextSelectedDay = new Date(nextMonth);
    nextSelectedDay.setDate(Math.min(selectedDay.getDate(), endOfMonth(nextMonth).getDate()));
    setMonth(nextMonth);
    setSelectedDay(nextSelectedDay);
  };

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(month), { weekStartsOn: weekStart });
    const end = endOfWeek(endOfMonth(month), { weekStartsOn: weekStart });
    const out: Date[] = [];
    let d = start;
    while (d <= end) {
      out.push(d);
      d = addDays(d, 1);
    }
    return out;
  }, [month, weekStart]);

  const byDay = useMemo(() => {
    const m = new Map<string, Task[]>();
    for (const t of tasks) {
      if (t.deadline == null) continue;
      const key = format(t.deadline, 'yyyy-MM-dd');
      if (!m.has(key)) m.set(key, []);
      m.get(key)!.push(t);
    }
    return m;
  }, [tasks]);

  const selectedTasks = byDay.get(format(selectedDay, 'yyyy-MM-dd')) ?? [];
  const weekDays = useMemo(() => {
    const start = startOfWeek(new Date(), { weekStartsOn: weekStart });
    return Array.from({ length: 7 }, (_, i) => format(addDays(start, i), 'EEEEEE', { locale: ru }));
  }, [weekStart]);

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-app bg-panel">
        <h1 className="text-base font-semibold mr-2">Календарь</h1>
        <button
          type="button"
          className="btn"
          title="Предыдущий месяц"
          onClick={() => changeMonth(-1)}
        >
          <ChevronLeft size={16} />
          <span className="hidden sm:inline">Назад</span>
        </button>
        <button
          type="button"
          className="btn btn-active min-w-36 justify-center"
          title="Текущий месяц"
          onClick={() => {
            setMonth(startOfMonth(new Date()));
            setSelectedDay(new Date());
          }}
        >
          {format(month, 'LLLL yyyy', { locale: ru })}
        </button>
        <button
          type="button"
          className="btn"
          title="Следующий месяц"
          onClick={() => changeMonth(1)}
        >
          <span className="hidden sm:inline">Вперёд</span>
          <ChevronRight size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 md:p-4 flex flex-col gap-3">
        <div className="card-panel overflow-hidden">
          <div className="grid grid-cols-7 border-b border-app">
            {weekDays.map((d) => (
              <div key={d} className="text-center text-[11px] font-medium text-dim py-2 uppercase">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((day) => {
              const key = format(day, 'yyyy-MM-dd');
              const dayTasks = byDay.get(key) ?? [];
              const selected = isSameDay(day, selectedDay);
              return (
                <button
                  key={key}
                  type="button"
                  title={`${format(day, 'd MMMM', { locale: ru })} — задач: ${dayTasks.length}. Перетащите задачу на день, чтобы перенести дедлайн.`}
                  className={`relative min-h-14 md:min-h-20 p-1.5 border-b border-r border-app text-left align-top transition-colors
                    ${!isSameMonth(day, month) ? 'opacity-35' : ''}
                    ${selected ? 'bg-accent-soft' : 'hover:bg-soft'}
                    ${dragOver === day.getTime() ? 'ring-2 ring-inset ring-indigo-400' : ''}`}
                  onClick={() => setSelectedDay(day)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(day.getTime());
                  }}
                  onDragLeave={() => setDragOver(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(null);
                    const id = e.dataTransfer.getData('text/task-id');
                    if (!id) return;
                    const old = tasks.find((t) => t.id === id);
                    const d = new Date(day);
                    if (old?.deadline) {
                      const prev = new Date(old.deadline);
                      d.setHours(prev.getHours(), prev.getMinutes(), 0, 0);
                    } else {
                      d.setHours(18, 0, 0, 0);
                    }
                    void update(id, { deadline: d.getTime() });
                  }}
                >
                  <span
                    className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs
                    ${isToday(day) ? 'bg-accent text-white font-semibold' : ''}`}
                  >
                    {format(day, 'd')}
                  </span>
                  {dayTasks.length > 0 && (
                    <span className="absolute bottom-1.5 left-1.5 flex gap-0.5">
                      {dayTasks.slice(0, 4).map((t) => (
                        <span
                          key={t.id}
                          className={`w-1.5 h-1.5 rounded-full ${DOT_CLS[t.priority]} ${t.status === 'done' ? 'opacity-30' : ''}`}
                        />
                      ))}
                    </span>
                  )}
                  {dayTasks.length > 0 && (
                    <span className="absolute bottom-1 right-1.5 text-[9px] text-dim">
                      {dayTasks.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="card-panel p-3">
          <div className="flex items-center justify-between mb-2">
            <div className="text-sm font-semibold">
              {format(selectedDay, 'd MMMM yyyy, EEEE', { locale: ru })}
            </div>
            <button
              type="button"
              className="btn-primary !py-1.5 !text-xs"
              title="Создать задачу на этот день"
              onClick={() => {
                const d = new Date(selectedDay);
                d.setHours(18, 0, 0, 0);
                void create({ deadline: d.getTime() });
              }}
            >
              <Plus size={14} /> Задача на этот день
            </button>
          </div>
          <div className="space-y-2">
            {selectedTasks.map((t) => (
              <TaskCard key={t.id} task={t} draggable />
            ))}
            {selectedTasks.length === 0 && (
              <div className="text-xs text-dim py-4 text-center">
                На этот день задач нет. Перетащите задачу на день или создайте новую кнопкой выше.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
