// «Настройки приложения» — только про само приложение.
// Всё личное (имя, аватарка, лента, резервные копии) живёт в профиле.
import { useState } from 'react';
import {
  Bell,
  Download,
  FileCode2,
  Info,
  LayoutGrid,
  Palette,
  ScanText,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { pumpOcr, queueAllImages } from '../services/ocrQueue';
import { isOcrCandidate } from '../services/ocrText';
import { useSettingsStore } from '../stores/settingsStore';
import { useBoardsStore } from '../stores/boardsStore';
import { exportAll, exportBoard, exportBoardHtml, importAll } from '../services/storage';
import { testNotification } from '../services/notifications';
import { APP_LICENSE, APP_NAME, APP_REPO, APP_VERSION } from '../appInfo';

type Tab = 'look' | 'board' | 'notify' | 'search' | 'data' | 'about' | 'soon';

const TABS: { id: Tab; label: string; icon: typeof Palette }[] = [
  { id: 'look', label: 'Внешний вид', icon: Palette },
  { id: 'board', label: 'Доска', icon: LayoutGrid },
  { id: 'notify', label: 'Уведомления', icon: Bell },
  { id: 'search', label: 'Поиск', icon: Search },
  { id: 'data', label: 'Экспорт и импорт', icon: Download },
  { id: 'about', label: 'О приложении', icon: Info },
  { id: 'soon', label: 'В разработке', icon: Sparkles },
];

function Row({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="py-3 border-b border-app last:border-b-0">
      <div className="text-sm">{title}</div>
      {hint && <div className="text-[11px] text-dim mt-0.5">{hint}</div>}
      {children && <div className="mt-2">{children}</div>}
    </div>
  );
}

function Choice<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          title={o.label}
          className={`btn !px-3 !py-1.5 ${value === o.value ? 'btn-active' : ''}`}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="w-11 h-6 rounded-full relative transition-colors disabled:opacity-40"
      style={{ background: checked ? 'var(--accent)' : 'var(--border)' }}
    >
      <span
        className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all"
        style={{ left: checked ? 22 : 2 }}
      />
    </button>
  );
}

