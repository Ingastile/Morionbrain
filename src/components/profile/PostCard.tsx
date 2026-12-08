// Запись ленты: карточка во всю ширину стены, текст и картинки масштабируются
// под неё. Картинки открываются на весь экран, правка — на месте.
import { useState } from 'react';
import { Check, Pencil, Trash2, X } from 'lucide-react';
import { Avatar } from '../Avatar';
import { AutoTextarea } from './AutoTextarea';
import { AddImagesButton, ThumbStrip } from './ThumbStrip';
import { ImageViewer } from './ImageViewer';
import { galleryPlan } from './gallery';
import { usePostsStore } from '../../stores/postsStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { postClockLabel } from '../../utils';
import { highlightParts } from '../../services/snippet';
import type { Post } from '../../types';

/** Сетка картинок: одна — во всю ширину, остальные — по раскладке из galleryPlan. */
function MediaGrid({ images, onOpen }: { images: string[]; onOpen: (i: number) => void }) {
  const plan = galleryPlan(images.length);
  const shown = images.slice(0, plan.visible);
  const single = plan.columns === 1;
  const cols = plan.columns === 2 ? 'grid-cols-2' : 'grid-cols-3';

  return (
    <div className={single ? 'mt-2.5' : `mt-2.5 grid gap-1.5 ${cols}`}>
      {shown.map((src, i) => {
        const isLast = i === shown.length - 1;
        return (
          <button
            key={`${i}-${src.slice(-24)}`}
            type="button"
            title="Открыть картинку на весь экран"
            aria-label={`Открыть картинку ${i + 1}`}
            className="relative overflow-hidden rounded-xl bg-soft"
            onClick={() => onOpen(i)}
          >
            <img
              src={src}
              alt={`Картинка ${i + 1}`}
              loading="lazy"
              className={`w-full object-cover ${
                single
                  ? 'aspect-[4/3] max-h-[540px] sm:aspect-[16/10]'
                  : plan.columns === 2
                    ? 'aspect-[4/3]'
                    : 'aspect-square'
              }`}
            />
            {isLast && plan.hidden > 0 && (
              <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-sm font-semibold text-white">
                +{plan.hidden}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Длинные записи на стене сворачиваем: стена должна оставаться стеной, а не простынёй. */
const LONG_TEXT = 700;

export function PostCard({ post, highlight = '' }: { post: Post; highlight?: string }) {
  const userName = useSettingsStore((s) => s.userName);
  const userAvatar = useSettingsStore((s) => s.userAvatar);
  const update = usePostsStore((s) => s.update);
  const remove = usePostsStore((s) => s.remove);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(post.text);
  const [images, setImages] = useState<string[]>(post.images ?? []);
  const [viewer, setViewer] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  const long = post.text.length > LONG_TEXT;

  const save = () => {
    void update(post.id, draft, images);
    setEditing(false);
  };

  const cancel = () => {
    setDraft(post.text);
    setImages(post.images ?? []);
    setEditing(false);
  };

  return (
    <article className="card-panel group p-3.5 sm:p-4">
      <header className="flex items-center gap-2.5">
        <Avatar name={userName} avatar={userAvatar} size={34} />
        <div className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{userName}</span>
          <time
            className="block text-[11px] text-dim"
            dateTime={new Date(post.createdAt).toISOString()}
          >
            {postClockLabel(post.createdAt)}
          </time>
        </div>
        {!editing && (
          // На телефоне кнопки видны всегда, на десктопе — при наведении
          <div className="flex items-center gap-0.5 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
            <button
              type="button"
              title="Изменить запись"
              aria-label="Изменить запись"
              className="btn !p-2"
              onClick={() => {
                setDraft(post.text);
                setImages(post.images ?? []);
                setEditing(true);
              }}
            >
              <Pencil size={15} />
            </button>
            <button
              type="button"
              title="Удалить запись"
              aria-label="Удалить запись"
              className="btn !p-2"
              style={{ color: 'var(--danger)' }}
              onClick={() => {
                if (window.confirm('Удалить эту запись из ленты?')) void remove(post.id);
              }}
            >
              <Trash2 size={15} />
            </button>
          </div>
        )}
      </header>

      {editing ? (
        <div className="mt-2.5">
          <AutoTextarea
            value={draft}
            onChange={setDraft}
            autoFocus
            minHeight={72}
            placeholder="Текст записи"
            className="input text-sm leading-relaxed"
          />
          <ThumbStrip images={images} onChange={setImages} />
          <div className="mt-2 flex flex-wrap gap-1.5">
            <AddImagesButton images={images} onChange={setImages} />
            <button
              type="button"
              className="btn btn-active"
              title="Сохранить запись"
              onClick={save}
            >
              <Check size={16} /> Сохранить
            </button>
            <button type="button" className="btn" title="Отменить правку" onClick={cancel}>
              <X size={16} /> Отмена
            </button>
          </div>
        </div>
      ) : (
        <>
          {post.text && (
            <>
              <div
                className={`mt-2.5 whitespace-pre-wrap break-words text-sm leading-relaxed ${
                  long && !expanded ? 'line-clamp-6' : ''
                }`}
              >
                {highlight.trim()
                  ? highlightParts(post.text, highlight).map((part, i) =>
                      part.hit ? (
                        <mark key={i} className="rounded bg-accent-soft px-0.5 text-accent">
                          {part.text}
                        </mark>
                      ) : (
                        <span key={i}>{part.text}</span>
                      ),
                    )
                  : post.text}
              </div>
              {long && (
                <button
                  type="button"
                  className="btn mt-1 !px-0 text-accent"
                  title={expanded ? 'Свернуть запись' : 'Показать запись целиком'}
                  onClick={() => setExpanded((v) => !v)}
                >
                  {expanded ? 'Свернуть' : 'Показать полностью'}
                </button>
              )}
            </>
          )}
          {(post.images ?? []).length > 0 && (
            <MediaGrid images={post.images ?? []} onOpen={setViewer} />
          )}
        </>
      )}

      {viewer !== null && (post.images ?? []).length > 0 && (
        <ImageViewer
          images={post.images ?? []}
          index={viewer}
          onIndex={setViewer}
          onClose={() => setViewer(null)}
        />
      )}
    </article>
  );
}
