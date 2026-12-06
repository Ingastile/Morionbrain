// Kanban-доска задач: перетаскивание карточек между колонками мышью.
import { useState } from 'react';
import type { Task, TaskStatus } from '../types';
import { useTasksStore } from '../stores/tasksStore';
import { TaskCard } from './TaskCard';

const COLUMNS: { status: TaskStatus; label: string }[] = [
  { status: 'todo', label: 'Сделать' },
  { status: 'doing', label: 'В работе' },
  { status: 'done', label: 'Готово' },
];

export function Kanban() {
  const tasks = useTasksStore((s) => s.tasks);
  const setStatus = useTasksStore((s) => s.setStatus);
  const [overCol, setOverCol] = useState<TaskStatus | null>(null);

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 h-full">
      {COLUMNS.map((col) => {
        const colTasks: Task[] = tasks.filter((t) => t.status === col.status);
        return (
          <div
            key={col.status}
            className={`flex flex-col rounded-2xl border border-app bg-soft p-2 min-h-40 transition-colors ${overCol === col.status ? 'ring-2 ring-indigo-400' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setOverCol(col.status); }}
            onDragLeave={() => setOverCol(null)}
            onDrop={(e) => {
              e.preventDefault();
              setOverCol(null);
              const id = e.dataTransfer.getData('text/task-id');
              if (id) void setStatus(id, col.status);
            }}
          >
            <div className="flex items-center justify-between px-2 py-1.5">
              <span className="text-xs font-semibold">{col.label}</span>
              <span className="text-[11px] text-dim">{colTasks.length}</span>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 p-0.5">
              {colTasks.map((t) => <TaskCard key={t.id} task={t} draggable />)}
              {colTasks.length === 0 && (
                <div className="text-[11px] text-dim text-center py-6">Перетащите задачу сюда</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