export function SettingsPage() {
  const s = useSettingsStore();
  const boards = useBoardsStore((st) => st.boards);
  const [tab, setTab] = useState<Tab>('look');
  const [boardId, setBoardId] = useState<string>(boards[0]?.id ?? '');
  // Сколько картинок ждёт распознавания — обновляется само
  const ocrQueue = useLiveQuery(
    () => db.attachments.where('ocrStatus').anyOf('pending', 'running').count(),
    [],
    0,
  );
  // Сколько картинок ещё ни разу не распознавали
  const ocrUnprocessed = useLiveQuery(
    async () => {
      const all = await db.attachments.toArray();
      return all.filter((a) => isOcrCandidate(a) && !a.ocrStatus).length;
    },
    [],
    0,
  );
  const [ocrQueued, setOcrQueued] = useState<number | null>(null);

  return (
    <div className="h-full flex flex-col">
      <div className="px-3 py-2 border-b border-app bg-panel">
        <h1 className="text-sm font-semibold mb-2">Настройки приложения</h1>
        <div className="flex flex-wrap gap-1 pb-0.5">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              title={t.label}
              className={`btn whitespace-nowrap !px-2.5 !py-1.5 ${tab === t.id ? 'btn-active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              <t.icon size={15} /> {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        <div className="max-w-2xl mx-auto card-panel px-4 py-1">
          {tab === 'look' && (
            <>
              <Row title="Тема">
                <Choice
                  value={s.theme}
                  options={[
                    { value: 'light', label: 'Светлая' },
                    { value: 'dark', label: 'Тёмная' },
                    { value: 'system', label: 'Как в системе' },
                  ]}
                  onChange={(v) => void s.update({ theme: v })}
                />
              </Row>
              <Row title="Размер шрифта" hint="Масштаб всего интерфейса">
                <Choice
                  value={s.fontScale}
                  options={[
                    { value: 0.9, label: 'Мелкий' },
                    { value: 1, label: 'Обычный' },
                    { value: 1.1, label: 'Крупный' },
                    { value: 1.2, label: 'Очень крупный' },
                  ]}
                  onChange={(v) => void s.update({ fontScale: v })}
                />
              </Row>
              <Row title="Фон доски">
                <Choice
                  value={s.boardBackground}
                  options={[
                    { value: 'dots', label: 'Точки' },
                    { value: 'lines', label: 'Клетка' },
                    { value: 'none', label: 'Без фона' },
                  ]}
                  onChange={(v) => void s.update({ boardBackground: v })}
                />
              </Row>
              <Row title="Первый день недели">
                <Choice
                  value={s.weekStart}
                  options={[
                    { value: 1 as const, label: 'Понедельник' },
                    { value: 0 as const, label: 'Воскресенье' },
                  ]}
                  onChange={(v) => void s.update({ weekStart: v })}
                />
              </Row>
            </>
          )}

          {tab === 'board' && (
            <>
              <Row title="Шаг сетки" hint="К чему прилипают карточки">
                <Choice
                  value={s.gridSize}
                  options={[
                    { value: 8, label: '8' },
                    { value: 16, label: '16' },
                    { value: 24, label: '24' },
                    { value: 32, label: '32' },
                  ]}
                  onChange={(v) => void s.update({ gridSize: v })}
                />
              </Row>
              <Row title="Привязка к сетке">
                <Switch
                  checked={s.snapToGrid}
                  onChange={(v) => void s.update({ snapToGrid: v })}
                  label="Привязка к сетке"
                />
              </Row>
              <Row title="Связи по умолчанию">
                <Choice
                  value={s.defaultEdgeStyle}
                  options={[
                    { value: 'solid', label: 'Сплошные' },
                    { value: 'dashed', label: 'Пунктирные' },
                  ]}
                  onChange={(v) => void s.update({ defaultEdgeStyle: v })}
                />
              </Row>
            </>
          )}

          {tab === 'search' && (
            <>
              <Row
                title="Читать текст с картинок"
                hint="Распознавание идёт на устройстве: движок и языковые модели (русская и английская) уже внутри приложения, интернет не нужен. Найденный текст попадает в глобальный поиск."
              >
                <Switch
                  checked={s.ocrEnabled}
                  onChange={(v) => {
                    void s.update({ ocrEnabled: v });
                    if (v) void pumpOcr();
                  }}
                  label="Читать текст с картинок"
                />
              </Row>
              <Row
                title="Картинки, добавленные раньше"
                hint="Сами в очередь не попадают — иначе при первом запуске приложение надолго задумалось бы. Запустить можно здесь."
              >
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="btn btn-active"
                    title="Поставить в очередь все ещё не распознанные картинки"
                    onClick={() => {
                      void queueAllImages().then((n) => setOcrQueued(n));
                    }}
                  >
                    <ScanText size={14} /> Распознать все картинки
                  </button>
                  <span className="text-[11px] text-dim">
                    {ocrQueue > 0 ? `В очереди: ${ocrQueue}` : 'Очередь пуста'}
                    {ocrUnprocessed > 0 && ` · не распознано: ${ocrUnprocessed}`}
                    {ocrQueued !== null && ocrQueued > 0 && ` · добавлено: ${ocrQueued}`}
                  </span>
                </div>
              </Row>
            </>
          )}

          {tab === 'notify' && (
            <>
              <Row title="Тип уведомлений">
                <Choice
                  value={s.notifyType}
                  options={[
                    { value: 'system', label: 'Системные' },
                    { value: 'off', label: 'Выключены' },
                  ]}
                  onChange={(v) => void s.update({ notifyType: v })}
                />
              </Row>
              <Row title="Напоминать о дедлайне за" hint="В минутах">
                <input
                  type="number"
                  min={1}
                  max={1440}
                  className="input w-28"
                  title="За сколько минут напоминать"
                  value={s.remindMinutes}
                  onChange={(e) =>
                    void s.update({ remindMinutes: Math.max(1, Number(e.target.value) || 15) })
                  }
                />
              </Row>
              <div className="py-3">
                <button
                  type="button"
                  className="btn btn-active"
                  title="Проверить уведомления"
                  onClick={() => void testNotification()}
                >
                  <Bell size={15} /> Проверить уведомление
                </button>
              </div>
            </>
          )}

          {tab === 'soon' && (
            <>
              <Row title="Кисти и перо" hint="Нажим, сглаживание, наборы кистей">
                <div className="text-[11px] text-dim">
                  Рисование пока работает базовыми инструментами. Настройки пера и кистей появятся
                  вместе с новым холстом.
                </div>
              </Row>
              <Row title="Иконки карточек" hint="Свой набор иконок на карточках">
                <div className="text-[11px] text-dim">
                  Сейчас на карточках встроенные иконки по типу: заметка, задача, файл, рисунок.
                </div>
              </Row>
              <Row title="Плагины" hint="Telegram и другие каналы">
                <div className="text-[11px] text-dim">
                  Подключений пока нет: приложение ничего не отправляет наружу.
                </div>
              </Row>
              <Row title="Синхронизация" hint="Одни доски на телефоне и компьютере">
                <div className="text-[11px] text-dim">
                  Сейчас данные живут на каждом устройстве отдельно, переносятся копией базы.
                </div>
              </Row>
            </>
          )}

          {tab === 'data' && (
            <>
              <Row
                title="Вся база целиком"
                hint="Один JSON: доски, заметки, задачи, профиль, лента"
              >
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    className="btn btn-active"
                    title="Экспорт всей базы"
                    onClick={() => void exportAll()}
                  >
                    <Download size={15} /> Сохранить в файл
                  </button>
                  <button
                    type="button"
                    className="btn"
                    title="Импорт базы из файла"
                    onClick={() => void importAll()}
                  >
                    <Upload size={15} /> Загрузить из файла
                  </button>
                </div>
              </Row>
              <Row title="Одна доска" hint="Только выбранная карта, без профиля и ленты">
                <div className="flex flex-wrap gap-1.5">
                  <select
                    className="input"
                    title="Какую доску экспортировать"
                    value={boardId || boards[0]?.id || ''}
                    onChange={(e) => setBoardId(e.target.value)}
                  >
                    {boards.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn"
                    title="Сохранить выбранную доску"
                    onClick={() => {
                      const id = boardId || boards[0]?.id;
                      if (id) void exportBoard(id);
                    }}
                  >
                    <Download size={15} /> Сохранить доску
                  </button>
                  <button
                    type="button"
                    className="btn"
                    title="Один файл, который откроется в любом браузере без приложения"
                    onClick={() => {
                      const id = boardId || boards[0]?.id;
                      if (id) void exportBoardHtml(id);
                    }}
                  >
                    <FileCode2 size={15} /> Снимок в HTML
                  </button>
                </div>
              </Row>
              <div className="py-3 text-[11px] text-dim">
                Импорт всей базы заменяет текущие данные содержимым файла.
              </div>
            </>
          )}

          {tab === 'about' && (
            <>
              <Row title={APP_NAME}>
                <div className="text-sm text-dim">Версия {APP_VERSION}</div>
              </Row>
              <Row title="Что это">
                <div className="text-sm text-dim leading-relaxed">
                  Личный второй мозг: бесконечная карта с карточками, заметки, задачи, календарь,
                  рисование и лента профиля. Всё хранится на устройстве и работает офлайн.
                </div>
              </Row>
              <Row title="Лицензия">
                <div className="text-sm text-dim">{APP_LICENSE}</div>
              </Row>
              <Row title="Репозиторий">
                <a
                  className="text-sm text-accent break-all"
                  href={APP_REPO}
                  target="_blank"
                  rel="noreferrer"
                  title="Открыть репозиторий"
                >
                  {APP_REPO}
                </a>
              </Row>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
