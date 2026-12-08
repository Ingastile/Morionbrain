// Полноэкранный просмотр картинок записи: тёмный фон, картинка по центру,
// стрелки только кнопками (горячих клавиш в приложении нет).
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export function ImageViewer({
  images,
  index,
  onIndex,
  onClose,
}: {
  images: string[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  if (images.length === 0) return null;
  const current = Math.min(Math.max(index, 0), images.length - 1);
  const many = images.length > 1;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col"
      style={{ background: 'rgba(0,0,0,0.93)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Просмотр картинок"
      onClick={onClose}
    >
      <div className="flex items-center gap-2 px-3 py-2 text-white/90">
        <span className="text-xs tabular-nums">
          {current + 1} / {images.length}
        </span>
        <div className="flex-1" />
        <button
          type="button"
          title="Закрыть просмотр"
          aria-label="Закрыть просмотр"
          className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 min-h-0 flex items-center justify-center gap-2 px-2 pb-3">
        {many && (
          <button
            type="button"
            title="Предыдущая картинка"
            aria-label="Предыдущая картинка"
            disabled={current === 0}
            className="shrink-0 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-25 flex items-center justify-center text-white"
            onClick={(e) => {
              e.stopPropagation();
              onIndex(current - 1);
            }}
          >
            <ChevronLeft size={22} />
          </button>
        )}
        <img
          src={images[current]}
          alt={`Картинка ${current + 1} из ${images.length}`}
          className="min-h-0 max-h-full max-w-full object-contain rounded-xl"
          onClick={(e) => e.stopPropagation()}
        />
        {many && (
          <button
            type="button"
            title="Следующая картинка"
            aria-label="Следующая картинка"
            disabled={current === images.length - 1}
            className="shrink-0 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-25 flex items-center justify-center text-white"
            onClick={(e) => {
              e.stopPropagation();
              onIndex(current + 1);
            }}
          >
            <ChevronRight size={22} />
          </button>
        )}
      </div>

      {many && (
        <div className="flex gap-1.5 justify-center px-3 pb-4 overflow-x-auto">
          {images.map((src, i) => (
            <button
              key={`${i}-${src.slice(-24)}`}
              type="button"
              title={`Картинка ${i + 1}`}
              aria-label={`Картинка ${i + 1}`}
              className={`shrink-0 w-12 h-12 rounded-lg overflow-hidden border-2 ${
                i === current ? 'border-white' : 'border-transparent opacity-60'
              }`}
              onClick={(e) => {
                e.stopPropagation();
                onIndex(i);
              }}
            >
              <img src={src} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
