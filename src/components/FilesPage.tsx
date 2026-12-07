// Все вложения одним списком.
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { ExternalLink, Paperclip, Plus, Trash2 } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { openAttachment, pickFiles } from '../services/files';
import { bytesToSize } from '../utils';
import { canvasApi } from '../canvasApi';
import { useBoardsStore } from '../stores/boardsStore';
import { useCanvasStore } from '../stores/canvasStore';
import { useUiStore } from '../stores/uiStore';

export function FilesPage() {
  const addFiles = async () => {
    const boardId = useBoardsStore.getState().currentBoardId;
    if (!boardId) return;
    const atts = await pickFiles('unlinked', 'card', false);
    if (atts.length === 0) return;
    const canvas = useCanvasStore.getState();
    if (canvas.boardId !== boardId) await canvas.loadBoard(boardId);
    for (const att of atts) {
      const position = canvasApi.center(useCanvasStore.getState().cards);
      const card = await useCanvasStore
        .getState()
        .addCard('file', position, { attachmentId: att.id, title: att.fileName });
      await db.attachments.update(att.id, { parentId: card.id });
    }
    useUiStore.getState().navigate('board');
  };
  const atts = useLiveQuery(
    async () => (await db.attachments.toArray()).sort((a, b) => b.createdAt - a.createdAt),
    [],
  );
  return (
    <div className="h-full flex flex-col">
      <div className="px-4 py-3 border-b border-app bg-panel">
        <div className="max-w-2xl mx-auto flex items-center gap-2">
          <h1 className="text-base font-semibold flex-1">Файлы и вложения</h1>
          <button
            type="button"
            className="btn-primary !py-1.5 !text-xs"
            title="Добавить файл на текущую доску"
            onClick={() => void addFiles()}
          >
            <Plus size={14} /> Добавить файл
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <div className="max-w-2xl mx-auto space-y-2">
          {(atts ?? []).map((a) => (
            <div key={a.id} className="card-panel p-3 flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl bg-accent-soft flex items-center justify-center shrink-0">
                <Paperclip size={15} className="text-accent" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium truncate" title={a.fileName}>
                  {a.fileName}
                </div>
                <div className="text-[11px] text-dim">
                  {bytesToSize(a.size)} · {format(a.createdAt, 'd MMM yyyy', { locale: ru })} ·{' '}
                  {a.parentType === 'note'
                    ? 'заметка'
                    : a.parentType === 'task'
                      ? 'задача'
                      : 'карточка'}
                </div>
              </div>
              <button
                type="button"
                className="btn"
                title="Открыть файл"
                onClick={() => void openAttachment(a)}
              >
                <ExternalLink size={14} />
                <span className="hidden sm:inline">Открыть</span>
              </button>
              <button
                type="button"
                className="btn"
                title="Удалить вложение"
                style={{ color: 'var(--danger)' }}
                onClick={() => {
                  if (window.confirm(`Удалить «${a.fileName}»?`)) void db.attachments.delete(a.id);
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          {(atts ?? []).length === 0 && (
            <div className="text-center text-dim text-sm py-16">
              Вложений пока нет. Нажмите «Добавить файл» — он появится на текущей доске, а заметки и
              задачи можно дополнять файлами из их редакторов.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
