// Новая запись: аватар, поле без лимита длины и картинки.
// Кнопка «Опубликовать» неактивна, пока нечего публиковать.
import { useState } from 'react';
import { Lock, Send } from 'lucide-react';
import { Avatar } from '../Avatar';
import { AutoTextarea } from './AutoTextarea';
import { AddImagesButton, ThumbStrip } from './ThumbStrip';
import { usePostsStore } from '../../stores/postsStore';
import { useSettingsStore } from '../../stores/settingsStore';

export function PostComposer() {
  const userName = useSettingsStore((s) => s.userName);
  const userAvatar = useSettingsStore((s) => s.userAvatar);
  const addPost = usePostsStore((s) => s.add);

  const [text, setText] = useState('');
  const [images, setImages] = useState<string[]>([]);

  const empty = !text.trim() && images.length === 0;

  const publish = async () => {
    if (empty) return;
    await addPost(text, images);
    setText('');
    setImages([]);
  };

  return (
    <section className="card-panel p-3.5 sm:p-4" aria-label="Новая запись">
      <div className="flex items-start gap-2.5">
        <div className="hidden sm:block shrink-0 pt-0.5">
          <Avatar name={userName} avatar={userAvatar} size={34} />
        </div>
        <div className="min-w-0 flex-1">
          <AutoTextarea
            value={text}
            onChange={setText}
            minHeight={52}
            placeholder="Что нового? Можно сколько угодно текста"
            className="text-sm leading-relaxed"
          />
          <ThumbStrip images={images} onChange={setImages} size={88} />
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="hidden text-[11px] text-dim sm:flex items-center gap-1">
              <Lock size={11} /> запись видна только вам
            </span>
            <div className="flex-1" />
            <AddImagesButton images={images} onChange={setImages} />
            <button
              type="button"
              className="btn-primary !px-3 !py-1.5 !text-xs"
              title="Опубликовать запись"
              disabled={empty}
              onClick={() => void publish()}
            >
              <Send size={14} /> Опубликовать
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
