// Карточка задачи в списках и Kanban.
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { CalendarClock, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Task } from '../types';
import { useTasksStore } from '../stores/tasksStore';

const PRIORITY_LABEL: Record<Task['priority'], string> = {
  low: 'Низкий',
  medium: 'Средний',
  high: 'Высокий',
};
const PRIORITY_CLS: Record<Task['priority'], string> = {
  low: 'bg-sky-500/10 text-sky-500',
  medium: 'bg-amber-500/10 text-amber-500',
  high: 'bg-red-500/10 text-red-500',
};

export function TaskCard({ task, draggable = false }: { task: Task; draggable?: boolean }) {
  const { update, setStatus, remove, toggleChecklist, addChecklistItem } = useTasksStore();
  const [newItem, setNewItem] = useState('');
  const overdue = task.deadline != null && task.status !== 'done' && task.deadline < Date.now();

  return (
    <div
      className="card-panel p-3 space-y-2"
      draggable={draggable}
      onDragStart={(e) => e.dataTransfer.setData('text/task-id', task.id)}
    >
      <div className="flex items-start gap-2">
        <input
          type="checkbox"
          title="Отметить выполненной"
          className="mt-1 accent-indigo-500"
          checked={task.status === 'done'}
          onChange={(e) => void setStatus(task.id, e.target.checked ? 'done' : 'todo')}
        />
        <input
          className={`flex-1 bg-transparent text-sm font-medium outline-none ${task.status === 'done' ? 'line-through opacity-50' : ''}`}
          title="Название задачи"
          value={task.title}
          onChange={(e) => void update(task.id, { title: e.target.value })}
        />
        <button
          type="button"
          className="btn !p-1"
          title="Удалить задачу"
          style={{ color: 'var(--danger)' }}
          onClick={() => {
            if (window.confirm('Удалить задачу?')) void remove(task.id);
          }}
        >
          <Trash2 size={14} />
        </button>
      </div>

      <textarea
        className="input !text-xs resize-none"
        title="Описание задачи"
        rows={2}
        placeholder="Описание…"
        value={task.description}
        onChange={(e) => void update(task.id, { description: e.target.value })}
      />

      <div className="flex flex-wrap items-center gap-2">
        <label
          className={`flex items-center gap-1 text-[11px] px-2 py-1 rounded-lg border border-app ${overdue ? 'text-red-500 border-red-500/40' : 'text-dim'}`}
          title="Дедлайн"
        >
          <CalendarClock size={12} />
          <input
            type="datetime-local"
            className="bg-transparent outline-none text-[11px] cursor-pointer"
            title="Дедлайн задачи"
            value={task.deadline ? format(task.deadline, "yyyy-MM-dd'T'HH:mm") : ''}
            onChange={(e) =>
              void update(task.id, {
                deadline: e.target.value ? new Date(e.target.value).getTime() : undefined,
              })
            }
          />
        </label>
        <select
          className={`text-[11px] px-2 py-1 rounded-lg border-0 cursor-pointer ${PRIORITY_CLS[task.priority]}`}
          title="Приоритет"
          value={task.priority}
          onChange={(e) => void update(task.id, { priority: e.target.value as Task['priority'] })}
        >
          {Object.entries(PRIORITY_LABEL).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <select
          className="text-[11px] px-2 py-1 rounded-lg bg-panel-2 border border-app cursor-pointer"
          title="Статус"
          value={task.status}
          onChange={(e) => void setStatus(task.id, e.target.value as Task['status'])}
        >
          <option value="todo">Сделать</option>
          <option value="doing">В работе</option>
          <option value="done">Готово</option>
        </select>
        <select
          className="text-[11px] px-2 py-1 rounded-lg bg-panel-2 border border-app cursor-pointer"
          title="Повтор"
          value={task.repeat ?? ''}
          onChange={(e) =>
            void update(task.id, { repeat: (e.target.value || undefined) as Task['repeat'] })
          }
        >
          <option value="">Без повтора</option>
          <option value="daily">Ежедневно</option>
          <option value="weekly">Еженедельно</option>
          <option value="monthly">Ежемесячно</option>
        </select>
        {task.deadline && (
          <span className="text-[10px] text-dim">
            {format(task.deadline, 'd MMMM, HH:mm', { locale: ru })}
          </span>
        )}
      </div>

      <input
        className="input !text-xs"
        title="Теги через запятую"
        placeholder="Теги через запятую…"
        defaultValue={task.tags.join(', ')}
        onBlur={(e) =>
          void update(task.id, {
            tags: e.target.value
              .split(',')
              .map((t) => t.trim().replace(/^#/, ''))
              .filter(Boolean),
          })
        }
      />

      {task.checklist.length > 0 && (
        <div className="space-y-1">
          {task.checklist.map((c) => (
            <label
              key={c.id}
              className="flex items-center gap-2 text-xs cursor-pointer"
              title={c.text}
            >
              <input
                type="checkbox"
                className="accent-indigo-500"
                checked={c.done}
                onChange={() => void toggleChecklist(task.id, c.id)}
              />
              <span className={c.done ? 'line-through opacity-50' : ''}>{c.text}</span>
            </label>
          ))}
        </div>
      )}
      <div className="flex gap-1.5">
        <input
          className="input !text-xs flex-1"
          title="Новый пункт чек-листа"
          placeholder="Пункт чек-листа…"
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
        />
        <button
          type="button"
          className="btn btn-active !text-xs"
          title="Добавить пункт чек-листа"
          onClick={() => {
            void addChecklistItem(task.id, newItem);
            setNewItem('');
          }}
        >
          <Plus size={13} /> Добавить
        </button>
      </div>
    </div>
  );
}
