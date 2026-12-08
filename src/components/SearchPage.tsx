// Глобальный поиск по заметкам, задачам, тегам, карточкам, доскам,
// тексту с картинок и записям ленты (Fuse.js).
import { useEffect, useMemo } from 'react';
import {
  Search,
  StickyNote,
  CheckSquare,
  Map,
  LayoutGrid,
  MessageSquare,
  ScanText,
  Tag as TagIcon,
} from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { buildSearchIndex, runSearch, type SearchItem } from '../services/search';
import { highlightParts, snippetAround } from '../services/snippet';
import { useNotesStore } from '../stores/notesStore';
import { useTasksStore } from '../stores/tasksStore';
import { useBoardsStore } from '../stores/boardsStore';
import { useCanvasStore } from '../stores/canvasStore';
import { useUiStore } from '../stores/uiStore';
import { usePostsStore } from '../stores/postsStore';

const KIND_META: Record<SearchItem['kind'], { label: string; icon: typeof Search }> = {
  note: { label: 'Заметка', icon: StickyNote },
  task: { label: 'Задача', icon: CheckSquare },
  board: { label: 'Доска', icon: Map },
  card: { label: 'Карточка', icon: LayoutGrid },
  tag: { label: 'Тег', icon: TagIcon },
  image: { label: 'Текст с картинки', icon: ScanText },
  post: { label: 'Запись в ленте', icon: MessageSquare },
};

export function SearchPage() {
  const notes = useNotesStore((s) => s.notes);
  const tasks = useTasksStore((s) => s.tasks);
  const boards = useBoardsStore((s) => s.boards);
  const cards = useCanvasStore((s) => s.cards);
  const { searchQuery, setSearchQuery, navigate, openNote } = useUiStore();
  const setCurrent = useBoardsStore((s) => s.setCurrent);
  const posts = usePostsStore((s) => s.posts);
  const loadPosts = usePostsStore((s) => s.load);

  // Записи ленты ищем из общей строки — их надо подгрузить, если профиль ещё не открывали
  useEffect(() => {
    if (posts.length === 0) void loadPosts();
  }, [posts.length, loadPosts]);

  const tags = useMemo(() => {
    const set = new Set<string>();
    Object.values(notes).forEach((n) => n.tags.forEach((t) => set.add(t)));
    tasks.forEach((t) => t.tags.forEach((x) => set.add(x)));
    return [...set];
  }, [notes, tasks]);

  // Картинки: ищем по тексту, который с них прочитали
  const attachments = useLiveQuery(() => db.attachments.toArray(), [], []);

  const index = useMemo(
    () =>
      buildSearchIndex({
        notes: Object.values(notes),
        tasks,
        boards,
        cards,
        tags,
        attachments: attachments.filter((a) => Boolean(a.ocrText)),
        posts,
      }),
    [notes, tasks, boards, cards, tags, attachments, posts],
  );
  const results = useMemo(() => runSearch(index, searchQuery), [index, searchQuery]);

  const openResult = (item: SearchItem) => {
    if (item.kind === 'note') openNote(item.id);
    else if (item.kind === 'board') {
      setCurrent(item.id);
      navigate('board');
    } else if (item.kind === 'card' && item.boardId) {
      setCurrent(item.boardId);
      navigate('board');
    } else if (item.kind === 'task') navigate('tasks');
    else if (item.kind === 'post') navigate('profile');
    else if (item.kind === 'image') {
      // Картинка на доске — открываем доску; картинка из заметки — саму заметку
      if (item.boardId) {
        setCurrent(item.boardId);
        navigate('board');
      } else if (item.noteId) openNote(item.noteId);
    } else if (item.kind === 'tag') setSearchQuery(item.title.replace(/^#/, ''));
  };

  return (
    <div className="h-full flex flex-col">
      <div className="px-4 py-3 border-b border-app bg-panel">
        <div className="max-w-2xl mx-auto flex items-center gap-2 input !py-2.5">
          <Search size={16} className="text-dim shrink-0" />
          <input
            className="flex-1 bg-transparent outline-none text-sm"
            title="Поле глобального поиска"
            placeholder="Искать заметки, задачи, теги, карточки, доски, текст с картинок…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoFocus
          />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <div className="max-w-2xl mx-auto space-y-2">
          {searchQuery.trim() === '' && (
            <div className="text-center text-dim text-sm py-16">
              Начните вводить запрос — результаты появятся сразу.
            </div>
          )}
          {searchQuery.trim() !== '' && results.length === 0 && (
            <div className="text-center text-dim text-sm py-16">
              Ничего не найдено по запросу «{searchQuery}».
            </div>
          )}
          {results.map((r) => {
            const M = KIND_META[r.kind];
            return (
              <button
                key={`${r.kind}:${r.id}`}
                type="button"
                title={`Открыть: ${r.title}`}
                className="card-panel w-full text-left p-3 flex items-center gap-3 hover:border-accent transition-colors"
                onClick={() => openResult(r)}
              >
                <span className="w-8 h-8 rounded-xl bg-accent-soft flex items-center justify-center shrink-0">
                  <M.icon size={15} className="text-accent" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium truncate">{r.title}</span>
                  {r.text && (
                    <span className="block text-xs text-dim truncate">
                      {highlightParts(snippetAround(r.text, searchQuery), searchQuery).map(
                        (part, i) =>
                          part.hit ? (
                            <mark key={i} className="bg-accent-soft text-accent rounded px-0.5">
                              {part.text}
                            </mark>
                          ) : (
                            <span key={i}>{part.text}</span>
                          ),
                      )}
                    </span>
                  )}
                  {r.tags.length > 0 && (
                    <span className="block text-[10px] text-accent truncate">
                      {r.tags.map((t) => `#${t}`).join(' ')}
                    </span>
                  )}
                </span>
                <span className="text-[10px] text-dim shrink-0">{M.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
