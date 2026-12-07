// Аватарка пользователя: своя картинка, пресет или логотип приложения по умолчанию.
import { useEffect, useState } from 'react';
import { Map } from 'lucide-react';
import { pickImagesAsDataUrls } from '../services/images';

export const AVATAR_PRESETS: { from: string; to: string }[] = [
  { from: '#6366f1', to: '#8b5cf6' },
  { from: '#0ea5e9', to: '#22d3ee' },
  { from: '#10b981', to: '#84cc16' },
  { from: '#f59e0b', to: '#ef4444' },
  { from: '#ec4899', to: '#8b5cf6' },
  { from: '#334155', to: '#0f172a' },
];

function escapeXml(s: string): string {
  return s.replace(
    /[<>&"']/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c] ?? c,
  );
}

/** Пресет-аватарка: градиент с первой буквой имени. */
export function presetAvatarUrl(letter: string, from: string, to: string): string {
  const ch = escapeXml((letter || '·').slice(0, 1).toUpperCase());
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/>` +
    `</linearGradient></defs>` +
    `<rect width="256" height="256" fill="url(#g)"/>` +
    `<text x="128" y="128" font-family="Inter, Arial, sans-serif" font-size="118" font-weight="600" ` +
    `fill="#ffffff" text-anchor="middle" dominant-baseline="central">${ch}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function Avatar({
  name,
  avatar,
  size = 44,
  className = '',
}: {
  name: string;
  avatar: string;
  size?: number;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [avatar]);

  if (avatar && !broken) {
    return (
      <img
        src={avatar}
        alt={`Аватарка ${name}`}
        onError={() => setBroken(true)}
        className={`rounded-full object-cover shrink-0 ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  // По умолчанию — логотип приложения
  return (
    <div
      className={`rounded-full shrink-0 flex items-center justify-center text-white bg-accent ${className}`}
      style={{ width: size, height: size }}
      aria-label="Логотип приложения"
      title="Логотип приложения"
    >
      <Map size={Math.round(size * 0.46)} />
    </div>
  );
}

/** Кнопки выбора аватарки: файл, камера, пресеты. */
export function AvatarPicker({
  name,
  current,
  onPick,
}: {
  name: string;
  current: string;
  onPick: (dataUrl: string) => void;
}) {
  const letter = name.trim().slice(0, 1) || '·';

  const load = async (capture: boolean) => {
    const [url] = await pickImagesAsDataUrls(256, false, capture);
    if (url) onPick(url);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          className="btn"
          title="Загрузить картинку из файла"
          onClick={() => void load(false)}
        >
          Из файла
        </button>
        <button
          type="button"
          className="btn"
          title="Снять на камеру"
          onClick={() => void load(true)}
        >
          С камеры
        </button>
        {current && (
          <button
            type="button"
            className="btn"
            title="Вернуть логотип приложения"
            onClick={() => onPick('')}
          >
            Логотип
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {AVATAR_PRESETS.map((p) => {
          const url = presetAvatarUrl(letter, p.from, p.to);
          return (
            <button
              key={p.from}
              type="button"
              title="Пресет аватарки"
              className="rounded-full p-0.5"
              style={{
                border: current === url ? '2px solid var(--accent)' : '2px solid transparent',
              }}
              onClick={() => onPick(url)}
            >
              <img
                src={url}
                alt="Пресет"
                className="rounded-full"
                style={{ width: 34, height: 34 }}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
