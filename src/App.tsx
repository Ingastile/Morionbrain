// Корневой компонент: инициализация, роутинг по разделам, desktop/mobile раскладки,
// обработка событий меню Tauri (Файл / Правка / Вид / Помощь).
import { useEffect } from 'react';
import { useSettingsStore } from './stores/settingsStore';
import { useBoardsStore } from './stores/boardsStore';
import { useNotesStore } from './stores/notesStore';
import { useTasksStore } from './stores/tasksStore';
import { useUiStore } from './stores/uiStore';
import { useCanvasStore } from './stores/canvasStore';
import { useTheme } from './hooks/useTheme';
import { useNotify } from './hooks/useNotify';
import { useSwipeBack } from './hooks/useSwipeBack';
import { useCanvasShortcuts } from './hooks/useCanvasShortcuts';
import { EMPTY_PNG, isTauri, uid } from './utils';
import { canvasApi } from './canvasApi';
import { exportAll, importAll } from './services/storage';
import { runAutoBackupIfDue, startAutoBackupLoop } from './services/autobackup';
import { startOcrLoop } from './services/ocrQueue';
import { pickFiles } from './services/files';
import { db } from './db';

import { Sidebar } from './components/Sidebar';
import { TopToolbar } from './components/TopToolbar';
import { CommandPalette } from './components/CommandPalette';
import { Canvas } from './components/Canvas';
import { DetailsPanel } from './components/DetailsPanel';
import { NoteEditorModal } from './components/NoteEditor';
import { DrawingModal } from './components/DrawingModal';
import { TaskList } from './components/TaskList';
import { CalendarView } from './components/CalendarView';
import { SearchPage } from './components/SearchPage';
import { SettingsPage } from './components/SettingsPage';
import { ProfilePage } from './components/ProfilePage';
import { InboxPage } from './components/InboxPage';
import { FilesPage } from './components/FilesPage';
import { TagsPage } from './components/TagsPage';
import { MorePage } from './components/MorePage';
import { Onboarding } from './components/Onboarding';
import { BottomTabs } from './components/BottomTabs';
import { FloatingToolbar } from './components/FloatingToolbar';
import { MobileHeader } from './components/MobileHeader';
import { AboutModal } from './components/AboutModal';
import { TemplatePicker } from './components/TemplatePicker';

async function getCurrentCanvas() {
  const boardId = useBoardsStore.getState().currentBoardId;
  if (!boardId) return null;
  const canvas = useCanvasStore.getState();
  if (canvas.boardId !== boardId) await canvas.loadBoard(boardId);
  return useCanvasStore.getState();
}

async function createNoteCard() {
  const canvas = await getCurrentCanvas();
  if (!canvas) return;
  const note = await useNotesStore.getState().create();
  const card = await canvas.addCard('note', canvasApi.center(canvas.cards), {
    noteId: note.id,
    color: '#fef3c7',
  });
  const ui = useUiStore.getState();
  ui.navigate('board');
  // Сразу пишем на карточке, без модального окна
  ui.startCardEdit(card.id);
}

async function createTaskCard() {
  const canvas = await getCurrentCanvas();
  if (!canvas) return;
  const task = await useTasksStore.getState().create();
  await canvas.addCard('task', canvasApi.center(canvas.cards), { taskId: task.id });
  useUiStore.getState().navigate('board');
}

async function createFileCards() {
  const canvas = await getCurrentCanvas();
  if (!canvas) return;
  const atts = await pickFiles('unlinked', 'card', false);
  for (const att of atts) {
    const position = canvasApi.center(useCanvasStore.getState().cards);
    const card = await canvas.addCard('file', position, {
      attachmentId: att.id,
      title: att.fileName,
    });
    await db.attachments.update(att.id, { parentId: card.id });
  }
  if (atts.length) useUiStore.getState().navigate('board');
}

async function createDrawingCard() {
  const canvas = await getCurrentCanvas();
  if (!canvas) return;
  const drawing = { id: uid(), png: EMPTY_PNG, updatedAt: Date.now() };
  await db.drawings.add(drawing);
  const card = await canvas.addCard('drawing', canvasApi.center(canvas.cards), {
    drawingId: drawing.id,
    title: 'Рисунок',
  });
  const ui = useUiStore.getState();
  ui.navigate('board');
  ui.openDrawing(card.id);
}

