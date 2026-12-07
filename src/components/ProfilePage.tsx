// Экран профиля: кто пользователь, его лента-дневник и то, что касается лично его
// (аватарка, имя, описание, приватность ленты, резервные копии данных).
// Настройки самого приложения живут отдельно — «Настройки приложения».
import { useEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import {
  Check,
  ChevronRight,
  ImagePlus,
  Lock,
  Pencil,
  Send,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { Avatar, AvatarPicker } from './Avatar';
import { useSettingsStore } from '../stores/settingsStore';
import { usePostsStore } from '../stores/postsStore';
import { useUiStore } from '../stores/uiStore';
import { pickImagesAsDataUrls } from '../services/images';
import { exportAll, importAll } from '../services/storage';
import type { Post } from '../types';

/** Поле, которое растёт под текст: без внутреннего скролла и без лимита символов. */
function AutoTextarea({
  value,
  onChange,
  placeholder,
  className = '',
  minHeight = 44,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  minHeight?: number;
  autoFocus?: boolean;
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
      onChange={(e) => onChange(e.target.value)}
      className={`w-full resize-none bg-transparent outline-none ${className}`}
      style={{ minHeight }}
    />
  );
}

function ImageStrip({
  images,
  onRemove,
}: {
  images: string[];
  onRemove?: (index: number) => void;
}) {
  if (images.length === 0) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {images.map((src, i) => (
        <div key={`${i}-${src.slice(0, 24)}`} className="relative">
          <img
            src={src}
            alt={`Картинка ${i + 1}`}
            className="rounded-xl object-cover"
            style={{ width: 104, height: 104 }}
          />
          {onRemove && (
            <button
              type="button"
              title="Убрать картинку"
              aria-label="Убрать картинку"
              className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center"
              onClick={() => onRemove(i)}
            >
              <X size={12} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

function PostItem({ post }: { post: Post }) {
  const update = usePostsStore((s) => s.update);
  const remove = usePostsStore((s) => s.remove);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(post.text);
  const [images, setImages] = useState<string[]>(post.images ?? []);

  const save = () => {
    void update(post.id, draft, images);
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
          </>
        )}
      </div>

      {editing ? (
        <div>
          <AutoTextarea
            value={draft}
            onChange={setDraft}
            autoFocus
            minHeight={64}
            className="text-sm leading-relaxed"
          />
          <ImageStrip
            images={images}
            onRemove={(i) => setImages(images.filter((_, k) => k !== i))}
          />
          <div className="flex flex-wrap gap-1.5 mt-2">
            <button
              type="button"
              className="btn"
              title="Добавить картинки"
              onClick={async () => {
                const added = await pickImagesAsDataUrls();
                if (added.length) setImages((prev) => [...prev, ...added]);
              }}
            >
              <ImagePlus size={16} /> Картинки
            </button>
            <button
              type="button"
              className="btn btn-active"
              title="Сохранить запись"
              onClick={save}
            >
              <Check size={16} /> Сохранить
            </button>
            <button
              type="button"
              className="btn"
              title="Отменить правку"
              onClick={() => setEditing(false)}
            >
              <X size={16} /> Отмена
            </button>
          </div>
        </div>
      ) : (
        <>
          {post.text && (
            <div className="text-sm leading-relaxed whitespace-pre-wrap break-words">
              {post.text}
            </div>
          )}
          <ImageStrip images={post.images ?? []} />
        </>
      )}
    </article>
  );
}

export function ProfilePage() {
  const settings = useSettingsStore();
  const navigate = useUiStore((s) => s.navigate);
  const isMobile = useUiStore((s) => s.isMobile);
  const posts = usePostsStore((s) => s.posts);
  const loadPosts = usePostsStore((s) => s.load);
  const addPost = usePostsStore((s) => s.add);

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(settings.userName);
  const [status, setStatus] = useState(settings.userStatus);
  const [bio, setBio] = useState(settings.userBio);
  const [avatar, setAvatar] = useState(settings.userAvatar);

  const [draft, setDraft] = useState('');
  const [draftImages, setDraftImages] = useState<string[]>([]);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  useEffect(() => {
    setName(settings.userName);
    setStatus(settings.userStatus);
    setBio(settings.userBio);
    setAvatar(settings.userAvatar);
  }, [settings.userName, settings.userStatus, settings.userBio, settings.userAvatar]);

  const startEdit = () => {
    setName(settings.userName);
    setStatus(settings.userStatus);
    setBio(settings.userBio);
    setAvatar(settings.userAvatar);
    setEditing(true);
  };

  const saveProfile = async () => {
    await settings.update({
      userName: name.trim() || 'Пользователь',
      userStatus: status,
      userBio: bio,
      userAvatar: avatar,
    });
    setEditing(false);
  };

  const publish = async () => {
    if (!draft.trim() && draftImages.length === 0) return;
    await addPost(draft, draftImages);
    setDraft('');
    setDraftImages([]);
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className={`mx-auto ${isMobile ? 'p-2.5 space-y-2.5' : 'p-5 max-w-2xl space-y-4'}`}>
        {/* ===== Шапка профиля ===== */}
        <section className="card-panel p-4">
          <div className="flex items-start gap-3">
            <div className="shrink-0">
              <Avatar
                name={name}
                avatar={editing ? avatar : settings.userAvatar}
                size={isMobile ? 60 : 72}
              />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold truncate" style={{ fontSize: isMobile ? 19 : 22 }}>
                {settings.userName}
              </div>
              <div className="text-dim text-sm mt-0.5 break-words">
                {settings.userStatus || 'Короткое описание — по желанию'}
              </div>
            </div>
            <button
              type="button"
              className="btn"
              title="Изменить имя, описание и аватарку"
              onClick={editing ? () => setEditing(false) : startEdit}
            >
              <Pencil size={16} /> {editing ? 'Закрыть' : 'Изменить'}
            </button>
          </div>

          {editing ? (
            <div className="mt-3 space-y-2.5">
              <AvatarPicker name={name} current={avatar} onPick={setAvatar} />

              <label className="block text-xs text-dim">
                Имя
                <input
                  className="input mt-1 w-full"
                  title="Имя"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>

              <label className="block text-xs text-dim">
                Короткое описание
                <input
                  className="input mt-1 w-full"
                  title="Короткое описание"
                  placeholder="Например: собираю идеи и заметки"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                />
              </label>

              <label className="block text-xs text-dim">
                Описание профиля — без ограничения длины
                <AutoTextarea
                  value={bio}
                  onChange={setBio}
                  minHeight={70}
                  placeholder="Расскажите о себе, если хочется"
                  className="input mt-1 text-sm leading-relaxed"
                />
              </label>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  className="btn btn-active"
                  title="Сохранить профиль"
                  onClick={() => void saveProfile()}
                >
                  <Check size={16} /> Сохранить
                </button>
                <button
                  type="button"
                  className="btn"
                  title="Отменить изменения"
                  onClick={() => setEditing(false)}
                >
                  <X size={16} /> Отмена
                </button>
              </div>
            </div>
          ) : (
            settings.userBio && (
              <p className="mt-3 text-sm leading-relaxed whitespace-pre-wrap break-words text-dim">
                {settings.userBio}
              </p>
            )
          )}
        </section>

        {/* ===== Новая запись ===== */}
        <section className="card-panel p-3">
          <AutoTextarea
            value={draft}
            onChange={setDraft}
            minHeight={52}
            placeholder="Новая запись в ленте — можно сколько угодно текста"
            className="text-sm leading-relaxed px-1"
          />
          <ImageStrip
            images={draftImages}
            onRemove={(i) => setDraftImages(draftImages.filter((_, k) => k !== i))}
          />
          <div className="flex flex-wrap items-center gap-1.5 mt-2 justify-end">
            <button
              type="button"
              className="btn"
              title="Добавить картинки к записи"
              onClick={async () => {
                const added = await pickImagesAsDataUrls();
                if (added.length) setDraftImages((prev) => [...prev, ...added]);
              }}
            >
              <ImagePlus size={16} /> Картинки
            </button>
            <button
              type="button"
              className="btn btn-active"
              title="Опубликовать запись"
              disabled={!draft.trim() && draftImages.length === 0}
              onClick={() => void publish()}
            >
              <Send size={16} /> Опубликовать
            </button>
          </div>
        </section>

        {/* ===== Лента ===== */}
        <section className="card-panel overflow-hidden">
          <div className="px-4 py-3 border-b border-app flex items-center gap-2">
            <span className="text-sm font-semibold">Лента</span>
            <span className="text-[11px] text-dim flex items-center gap-1">
              <Lock size={11} /> видна только вам
            </span>
          </div>
          {posts.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-dim">
              Пока пусто. Первая запись появится здесь.
            </div>
          ) : (
            posts.map((p) => <PostItem key={p.id} post={p} />)
          )}
        </section>

        {/* ===== Личные настройки ===== */}
        <section className="card-panel overflow-hidden">
          <div className="px-4 py-3 border-b border-app text-sm font-semibold">
            Настройки профиля
          </div>

          <button
            type="button"
            className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-soft"
            title="Изменить аватарку и имя"
            onClick={startEdit}
          >
            <span className="flex-1 text-sm">Аватарка и имя</span>
            <span className="text-xs text-dim truncate max-w-[45%]">{settings.userName}</span>
            <ChevronRight size={16} className="text-dim" />
          </button>

          <button
            type="button"
            className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-soft border-t border-app"
            title="Изменить описание"
            onClick={startEdit}
          >
            <span className="flex-1 text-sm">Описание профиля</span>
            <span className="text-xs text-dim truncate max-w-[45%]">
              {settings.userBio ? 'Заполнено' : 'Не заполнено'}
            </span>
            <ChevronRight size={16} className="text-dim" />
          </button>

          <div className="w-full flex items-start gap-3 px-4 py-3.5 border-t border-app">
            <span className="flex-1">
              <span className="block text-sm">Открыть ленту для друзей</span>
              <span className="block text-[11px] text-dim mt-0.5">
                Пока недоступно: друзья и общая лента появятся позже. Записи уже хранят, кому они
                видны.
              </span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={false}
              aria-label="Открыть ленту для друзей"
              disabled
              className="shrink-0 w-11 h-6 rounded-full relative opacity-40"
              style={{ background: 'var(--border)' }}
              title="Появится вместе с друзьями"
            >
              <span className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white" />
            </button>
          </div>

          <div className="px-4 py-3.5 border-t border-app">
            <div className="text-sm mb-1">Резервные копии</div>
            <div className="text-[11px] text-dim mb-2">
              Это ваши данные: сохраните копию в файл или восстановите из него.
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                className="btn"
                title="Сохранить резервную копию в файл"
                onClick={() => void exportAll()}
              >
                Сохранить копию
              </button>
              <button
                type="button"
                className="btn"
                title="Восстановить данные из файла"
                onClick={() => void importAll()}
              >
                Восстановить из копии
              </button>
            </div>
          </div>
        </section>

        {/* ===== Переход к настройкам приложения ===== */}
        <button
          type="button"
          className="w-full card-panel p-4 flex items-center gap-3 text-left hover:bg-soft"
          title="Открыть настройки приложения"
          onClick={() => navigate('settings')}
        >
          <Settings2 size={18} className="text-accent" />
          <span className="flex-1">
            <span className="block text-sm font-medium">Настройки приложения</span>
            <span className="block text-[11px] text-dim">
              Внешний вид, доска, перо, уведомления, плагины
            </span>
          </span>
          <ChevronRight size={16} className="text-dim" />
        </button>
      </div>
    </div>
  );
}
