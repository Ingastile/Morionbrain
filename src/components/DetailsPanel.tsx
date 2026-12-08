// Правая панель: детали выбранной карточки — свойства, теги, вложения, связи.
import { useState } from 'react';
import { format } from 'date-fns';
import { Copy, Paperclip, RefreshCw, ScanText, Trash2, X, ExternalLink } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCanvasStore } from '../stores/canvasStore';
import { useNotesStore } from '../stores/notesStore';
import { useTasksStore } from '../stores/tasksStore';
import { useUiStore } from '../stores/uiStore';
import { useFilePicker } from '../hooks/useFilePicker';
import { db } from '../db';
import { openAttachment } from '../services/files';
import { isOcrCandidate, ocrStatusLabel } from '../services/ocrText';
import { forgetOcr, retryOcr } from '../services/ocrQueue';
import { useOcrProgress } from '../hooks/useOcrProgress';
import { bytesToSize, CARD_COLORS } from '../utils';
import type { Task } from '../types';

function TagsEditor({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  return (
    <div>
      <div className="text-xs text-dim mb-1">Теги (через запятую)</div>
      <input
        className="input"
        title="Теги через запятую"
        defaultValue={tags.join(', ')}
        onBlur={(e) =>
          onChange(
            e.target.value
              .split(',')
              .map((t) => t.trim().replace(/^#/, ''))
              .filter(Boolean),
          )
        }
      />
      <div className="flex flex-wrap gap-1 mt-1.5">
        {tags.map((t) => (
          <span key={t} className="text-[11px] px-2 py-0.5 rounded-full bg-accent-soft text-accent">
            #{t}
          </span>
        ))}
      </div>
    </div>
  );
}

function AttachmentsBlock({
  parentId,
  parentType,
}: {
  parentId: string;
  parentType: 'note' | 'task' | 'card';
}) {
  const { pickAnyFiles } = useFilePicker();
  const atts = useLiveQuery(
    () => db.attachments.where('parentId').equals(parentId).toArray(),
    [parentId],
  );
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <div className="text-xs text-dim">Вложения</div>
        <button
          type="button"
          className="btn !text-[11px] btn-active"
          title="Прикрепить файл"
          onClick={() => void pickAnyFiles(parentId, parentType)}
        >
          <Paperclip size={12} /> Добавить
        </button>
      </div>
      <div className="space-y-1">
        {(atts ?? []).map((a) => (
          <div
            key={a.id}
            className="flex items-center gap-2 text-xs bg-panel-2 rounded-xl px-2 py-1.5 border border-app"
          >
            <Paperclip size={12} className="text-dim shrink-0" />
            <span className="truncate flex-1" title={a.fileName}>
              {a.fileName}
            </span>
            <span className="text-dim text-[10px]">{bytesToSize(a.size)}</span>
            <button
              type="button"
              className="btn !p-1"
              title="Открыть файл"
              onClick={() => void openAttachment(a)}
            >
              <ExternalLink size={12} />
            </button>
            <button
              type="button"
              className="btn !p-1"
              title="Удалить вложение"
              style={{ color: 'var(--danger)' }}
              onClick={() => void db.attachments.delete(a.id)}
            >
              <Trash2 size={12} />
            </button>
          </div>
        ))}
        {(atts ?? []).length === 0 && <div className="text-[11px] text-dim">Нет вложений</div>}
      </div>
    </div>
  );
}

/** Распознанный текст картинки: состояние, результат и кнопки управления. */
function OcrBlock({ attachmentId }: { attachmentId: string }) {
  const att = useLiveQuery(() => db.attachments.get(attachmentId), [attachmentId]);
  const progress = useOcrProgress();
  const [copied, setCopied] = useState(false);

  if (!att || !isOcrCandidate(att)) return null;

  const status = att.ocrStatus;
  const text = att.ocrText ?? '';
  const isRunning = status === 'running';
  const label = isRunning
    ? `${ocrStatusLabel(progress?.status ?? '')}… ${Math.round((progress?.progress ?? 0) * 100)}%`
    : status === 'pending'
      ? 'В очереди на распознавание'
      : status === 'failed'
        ? 'Не получилось распознать'
        : status === 'done'
          ? text
            ? 'Готово'
            : 'Текста на картинке нет'
          : 'Ещё не распознавали';

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <div className="text-xs text-dim flex items-center gap-1.5">
          <ScanText size={12} /> Текст на картинке
        </div>
        <span className="text-[10px] text-dim">{label}</span>
      </div>
      {status === 'failed' && att.ocrError && (
        <div className="text-[11px] text-dim mb-1.5 break-words">{att.ocrError}</div>
      )}
      {text && (
        <div className="text-[11px] whitespace-pre-wrap break-words max-h-40 overflow-y-auto bg-panel-2 rounded-xl px-2 py-1.5 border border-app mb-1.5">
          {text}
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {(status === undefined || status === 'failed' || (status === 'done' && !text)) && (
          <button
            type="button"
            className="btn !text-[11px] btn-active"
            title="Распознать текст на этой картинке"
            onClick={() => void retryOcr(att.id)}
          >
            <ScanText size={12} /> {status === 'failed' ? 'Повторить' : 'Распознать'}
          </button>
        )}
        {text && (
          <>
            <button
              type="button"
              className="btn !text-[11px]"
              title="Скопировать текст"
              onClick={() => {
                void (async () => {
                  try {
                    await navigator.clipboard.writeText(text);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1500);
                  } catch {
                    // Буфер обмена может быть недоступен — молча оставляем как есть
                  }
                })();
              }}
            >
              <Copy size={12} /> {copied ? 'Скопировано' : 'Копировать'}
            </button>
            <button
              type="button"
              className="btn !text-[11px]"
              title="Распознать заново"
              onClick={() => void retryOcr(att.id)}
            >
              <RefreshCw size={12} /> Заново
            </button>
            <button
              type="button"
              className="btn !text-[11px]"
              title="Убрать распознанный текст"
              onClick={() => void forgetOcr(att.id)}
            >
              Забыть
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function DetailsPanel() {
  const detailsOpen = useUiStore((s) => s.detailsOpen);
  const setDetailsOpen = useUiStore((s) => s.setDetailsOpen);
  const isMobile = useUiStore((s) => s.isMobile);
  const openNote = useUiStore((s) => s.openNote);
  const selectedIds = useCanvasStore((s) => s.selectedIds);
  const card = useCanvasStore((s) => s.cards.find((c) => c.id === s.selectedIds[0]));
  const edges = useCanvasStore((s) => s.edges);
  const updateCard = useCanvasStore((s) => s.updateCard);
  const deleteCards = useCanvasStore((s) => s.deleteCards);
  const deleteEdge = useCanvasStore((s) => s.deleteEdge);
  const notes = useNotesStore();
  const tasks = useTasksStore();

  if (!detailsOpen || !card || selectedIds.length !== 1) return null;

  const note = card.noteId ? notes.notes[card.noteId] : undefined;
  const task = card.taskId ? tasks.tasks.find((t) => t.id === card.taskId) : undefined;
  const links = edges.filter((e) => e.source === card.id || e.target === card.id);

  return (
    <>
      {isMobile && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Закрыть свойства карточки"
          className="fixed inset-0 z-40 bg-black/40"
          onClick={() => setDetailsOpen(false)}
        />
      )}
      <aside
        aria-label="Свойства карточки"
        className={
          isMobile
            ? 'fixed inset-y-0 right-0 z-40 w-80 max-w-[90vw] border-l border-app bg-panel flex flex-col shadow-2xl'
            : 'w-72 shrink-0 border-l border-app bg-panel flex flex-col'
        }
      >
        <div className="flex items-center justify-between px-3 py-2.5 border-b border-app">
          <div className="text-sm font-semibold">Свойства карточки</div>
          <button
            type="button"
            className="btn"
            title="Скрыть панель"
            onClick={() => setDetailsOpen(false)}
          >
            <X size={15} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          {note && (
            <>
              <div>
                <div className="text-xs text-dim mb-1">Заголовок заметки</div>
                <input
                  className="input"
                  title="Заголовок заметки"
                  value={note.title}
                  onChange={(e) => void notes.update(note.id, { title: e.target.value })}
                />
              </div>
              <button
                type="button"
                className="btn-primary w-full"
                title="Открыть редактор заметки"
                onClick={() => openNote(note.id)}
              >
                Открыть редактор
              </button>
              <TagsEditor
                key={note.id}
                tags={note.tags}
                onChange={(tags) => void notes.update(note.id, { tags })}
              />
              <AttachmentsBlock parentId={note.id} parentType="note" />
            </>
          )}
          {task && (
            <>
              <div>
                <div className="text-xs text-dim mb-1">Название задачи</div>
                <input
                  className="input"
                  title="Название задачи"
                  value={task.title}
                  onChange={(e) => void tasks.update(task.id, { title: e.target.value })}
                />
              </div>
              <div>
                <div className="text-xs text-dim mb-1">Дедлайн</div>
                <input
                  type="datetime-local"
                  className="input"
                  title="Дедлайн"
                  value={task.deadline ? format(task.deadline, "yyyy-MM-dd'T'HH:mm") : ''}
                  onChange={(e) =>
                    void tasks.update(task.id, {
                      deadline: e.target.value ? new Date(e.target.value).getTime() : undefined,
                    })
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="text-xs text-dim mb-1">Приоритет</div>
                  <select
                    className="input"
                    title="Приоритет"
                    value={task.priority}
                    onChange={(e) =>
                      void tasks.update(task.id, { priority: e.target.value as Task['priority'] })
                    }
                  >
                    <option value="low">Низкий</option>
                    <option value="medium">Средний</option>
                    <option value="high">Высокий</option>
                  </select>
                </div>
                <div>
                  <div className="text-xs text-dim mb-1">Статус</div>
                  <select
                    className="input"
                    title="Статус"
                    value={task.status}
                    onChange={(e) =>
                      void tasks.setStatus(task.id, e.target.value as Task['status'])
                    }
                  >
                    <option value="todo">Сделать</option>
                    <option value="doing">В работе</option>
                    <option value="done">Готово</option>
                  </select>
                </div>
              </div>
              <div>
                <div className="text-xs text-dim mb-1">Повтор</div>
                <select
                  className="input"
                  title="Повтор задачи"
                  value={task.repeat ?? ''}
                  onChange={(e) =>
                    void tasks.update(task.id, {
                      repeat: (e.target.value || undefined) as Task['repeat'],
                    })
                  }
                >
                  <option value="">Не повторять</option>
                  <option value="daily">Каждый день</option>
                  <option value="weekly">Каждую неделю</option>
                  <option value="monthly">Каждый месяц</option>
                </select>
              </div>
              <TagsEditor
                key={task.id}
                tags={task.tags}
                onChange={(tags) => void tasks.update(task.id, { tags })}
              />
              <AttachmentsBlock parentId={task.id} parentType="task" />
            </>
          )}
          {card.type === 'note' && (
            <div>
              <div className="text-xs text-dim mb-1.5">Цвет стикера</div>
              <div className="flex gap-1.5 flex-wrap">
                {CARD_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    title={`Цвет ${c}`}
                    className="w-7 h-7 rounded-full border border-app"
                    style={{
                      background: c,
                      outline: card.color === c ? '2px solid var(--accent)' : 'none',
                    }}
                    onClick={() => void updateCard(card.id, { color: c })}
                  />
                ))}
              </div>
            </div>
          )}
          {(card.type === 'image' ||
            card.type === 'file' ||
            card.type === 'drawing' ||
            card.type === 'group') && (
            <>
              <div>
                <div className="text-xs text-dim mb-1">Подпись</div>
                <input
                  className="input"
                  title="Подпись карточки"
                  value={card.title ?? ''}
                  onChange={(e) => void updateCard(card.id, { title: e.target.value }, false)}
                />
              </div>
              {card.type !== 'group' && <AttachmentsBlock parentId={card.id} parentType="card" />}
              {card.type === 'image' && card.attachmentId && (
                <OcrBlock attachmentId={card.attachmentId} />
              )}
            </>
          )}
          <div>
            <div className="text-xs text-dim mb-1.5">Связи ({links.length})</div>
            <div className="space-y-1">
              {links.map((e) => {
                const otherId = e.source === card.id ? e.target : e.source;
                const other = useCanvasStore.getState().cards.find((c) => c.id === otherId);
                const otherTitle =
                  other?.title ??
                  (other?.noteId ? notes.notes[other.noteId]?.title : undefined) ??
                  (other?.taskId
                    ? tasks.tasks.find((t) => t.id === other.taskId)?.title
                    : undefined) ??
                  'карточка';
                return (
                  <div
                    key={e.id}
                    className="flex items-center gap-2 text-xs bg-panel-2 rounded-xl px-2 py-1.5 border border-app"
                  >
                    <span className="truncate flex-1" title={otherTitle}>
                      {e.source === card.id ? '→' : '←'} {otherTitle}
                      {e.label ? ` · «${e.label}»` : ''}
                    </span>
                    <button
                      type="button"
                      className="btn !p-1"
                      title="Удалить связь"
                      style={{ color: 'var(--danger)' }}
                      onClick={() => void deleteEdge(e.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                );
              })}
              {links.length === 0 && <div className="text-[11px] text-dim">Нет связей</div>}
            </div>
          </div>
          <button
            type="button"
            className="btn w-full justify-center"
            title="Удалить карточку с доски"
            style={{ color: 'var(--danger)' }}
            onClick={() => void deleteCards([card.id])}
          >
            <Trash2 size={14} /> Удалить карточку
          </button>
        </div>
      </aside>
    </>
  );
}
