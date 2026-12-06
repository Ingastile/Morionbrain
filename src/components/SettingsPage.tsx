// Настройки: профиль, тема, неделя, напоминания, экспорт/импорт.
import { Bell, Download, Moon, Sun, MonitorSmartphone, Upload } from 'lucide-react';
import { useSettingsStore } from '../stores/settingsStore';
import { exportAll, importAll } from '../services/storage';
import { testNotification } from '../services/notifications';

export function SettingsPage() {
  const s = useSettingsStore();

  const themeBtn = (value: 'light' | 'dark' | 'system', label: string, Icon: typeof Sun) => (
    <button type="button" title={label}
      className={`btn !px-3 !py-2 ${s.theme === value ? 'btn-active' : ''}`}
      onClick={() => void s.update({ theme: value })}>
      <Icon size={15} /> {label}
    </button>
  );

  return (
    <div className="h-full flex flex-col">
      <div className="px-4 py-3 border-b border-app bg-panel">
        <h1 className="text-base font-semibold max-w-2xl mx-auto">Настройки</h1>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <div className="max-w-2xl mx-auto space-y-3">
          <div className="card-panel p-4 space-y-1.5">
            <div className="text-sm font-semibold">Профиль</div>
            <label className="block text-xs text-dim">Ваше имя
              <input className="input mt-1" title="Имя пользователя" value={s.userName}
                onChange={(e) => void s.update({ userName: e.target.value })} />
            </label>
          </div>

          <div className="card-panel p-4 space-y-2">
            <div className="text-sm font-semibold">Внешний вид</div>
            <div className="flex flex-wrap gap-1.5">
              {themeBtn('light', 'Светлая', Sun)}
              {themeBtn('dark', 'Тёмная', Moon)}
              {themeBtn('system', 'Как в системе', MonitorSmartphone)}
            </div>
            <label className="block text-xs text-dim pt-1">Первый день недели
              <select className="input mt-1" title="Первый день недели" value={s.weekStart}
                onChange={(e) => void s.update({ weekStart: Number(e.target.value) as 0 | 1 })}>
                <option value={1}>Понедельник</option>
                <option value={0}>Воскресенье</option>
              </select>
            </label>
          </div>

          <div className="card-panel p-4 space-y-2">
            <div className="text-sm font-semibold">Напоминания</div>
            <label className="block text-xs text-dim">Напоминать о дедлайне за (минут)
              <input type="number" min={1} max={1440} className="input mt-1" title="За сколько минут напоминать"
                value={s.remindMinutes}
                onChange={(e) => void s.update({ remindMinutes: Math.max(1, Number(e.target.value) || 15) })} />
            </label>
            <button type="button" className="btn btn-active" title="Отправить тестовое уведомление"
              onClick={() => void testNotification()}>
              <Bell size={14} /> Проверить уведомления
            </button>
            <div className="text-[11px] text-dim">
              На Linux уведомления приходят через системный notify-send, на Android — в шторку.
            </div>
          </div>

          <div className="card-panel p-4 space-y-2">
            <div className="text-sm font-semibold">Данные</div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-primary !py-1.5 !text-xs" title="Экспорт всей базы в JSON"
                onClick={() => void exportAll()}>
                <Download size={14} /> Экспорт базы (JSON)
              </button>
              <button type="button" className="btn btn-active !text-xs" title="Импорт базы из JSON"
                onClick={() => void importAll()}>
                <Upload size={14} /> Импорт базы (JSON)
              </button>
            </div>
            <div className="text-[11px] text-dim">
              Импорт полностью заменяет текущие данные содержимым файла.
            </div>
          </div>

          <div className="card-panel p-4">
            <div className="text-sm font-semibold">Язык</div>
            <div className="text-xs text-dim mt-1">Русский (единственный язык в MVP).</div>
          </div>
        </div>
      </div>
    </div>
  );
}
