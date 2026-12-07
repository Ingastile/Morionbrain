// Профиль пользователя: имя, статус и био (без ограничения длины) + личная лента.
// Всё локально: ничего никуда не отправляется.
import { useEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { Check, Pencil, Send, Trash2, X } from 'lucide-react';
import { useSettingsStore } from '../stores/settingsStore';
import { usePostsStore } from '../stores/postsStore';
import { useUiStore } from '../stores/uiStore';
import type { Post } from '../types';

/** Текстовое поле, которое растёт под текст — без внутреннего скролла и без лимита символов. */
function AutoTextarea({
  value,
  onChange,
  placeholder,
  className = '',
  minHeight = 44,
  autoFocus,
  onBlur,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  minHeight?: number;
  autoFocus?: boolean;
  onBlur?: () => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, minHeight)}px`;
  }, [value, minHeight]);

  return (
    <textarea
      ref={ref}
      value={value}
      placeholder={placeholder}
      autoFocus={autoFocus}
      onBlur={onBlur}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full resize-none bg-transparent outline-none ${className}`}
      style={{ minHeight }}
    />
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  if (parts.length === 0) return '·';
  return parts.map((p) => p[0]?.toUpperCase() ?? '').join('');
}

function PostItem({ post }: { post: Post }) {
  const update = usePostsStore((s) => s.update);
  const remove = usePostsStore((s) => s.remove);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(post.text);

  const save = () => {
    void update(post.id, draft);
    setEditing(false);
  };

  return (
    <article className="px-4 py-3.5 border-b border-app last:border-b-0">
      <div className="flex items-center gap-2 mb-1.5">
        <div className="text-[11px] text-dim">
          {format(new Date(post.createdAt), 'd MMM yyyy, HH:mm', { locale: ru })}
        </div>
        <div className="flex-1" />
        {!editing && (
          <>
            <button
              type="button"
              title="Изменить запись"
              aria-label="Изменить запись"
              className="btn !p-2"
              onClick={() => {
                setDraft(post.text);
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
                if (window.confirm('Удалить запись из ленты?')) void remove(post.id);
              }}
            >
              <Trash2 size={15} />
            </button>
          </>
        )}
      </div>

      {editing ? (
        <div>
          <AutoTextarea
            value={draft}
            onChange={setDraft}
            autoFocus
            minHeight={60}
            className="text-sm leading-relaxed rounded-xl px-2 py-1.5"
          />
          <div className="flex gap-1.5 mt-1.5">
            <button type="button" className="btn btn-active" title="Сохранить" onClick={save}>
              <Check size={16} /> Сохранить
            </button>
            <button type="button" className="btn" title="Отмена" onClick={() => setEditing(false)}>
              <X size={16} /> Отмена
            </button>
          </div>
        </div>
      ) : (
        <div className="text-sm leading-relaxed whitespace-pre-wrap break-words">{post.text}</div>
      )}
    </article>
  );
}

export function ProfilePage() {
  const settings = useSettingsStore();
  const posts = usePostsStore((s) => s.posts);
  const loadPosts = usePostsStore((s) => s.load);
  const addPost = usePostsStore((s) => s.add);
  const isMobile = useUiStore((s) => s.isMobile);

  const [name, setName] = useState(settings.userName);
  const [status, setStatus] = useState(settings.userStatus);
  const [bio, setBio] = useState(settings.userBio);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  // Подхватить изменения, если профиль правили в другом месте
  useEffect(() => {
    setName(settings.userName);
    setStatus(settings.userStatus);
    setBio(settings.userBio);
  }, [settings.userName, settings.userStatus, settings.userBio]);

  const saveProfile = () =>
    void settings.update({ userName: name, userStatus: status, userBio: bio });

  const publish = async () => {
    if (!draft.trim()) return;
    await addPost(draft);
    setDraft('');
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className={`mx-auto ${isMobile ? 'p-2.5 space-y-2.5' : 'p-5 max-w-2xl space-y-4'}`}>
        {/* Профиль */}
        <section className="card-panel p-4">
          <div className="flex items-start gap-3">
            <div
              className="shrink-0 rounded-full bg-accent text-white flex items-center justify-center font-semibold select-none"
              style={{
                width: isMobile ? 52 : 60,
                height: isMobile ? 52 : 60,
                fontSize: isMobile ? 20 : 23,
              }}
              aria-hidden
            >
              {initials(name)}
            </div>
            <div className="flex-1 min-w-0">
              <input
                className="w-full bg-transparent outline-none font-semibold truncate"
                style={{ fontSize: isMobile ? 18 : 20 }}
                value={name}
                placeholder="Имя"
                title="Имя"
                onChange={(e) => setName(e.target.value)}
                onBlur={saveProfile}
              />
              <input
                className="w-full bg-transparent outline-none text-dim mt-0.5"
                style={{ fontSize: isMobile ? 13 : 14 }}
                value={status}
                placeholder="Статус — как в соцсетях, любая длина"
                title="Статус"
                onChange={(e) => setStatus(e.target.value)}
                onBlur={saveProfile}
              />
            </div>
          </div>

          <div className="mt-3">
            <AutoTextarea
              value={bio}
              onChange={setBio}
              onBlur={saveProfile}
              minHeight={44}
              placeholder="Описание профиля (необязательно) — без ограничения длины"
              className="text-sm leading-relaxed text-dim rounded-xl px-3 py-2"
            />
          </div>

          <div className="flex justify-end mt-1">
            <button
              type="button"
              className="btn btn-active"
              title="Сохранить профиль"
              onClick={saveProfile}
            >
              <Check size={16} /> Сохранить
            </button>
          </div>
        </section>

        {/* Композер ленты */}
        <section className="card-panel p-3">
          <AutoTextarea
            value={draft}
            onChange={setDraft}
            minHeight={52}
            placeholder="Что нового? Можно писать сколько угодно — лента личная."
            className="text-sm leading-relaxed px-1"
          />
          <div className="flex items-center justify-end mt-2">
            <button
              type="button"
              className="btn btn-active"
              title="Опубликовать в ленту"
              disabled={!draft.trim()}
              onClick={() => void publish()}
            >
              <Send size={16} /> Опубликовать
            </button>
          </div>
        </section>

        {/* Лента */}
        <section className="card-panel overflow-hidden">
          <div className="px-4 py-3 border-b border-app text-sm font-semibold">Лента</div>
          {posts.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-dim">
              Пока пусто. Первая запись появится здесь.
            </div>
          ) : (
            posts.map((p) => <PostItem key={p.id} post={p} />)
          )}
        </section>
      </div>
    </div>
  );
}