export default function App() {
  const settingsLoaded = useSettingsStore((s) => s.loaded);
  const onboarded = useSettingsStore((s) => s.onboarded);
  const view = useUiStore((s) => s.view);
  const isMobile = useUiStore((s) => s.isMobile);
  const fontScale = useSettingsStore((s) => s.fontScale);
  const setMobile = useUiStore((s) => s.setMobile);

  useTheme();
  useNotify();
  useSwipeBack(isMobile);
  useCanvasShortcuts(view === 'board');

  // Масштаб интерфейса: размер шрифта корня влияет на все rem-размеры
  useEffect(() => {
    const scale = Number.isFinite(fontScale) && fontScale > 0 ? fontScale : 1;
    document.documentElement.style.fontSize = `${16 * scale}px`;
  }, [fontScale]);

  // Первичная загрузка данных
  useEffect(() => {
    void (async () => {
      await useSettingsStore.getState().load();
      await Promise.all([
        useBoardsStore.getState().init(),
        useNotesStore.getState().load(),
        useTasksStore.getState().load(),
      ]);
      // Копию делаем после загрузки и с небольшой паузой, чтобы не тормозить старт
      window.setTimeout(() => void runAutoBackupIfDue(), 5000);
    })();
  }, []);

  // Пока приложение открыто — проверяем, не пора ли сделать копию
  useEffect(() => startAutoBackupLoop(), []);

  // Дочитываем то, что не успели распознать в прошлый раз (и держим очередь живой)
  useEffect(() => startOcrLoop(), []);

  // Адаптив: mobile при ширине < 768px
  useEffect(() => {
    const onResize = () => setMobile(window.innerWidth < 768);
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [setMobile]);

  // Команды верхнего меню приложения
  useEffect(() => {
    if (!isTauri()) return;
    let unlisten: (() => void) | undefined;
    let disposed = false;
    void (async () => {
      const { listen } = await import('@tauri-apps/api/event');
      const removeListener = await listen<string>('menu-event', (e) => {
        const canvas = useCanvasStore.getState();
        const ui = useUiStore.getState();
        switch (e.payload) {
          case 'export':
            void exportAll();
            break;
          case 'import':
            void importAll();
            break;
          case 'undo':
            void canvas.undo();
            break;
          case 'redo':
            void canvas.redo();
            break;
          case 'fit':
            ui.navigate('board');
            setTimeout(() => canvasApi.fit(), 50);
            break;
          case 'new-note':
            void createNoteCard();
            break;
          case 'new-task':
            void createTaskCard();
            break;
          case 'new-file':
            void createFileCards();
            break;
          case 'new-drawing':
            void createDrawingCard();
            break;
          case 'about':
            ui.setAboutOpen(true);
            break;
        }
      });
      if (disposed) void removeListener();
      else unlisten = removeListener;
    })();
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  if (!settingsLoaded) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-app text-dim text-sm">
        Загрузка…
      </div>
    );
  }
  if (!onboarded) return <Onboarding />;

  const content = (
    <>
      {view === 'board' && <Canvas key={useBoardsStore.getState().currentBoardId ?? 'none'} />}
      {view === 'inbox' && <InboxPage />}
      {view === 'tasks' && <TaskList />}
      {view === 'calendar' && <CalendarView />}
      {view === 'files' && <FilesPage />}
      {view === 'tags' && <TagsPage />}
      {view === 'search' && <SearchPage />}
      {view === 'profile' && <ProfilePage />}
      {view === 'settings' && <SettingsPage />}
      {view === 'more' && <MorePage />}
    </>
  );

  return (
    <div
      className={`h-screen w-screen flex bg-app text-app overflow-hidden ${isMobile ? 'flex-col' : ''}`}
    >
      {isMobile ? (
        <>
          <MobileHeader />
          <main className="flex-1 min-h-0 relative">{content}</main>
          <BottomTabs />
          {view === 'board' && <FloatingToolbar />}
          {view === 'board' && <DetailsPanel />}
        </>
      ) : (
        <>
          <Sidebar />
          <div className="flex-1 flex flex-col min-w-0">
            {view === 'board' && <TopToolbar />}
            <main className="flex-1 min-h-0 relative flex">
              <div className="flex-1 min-w-0 relative">{content}</div>
              {view === 'board' && <DetailsPanel />}
            </main>
          </div>
        </>
      )}
      <CommandPalette />
      <NoteEditorModal />
      <DrawingModal />
      <AboutModal />
      <TemplatePicker />
    </div>
  );
}
