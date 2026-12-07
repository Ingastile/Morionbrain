// Резервные копии в профиле: автоматические копии приложения, ручное сохранение
// в файл и восстановление. Всё, что касается данных пользователя, живёт здесь,
// а не в «Настройках приложения».
import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { History, Loader2, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import { useSettingsStore } from '../stores/settingsStore';
import { exportAll, importAll, restoreFromDumpText } from '../services/storage';
import {
  backupsSize,
  deleteBackup,
  listBackups,
  makeBackup,
  readBackup,
  type BackupEntry,
} from '../services/autobackup';
import { bytesToSize, isTauri } from '../utils';

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={label}
      onClick={() => onChange(!checked)}
      className="shrink-0 w-11 h-6 rounded-full relative transition-colors"
      style={{ background: checked ? 'var(--accent)' : 'var(--border)' }}
    >
      <span
        className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all"
        style={{ left: checked ? 22 : 2 }}
      />
    </button>
  );
}

export function BackupsSection() {
  const settings = useSettingsStore();
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [busy, setBusy] = useState<'save' | 'restore' | null>(null);
  const tauri = isTauri();

  const refresh = async () => {
    try {
      setBackups(await listBackups());
    } catch (error) {
      console.error('Не удалось прочитать список копий', error);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const saveNow = async () => {
    setBusy('save');
    try {
      await makeBackup();
      await refresh();
    } catch (error) {
      console.error('Не удалось сделать копию', error);
      window.alert(
        `Копию сделать не удалось: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      setBusy(null);
    }
  };

  const restore = async (entry: BackupEntry) => {
    setBusy('restore');
    try {
      const text = await readBackup(entry);
      await restoreFromDumpText(text, format(entry.createdAt, 'd MMMM, HH:mm', { locale: ru }));
    } catch (error) {
      console.error('Не удалось прочитать копию', error);
      window.alert('Копия не читается — возможно, файл повреждён.');
    } finally {
      setBusy(null);
    }
  };

  const remove = async (entry: BackupEntry) => {
    if (!window.confirm(`Удалить копию за ${format(entry.createdAt, 'dd.MM.yyyy HH:mm')}?`)) return;
    try {
      await deleteBackup(entry);
      await refresh();
    } catch (error) {
      console.error('Не удалось удалить копию', error);
    }
  };

  const visible = backups.slice(0, 6);

  return (
    <div className="px-4 py-3.5 border-t border-app">
      <div className="flex items-start gap-3">
        <span className="flex-1">
          <span className="block text-sm">Резервные копии</span>
          <span className="block text-[11px] text-dim mt-0.5">
            {tauri
              ? 'Копии делаются сами и лежат в данных приложения — их можно восстановить в один клик.'
              : 'Автоматические копии работают в приложении. Здесь доступны копии в файл.'}
          </span>
        </span>
        {tauri && (
          <Toggle
            checked={settings.autoBackup}
            label="Делать резервные копии автоматически"
            onChange={(v) => void settings.update({ autoBackup: v })}
          />
        )}
      </div>

      {tauri && settings.autoBackup && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-dim">
          <label className="flex items-center gap-1.5">
            Каждые
            <select
              className="input !py-1 !px-2 text-[11px]"
              title="Как часто делать копию"
              value={settings.backupEveryHours}
              onChange={(e) => void settings.update({ backupEveryHours: Number(e.target.value) })}
            >
              <option value={6}>6 часов</option>
              <option value={12}>12 часов</option>
              <option value={24}>24 часа</option>
              <option value={48}>2 дня</option>
            </select>
          </label>
          <label className="flex items-center gap-1.5">
            хранить
            <select
              className="input !py-1 !px-2 text-[11px]"
              title="Сколько последних копий хранить"
              value={settings.backupKeep}
              onChange={(e) => void settings.update({ backupKeep: Number(e.target.value) })}
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
            </select>
          </label>
          <button
            type="button"
            className="btn !px-2.5 !py-1 text-[11px]"
            title="Сделать копию прямо сейчас"
            disabled={busy !== null}
            onClick={() => void saveNow()}
          >
            {busy === 'save' ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            Сделать сейчас
          </button>
        </div>
      )}

      {tauri && (
        <div className="mt-2.5">
          {backups.length === 0 ? (
            <div className="text-[11px] text-dim flex items-center gap-1.5">
              <History size={12} />
              {settings.autoBackup
                ? 'Копий пока нет — сделаем при следующем запуске.'
                : 'Копий пока нет.'}
            </div>
          ) : (
            <>
              <div className="text-[11px] text-dim mb-1 flex items-center gap-1.5">
                <History size={12} />
                {backups.length} шт., всего {bytesToSize(backupsSize(backups))}
                {settings.lastBackupAt > 0 && (
                  <span className="truncate">
                    · последняя {format(settings.lastBackupAt, 'dd.MM, HH:mm')}
                  </span>
                )}
              </div>
              <div className="space-y-1">
                {visible.map((entry) => (
                  <div
                    key={entry.name}
                    className="flex items-center gap-2 text-[11px] rounded-lg px-2 py-1 bg-soft"
                  >
                    <span className="flex-1 truncate">
                      {format(entry.createdAt, 'd MMM, HH:mm', { locale: ru })}
                      <span className="text-dim"> · {bytesToSize(entry.size)}</span>
                    </span>
                    <button
                      type="button"
                      className="btn !p-1"
                      title="Восстановить из этой копии"
                      disabled={busy !== null}
                      onClick={() => void restore(entry)}
                    >
                      {busy === 'restore' ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <RotateCcw size={12} />
                      )}
                    </button>
                    <button
                      type="button"
                      className="btn !p-1"
                      title="Удалить эту копию"
                      onClick={() => void remove(entry)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
                {backups.length > visible.length && (
                  <div className="text-[10px] text-dim pl-2">
                    и ещё {backups.length - visible.length} старых
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <button
          type="button"
          className="btn"
          title="Сохранить копию в выбранный файл"
          onClick={() => void exportAll()}
        >
          <Save size={13} /> Сохранить в файл
        </button>
        <button
          type="button"
          className="btn"
          title="Восстановить данные из файла"
          onClick={() => void importAll()}
        >
          <Upload size={13} /> Восстановить из файла
        </button>
      </div>
    </div>
  );
}
