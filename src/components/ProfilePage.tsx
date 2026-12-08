// Экран профиля: кто пользователь и его лента-дневник.
// Раскладка: на широком экране — две колонки (личность и её настройки слева,
// стена записей справа), на телефоне — одна колонка, лента сразу под шапкой.
// Записи и картинки в них масштабируются под ширину стены.
// Настройки самого приложения живут отдельно — «Настройки приложения».
import { useEffect, useState } from 'react';
import { Check, ChevronRight, Lock, Pencil, Search, Settings2, X } from 'lucide-react';
import { Avatar, AvatarPicker } from './Avatar';
import { AutoTextarea } from './profile/AutoTextarea';
import { PostCard } from './profile/PostCard';
import { PostComposer } from './profile/PostComposer';
import { groupPostsByDay } from './profile/feedGroups';
import { FEED_PERIODS, filterPosts, filtersActive, type FeedPeriod } from './profile/feedFilter';
import { BackupsSection } from './BackupsSection';
import { useSettingsStore } from '../stores/settingsStore';
import { usePostsStore } from '../stores/postsStore';
import { useUiStore } from '../stores/uiStore';
import { pluralRu } from '../utils';

export function ProfilePage() {
  const settings = useSettingsStore();
  const navigate = useUiStore((s) => s.navigate);
  const isMobile = useUiStore((s) => s.isMobile);
  const posts = usePostsStore((s) => s.posts);
  const loadPosts = usePostsStore((s) => s.load);

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(settings.userName);
  const [status, setStatus] = useState(settings.userStatus);
  const [bio, setBio] = useState(settings.userBio);
  const [avatar, setAvatar] = useState(settings.userAvatar);
  // Поиск и период по ленте: локальные, ничего не покидает базу
  const [query, setQuery] = useState('');
  const [period, setPeriod] = useState<FeedPeriod>('all');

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

  const cancelEdit = () => {
    setName(settings.userName);
    setStatus(settings.userStatus);
    setBio(settings.userBio);
    setAvatar(settings.userAvatar);
    setEditing(false);
  };

  const shownPosts = filterPosts(posts, query, period);
  const filtering = filtersActive(query, period);
  const resetFilters = () => {
    setQuery('');
    setPeriod('all');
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

  return (
    <div className="h-full overflow-y-auto">
      <div className={`mx-auto w-full ${isMobile ? 'p-2.5' : 'max-w-[1240px] p-5'}`}>
        {/*
          До 1280 px — одна колонка с порядком: профиль → новая запись → лента
          → настройки. Шире — две колонки: личность слева, стена справа. Порог
          именно 1280: на 1024 с боковой панелью лента стала бы слишком узкой.
          Обёртки колонок на телефоне «растворяются» (display: contents), поэтому
          их содержимое можно переставлять порядком.
        */}
        <div className="flex flex-col gap-3 xl:grid xl:grid-cols-[minmax(280px,320px)_minmax(0,1fr)] xl:items-start xl:gap-4">
          <div className="contents xl:col-start-1 xl:row-start-1 xl:flex xl:flex-col xl:gap-3">
            {/* ===== Шапка профиля ===== */}
            <section className="order-1 card-panel p-4" aria-label="Профиль">
              <div className="flex items-start gap-3">
                <div className="shrink-0">
                  <Avatar
                    name={name}
                    avatar={editing ? avatar : settings.userAvatar}
                    size={isMobile ? 60 : 72}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold" style={{ fontSize: isMobile ? 19 : 21 }}>
                    {settings.userName}
                  </div>
                  <div className="mt-0.5 break-words text-sm text-dim">
                    {settings.userStatus || 'Короткое описание — по желанию'}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn !p-2"
                  title={editing ? 'Закрыть редактирование' : 'Изменить профиль'}
                  aria-label={editing ? 'Закрыть редактирование' : 'Изменить профиль'}
                  onClick={editing ? cancelEdit : startEdit}
                >
                  <Pencil size={16} />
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
                      className="btn-primary !px-3 !py-1.5 !text-xs"
                      title="Сохранить профиль"
                      onClick={() => void saveProfile()}
                    >
                      <Check size={15} /> Сохранить
                    </button>
                    <button
                      type="button"
                      className="btn"
                      title="Отменить изменения"
                      onClick={cancelEdit}
                    >
                      <X size={15} /> Отмена
                    </button>
                  </div>
                </div>
              ) : (
                settings.userBio && (
                  <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-dim">
                    {settings.userBio}
                  </p>
                )
              )}
            </section>

            {/* ===== Настройки профиля (на телефоне — в самом низу) ===== */}
            <section className="order-4 card-panel overflow-hidden" aria-label="Настройки профиля">
              <div className="border-b border-app px-4 py-3 text-sm font-semibold">
                Настройки профиля
              </div>

              <button
                type="button"
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-soft"
                title="Изменить аватарку и имя"
                onClick={startEdit}
              >
                <span className="flex-1 text-sm">Аватарка и имя</span>
                <span className="max-w-[45%] truncate text-xs text-dim">{settings.userName}</span>
                <ChevronRight size={16} className="text-dim" />
              </button>

              <button
                type="button"
                className="flex w-full items-center gap-3 border-t border-app px-4 py-3.5 text-left hover:bg-soft"
                title="Изменить описание"
                onClick={startEdit}
              >
                <span className="flex-1 text-sm">Описание профиля</span>
                <span className="max-w-[45%] truncate text-xs text-dim">
                  {settings.userBio ? 'Заполнено' : 'Не заполнено'}
                </span>
                <ChevronRight size={16} className="text-dim" />
              </button>

              <div className="flex w-full items-start gap-3 border-t border-app px-4 py-3.5">
                <span className="flex-1">
                  <span className="block text-sm">Открыть ленту для друзей</span>
                  <span className="mt-0.5 block text-[11px] text-dim">
                    Пока недоступно: друзья и общая лента появятся позже. Записи уже хранят, кому
                    они видны.
                  </span>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={false}
                  aria-label="Открыть ленту для друзей"
                  disabled
                  className="relative h-6 w-11 shrink-0 rounded-full opacity-40"
                  style={{ background: 'var(--border)' }}
                  title="Появится вместе с друзьями"
                >
                  <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white" />
                </button>
              </div>

              <BackupsSection />
            </section>

            {/* ===== Переход к настройкам приложения ===== */}
            <button
              type="button"
              className="order-5 card-panel flex w-full items-center gap-3 p-4 text-left hover:bg-soft"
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

          <div className="contents xl:col-start-2 xl:row-start-1 xl:flex xl:flex-col xl:gap-3">
            {/* ===== Новая запись ===== */}
            <div className="order-2">
              <PostComposer />
            </div>

            {/* ===== Стена записей ===== */}
            <section className="order-3 space-y-3" aria-label="Лента">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1">
                <span className="text-sm font-semibold">Лента</span>
                <span className="text-[11px] text-dim">
                  {posts.length > 0 &&
                    `${posts.length} ${pluralRu(posts.length, ['запись', 'записи', 'записей'])} · `}
                  <Lock size={10} className="inline align-[-1px]" /> видна только вам
                </span>
                {filtering && (
                  <>
                    <span className="text-[11px] text-accent">найдено: {shownPosts.length}</span>
                    <button
                      type="button"
                      className="btn !px-2 !py-1 !text-[11px]"
                      title="Сбросить поиск и период"
                      onClick={resetFilters}
                    >
                      <X size={12} /> Сбросить
                    </button>
                  </>
                )}
              </div>

              {/* Поиск по записям и период — в одном блоке с лентой */}
              <div className="space-y-1.5">
                <div className="input flex items-center gap-2 !py-2">
                  <Search size={14} className="shrink-0 text-dim" />
                  <input
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                    title="Поиск по записям"
                    placeholder="Найти в ленте: слово из записи"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  {query && (
                    <button
                      type="button"
                      className="btn !p-1"
                      title="Очистить поиск"
                      aria-label="Очистить поиск"
                      onClick={() => setQuery('')}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                  {FEED_PERIODS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      title={`Показать: ${p.label.toLowerCase()}`}
                      className={`btn whitespace-nowrap !px-2.5 !py-1 !text-[11px] ${
                        period === p.id ? 'btn-active' : ''
                      }`}
                      onClick={() => setPeriod(p.id)}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {posts.length === 0 ? (
                <div className="card-panel px-4 py-10 text-center">
                  <div className="text-sm text-dim">Пока пусто</div>
                  <div className="mt-1 text-[11px] text-dim">
                    Напишите первую запись — она появится здесь и останется только у вас.
                  </div>
                </div>
              ) : shownPosts.length === 0 ? (
                <div className="card-panel px-4 py-8 text-center">
                  <div className="text-sm text-dim">Ничего не нашлось</div>
                  <div className="mt-1 text-[11px] text-dim">
                    Попробуйте другое слово или более широкий период.
                  </div>
                  <button
                    type="button"
                    className="btn btn-active mx-auto mt-3 !text-[11px]"
                    title="Сбросить поиск и период"
                    onClick={resetFilters}
                  >
                    Сбросить фильтры
                  </button>
                </div>
              ) : (
                groupPostsByDay(shownPosts).map((group, i) => (
                  <div key={group.key} className="space-y-3">
                    <div
                      className={`px-1 text-[11px] font-medium uppercase tracking-wide text-dim ${
                        i === 0 ? '' : 'pt-1'
                      }`}
                    >
                      {group.label}
                    </div>
                    {group.posts.map((p) => (
                      <PostCard key={p.id} post={p} highlight={query} />
                    ))}
                  </div>
                ))
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
