// Миниатюры картинок, которые ещё не опубликованы: добавление и удаление.
import { ImagePlus, X } from 'lucide-react';
import { pickImagesAsDataUrls } from '../../services/images';

/** Ряд миниатюр с кнопкой «Убрать» (для composer-а и режима правки). */
export function ThumbStrip({
  images,
  onChange,
  size = 96,
}: {
  images: string[];
  onChange: (next: string[]) => void;
  size?: number;
}) {
  if (images.length === 0) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {images.map((src, i) => (
        <div key={`${i}-${src.slice(-24)}`} className="relative">
          <img
            src={src}
            alt={`Картинка ${i + 1}`}
            className="rounded-xl object-cover"
            style={{ width: size, height: size }}
          />
          <button
            type="button"
            title="Убрать картинку"
            aria-label="Убрать картинку"
            className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center"
            onClick={() => onChange(images.filter((_, k) => k !== i))}
          >
            <X size={12} />
          </button>
        </div>
      ))}
    </div>
  );
}

/** Кнопка «Картинки»: добавляет выбранные файлы к списку. */
export function AddImagesButton({
  images,
  onChange,
  label = 'Картинки',
}: {
  images: string[];
  onChange: (next: string[]) => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      className="btn"
      title="Добавить картинки"
      onClick={async () => {
        const added = await pickImagesAsDataUrls();
        if (added.length) onChange([...images, ...added]);
      }}
    >
      <ImagePlus size={16} /> {label}
    </button>
  );
}
