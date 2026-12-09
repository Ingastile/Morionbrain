// Панель масштаба доски: проценты, шаг вверх-вниз, быстрые пресеты и «Уместить».
// Как в графическом редакторе: состояние масштаба видно всегда, а не угадывается.
import { useState } from 'react';
import { Check, Focus, Maximize, Minus, Plus } from 'lucide-react';
import { canvasApi } from '../canvasApi';
import { useCanvasStore } from '../stores/canvasStore';

/** Пресеты масштаба. 100 % — привычный размер карточек. */
const PRESETS = [0.5, 1, 1.5, 2];

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 2.5;
const EPS = 0.001;

/**
 * `percent` приходит из канваса: он знает фактический масштаб и обновляет
 * только целые проценты, чтобы не перерисовываться на каждый кадр панорамы.
 */
export function ZoomPanel({ percent }: { percent: number }) {
  const [open, setOpen] = useState(false);
  // Сколько карточек выделено: «вписать выделенное» без выделения бессмысленно
  const selectedCount = useCanvasStore((s) => s.selectedIds.length);

  const canZoomIn = percent < MAX_ZOOM * 100 - EPS * 100;
  const canZoomOut = percent > MIN_ZOOM * 100 + EPS * 100;
  // На краях диапазона цифра приглушается: видно, что дальше некуда
  const atLimit = !canZoomIn || !canZoomOut;

  const pick = (value: number) => {
    canvasApi.zoomTo(value);
    setOpen(false);
  };

  return (
    <div className="relative">
      {open && (
        <>
          {/* Подложка, чтобы список закрывался кликом мимо — без горячих клавиш */}
          <button
            type="button"
            tabIndex={-1}
            aria-label="Закрыть список масштабов"
            className="fixed inset-0 z-10 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="card-panel absolute bottom-full left-0 z-20 mb-1 w-36 p-1">
            {PRESETS.map((value) => (
              <button
                key={value}
                type="button"
                title={`Масштаб ${value * 100} %`}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs hover:bg-soft"
                onClick={() => pick(value)}
              >
                <span>{value * 100} %</span>
                {percent === Math.round(value * 100) && <Check size={13} className="text-accent" />}
              </button>
            ))}
            <div className="my-1 h-px" style={{ background: 'var(--border)' }} />
            <button
              type="button"
              title="Уместить всю доску на экране"
              className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs hover:bg-soft"
              onClick={() => {
                canvasApi.fit();
                setOpen(false);
              }}
            >
              <Maximize size={13} /> Уместить
            </button>
            <button
              type="button"
              title="Приблизить только выделенные карточки"
              disabled={selectedCount === 0}
              className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs hover:bg-soft disabled:opacity-40"
              onClick={() => {
                canvasApi.fitSelection(useCanvasStore.getState().selectedIds);
                setOpen(false);
              }}
            >
              <Focus size={13} /> Выделенное
            </button>
          </div>
        </>
      )}

      <div className="card-panel flex flex-col items-center gap-0.5 p-1">
        <button
          type="button"
          className="btn !p-2 justify-center"
          title="Приблизить"
          aria-label="Приблизить"
          disabled={!canZoomIn}
          onClick={() => canvasApi.zoomIn()}
        >
          <Plus size={15} />
        </button>
        <button
          type="button"
          title="Масштаб доски — открыть список"
          aria-label={`Масштаб ${percent} процентов, открыть список`}
          aria-expanded={open}
          className={`btn justify-center whitespace-nowrap !px-1 !py-1.5 text-[11px] tabular-nums w-12 ${
            atLimit ? 'text-dim' : ''
          }`}
          onClick={() => setOpen((v) => !v)}
        >
          {percent} %
        </button>
        <button
          type="button"
          className="btn !p-2 justify-center"
          title="Отдалить"
          aria-label="Отдалить"
          disabled={!canZoomOut}
          onClick={() => canvasApi.zoomOut()}
        >
          <Minus size={15} />
        </button>
        <div className="my-0.5 h-px w-6" style={{ background: 'var(--border)' }} />
        <button
          type="button"
          className="btn !p-2 justify-center"
          title="Уместить на экране"
          aria-label="Уместить на экране"
          onClick={() => canvasApi.fit()}
        >
          <Maximize size={15} />
        </button>
      </div>
    </div>
  );
}
