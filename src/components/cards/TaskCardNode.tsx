import type { NodeProps } from '@xyflow/react';
import { format } from 'date-fns';
import { AlertCircle, ArrowDown, ArrowUp, Minus } from 'lucide-react';
import { CardChrome } from './CardChrome';
import type { CardNode, Task } from '../../types';
import { useTasksStore } from '../../stores/tasksStore';

const PRIORITY_META: Record<Task['priority'], { label: string; icon: typeof Minus; cls: string }> =
  {
    high: { label: 'Высокий', icon: ArrowUp, cls: 'text-red-500' },
    medium: { label: 'Средний', icon: Minus, cls: 'text-amber-500' },
    low: { label: 'Низкий', icon: ArrowDown, cls: 'text-sky-500' },
  };
const STATUS_LABEL: Record<Task['status'], string> = {
  todo: 'Сделать',
  doing: 'В работе',
  done: 'Готово',
};

export function TaskCardNode({ data, selected }: NodeProps) {
  const card = (data as { card: CardNode }).card;
  const task = useTasksStore((s) => s.tasks.find((t) => t.id === card.taskId));
  const setStatus = useTasksStore((s) => s.setStatus);
  const toggleChecklist = useTasksStore((s) => s.toggleChecklist);
  if (!task)
    return (
      <CardChrome card={card} selected={selected}>
        <div className="p-3 text-xs text-dim">Задача удалена</div>
      </CardChrome>
    );

  const P = PRIORITY_META[task.priority];
  const overdue = task.deadline != null && task.status !== 'done' && task.deadline < Date.now();

  return (
    <CardChrome card={card} selected={selected}>
      <div
        className="h-1 w-full shrink-0"
        style={{
          background: overdue ? 'var(--danger)' : 'var(--accent)',
          opacity: task.status === 'done' ? 0.3 : 1,
        }}
      />
      <div className="flex items-center gap-1.5 px-3 pt-2">
        <P.icon size={13} className={`${P.cls} shrink-0`} />
        <div
          className={`text-xs font-semibold truncate flex-1 ${task.status === 'done' ? 'line-through opacity-60' : ''}`}
        >
          {task.title}
        </div>
      </div>
      <div className="px-3 pt-1 flex items-center gap-2 text-[10px] text-dim">
        <select
          className="nodrag bg-transparent border border-app rounded-lg px-1 py-0.5 text-[10px] cursor-pointer"
          title="Статус задачи"
          value={task.status}
          onChange={(e) => void setStatus(task.id, e.target.value as Task['status'])}
        >
          {Object.entries(STATUS_LABEL).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        {task.deadline != null && (
          <span className={overdue ? 'text-red-500 font-semibold flex items-center gap-0.5' : ''}>
            {overdue && <AlertCircle size={10} />}
            {format(task.deadline, 'dd.MM.yyyy')}
          </span>
        )}
        {task.repeat && <span title="Повторяющаяся задача">🔁</span>}
      </div>
      {task.checklist.length > 0 && (
        <div className="px-3 py-1.5 space-y-0.5 overflow-hidden flex-1">
          {task.checklist.slice(0, 4).map((c) => (
            <label
              key={c.id}
              className="flex items-center gap-1.5 text-[11px] cursor-pointer"
              title={c.text}
            >
              <input
                type="checkbox"
                checked={c.done}
                onChange={() => void toggleChecklist(task.id, c.id)}
                className="nodrag accent-indigo-500 cursor-pointer"
              />
              <span className={`truncate ${c.done ? 'line-through opacity-50' : ''}`}>
                {c.text}
              </span>
            </label>
          ))}
          {task.checklist.length > 4 && (
            <div className="text-[10px] text-dim">ещё {task.checklist.length - 4}…</div>
          )}
        </div>
      )}
    </CardChrome>
  );
}
