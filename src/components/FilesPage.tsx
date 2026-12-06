// Все вложения одним списком.
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { ExternalLink, Paperclip, Trash2 } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { openAttachment } from '../services/files';
import { bytesToSize } from '../utils';

export function FilesPage() {
  const atts = useLiveQuery(
    async () => (await db.attachments.toArray()).sort((a, b) => b.createdAt - a.createdAt),
    [],
  );
  return (
    <div className="h-full flex flex-col">
      <div className="px-4 py-3 border-b border-app bg-panel">
        <h1 className="text-base font-semibold max-w-2xl mx-auto">Файлы и вложения</h1>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <div className="max-w-2xl mx-auto space-y-2">
          {(atts ?? []).map((a) => (
            <div key={a.id} className="card-panel p-3 flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl bg-accent-soft flex items-center justify-center shrink-0">
                <Paperclip size={15} className="text-accent" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium truncate" title={a.fileName}>{a.fileName}</div>
                <div className="text-[11px] text-dim">
                  {bytesToSize(a.size)} · {format(a.createdAt, 'd MMM yyyy', { locale: ru })} ·{' '}
                  {a.parentType === 'note' ? 'заметка' : a.parentType === 'task' ? 'задача' : 'карточка'}
                </div>
              </div>
              <button type="button" className="btn" title="Открыть файл" onClick={() => void openAttachment(a)}>
                <ExternalLink size={14} /><span className="hidden sm:inline">Открыть</span>
              </button>
              <button type="button" className="btn" title="Удалить вложение" style={{ color: 'var(--danger)' }}
                onClick={() => { if (window.confirm(`Удалить «${a.fileName}»?`)) void db.attachments.delete(a.id); }}>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          {(atts ?? []).length === 0 && (
            <div className="text-center text-dim text-sm py-16">
              Вложений пока нет. Добавляйте файлы к заметкам, задачам и карточкам кнопкой «Файл».
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
