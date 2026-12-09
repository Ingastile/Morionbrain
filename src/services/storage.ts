// ===== Экспорт / импорт всей базы (один JSON-файл) =====
import { db } from '../db';
import {
  DEFAULT_SETTINGS,
  type Attachment,
  type Board,
  type CardEdge,
  type CardNode,
  type Drawing,
  type Note,
  type Settings,
  type Tag,
  type Task,
} from '../types';
import { bytesToSize, isTauri } from '../utils';
import {
  cleanupRestoredAttachments,
  embedAttachmentData,
  restoreAttachments,
  rewriteNoteAttachmentSources,
  type RestoredAttachments,
} from './backupAttachments';
import { saveHtmlFile, saveJsonFile, openJsonFile } from './files';
import { buildBoardHtml, htmlSnapshotFileName } from './boardHtml';

interface Dump {
  version: 1;
  exportedAt: number;
  boards: Board[];
  cards: CardNode[];
  edges: CardEdge[];
  notes: Note[];
  tasks: Task[];
  attachments: Attachment[];
  tags: Tag[];
  drawings: Drawing[];
  settings?: Settings;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function parseSettings(value: unknown): Settings | undefined {
  if (value === undefined) return undefined;
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Некорректные настройки в файле импорта.');
  }
  const settings = value as Partial<Settings>;
  if (
    typeof settings.userName !== 'string' ||
    !['light', 'dark', 'system'].includes(settings.theme ?? '') ||
    (settings.weekStart !== 0 && settings.weekStart !== 1) ||
    typeof settings.remindMinutes !== 'number' ||
    !Number.isFinite(settings.remindMinutes) ||
    typeof settings.onboarded !== 'boolean'
  ) {
    throw new Error('Некорректные настройки в файле импорта.');
  }
  // Дефолты + то, что реально пришло из файла: старые бэкапы остаются совместимыми
  return { ...DEFAULT_SETTINGS, ...settings, theme: settings.theme as Settings['theme'] };
}

export async function snapshotAll(): Promise<Dump> {
  return db.transaction(
    'r',
    [
      db.boards,
      db.cards,
      db.edges,
      db.notes,
      db.tasks,
      db.attachments,
      db.tags,
      db.drawings,
      db.kv,
    ],
    async () => {
      const [boards, cards, edges, notes, tasks, attachments, tags, drawings, settingsRow] =
        await Promise.all([
          db.boards.toArray(),
          db.cards.toArray(),
          db.edges.toArray(),
          db.notes.toArray(),
          db.tasks.toArray(),
          db.attachments.toArray(),
          db.tags.toArray(),
          db.drawings.toArray(),
          db.kv.get('app'),
        ]);
      const settings = parseSettings({
        ...DEFAULT_SETTINGS,
        ...((settingsRow?.value as Partial<Settings> | undefined) ?? {}),
      });
      return {
        version: 1,
        exportedAt: Date.now(),
        boards,
        cards,
        edges,
        notes,
        tasks,
        attachments,
        tags,
        drawings,
        settings,
      };
    },
  );
}

async function snapshotBoard(boardId: string): Promise<Dump | null> {
  return db.transaction(
    'r',
    [db.boards, db.cards, db.edges, db.notes, db.tasks, db.attachments, db.tags, db.drawings],
    async () => {
      const board = await db.boards.get(boardId);
      if (!board) return null;
      const cards = await db.cards.where('boardId').equals(boardId).toArray();
      const noteIds = cards.map((card) => card.noteId).filter(Boolean) as string[];
      const taskIds = cards.map((card) => card.taskId).filter(Boolean) as string[];
      const drawingIds = cards.map((card) => card.drawingId).filter(Boolean) as string[];
      const [edges, notes, tasks, drawings, attachments, tags] = await Promise.all([
        db.edges.where('boardId').equals(boardId).toArray(),
        noteIds.length ? db.notes.where('id').anyOf(noteIds).toArray() : [],
        taskIds.length ? db.tasks.where('id').anyOf(taskIds).toArray() : [],
        drawingIds.length ? db.drawings.where('id').anyOf(drawingIds).toArray() : [],
        db.attachments.toArray(),
        db.tags.toArray(),
      ]);
      return {
        version: 1,
        exportedAt: Date.now(),
        boards: [board],
        cards,
        edges,
        notes,
        tasks,
        drawings,
        attachments,
        tags,
      };
    },
  );
}

/**
 * Автономный HTML-снимок доски: один файл, открывается в любом браузере
 * без приложения. Картинки вшиты внутрь, внешних запросов нет.
 */
export async function exportBoardHtml(boardId: string): Promise<void> {
  try {
    const snapshot = await snapshotBoard(boardId);
    if (!snapshot) return;
    // Отсутствующая картинка не должна отменять снимок: на её месте будет заглушка
    const attachments = await embedAttachmentData(snapshot.attachments, { tolerant: true });
    const html = buildBoardHtml({
      board: snapshot.boards[0],
      cards: snapshot.cards,
      edges: snapshot.edges,
      notes: snapshot.notes,
      tasks: snapshot.tasks,
      drawings: snapshot.drawings,
      attachments,
      exportedAt: Date.now(),
    });
    const ok = await saveHtmlFile(htmlSnapshotFileName(snapshot.boards[0].name), html);
    if (ok) {
      window.alert(
        `Снимок доски сохранён (${bytesToSize(html.length)}). Открывается в любом браузере без приложения.`,
      );
    }
  } catch (error) {
    console.error('Не удалось сделать HTML-снимок доски', error);
    window.alert(`Снимок доски не сделан: ${errorMessage(error)}`);
  }
}

export async function exportAll(): Promise<void> {
  try {
    const snapshot = await snapshotAll();
    const dump = { ...snapshot, attachments: await embedAttachmentData(snapshot.attachments) };
    const ok = await saveJsonFile(
      `second-brain-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(dump, null, 2),
    );
    if (ok) window.alert('База успешно экспортирована.');
  } catch (error) {
    console.error('Не удалось экспортировать базу', error);
    window.alert(`Экспорт отменён: ${errorMessage(error)}`);
  }
}

export async function exportBoard(boardId: string): Promise<void> {
  try {
    const snapshot = await snapshotBoard(boardId);
    if (!snapshot) return;
    const dump = { ...snapshot, attachments: await embedAttachmentData(snapshot.attachments) };
    const ok = await saveJsonFile(
      `board-${snapshot.boards[0].name.replace(/\s+/g, '-')}.json`,
      JSON.stringify(dump, null, 2),
    );
    if (ok) window.alert('Доска успешно экспортирована.');
  } catch (error) {
    console.error('Не удалось экспортировать доску', error);
    window.alert(`Экспорт доски отменён: ${errorMessage(error)}`);
  }
}

async function writeTauriSettings(settings: Settings): Promise<void> {
  if (!isTauri()) return;
  const { load } = await import('@tauri-apps/plugin-store');
  const store = await load('settings.json', { autoSave: true, defaults: {} });
  await store.set('app', settings);
  await store.save();
}

export type ApplyResult = { missingData: number; warnings: string[] };

/** Разбирает текст экспорта в структуру базы. Бросает понятную ошибку на мусоре. */
export function parseDump(text: string): Dump {
  let raw: Partial<Dump>;
  try {
    raw = JSON.parse(text) as Partial<Dump>;
  } catch {
    throw new Error('Файл повреждён или это не JSON-экспорт приложения');
  }
  if (
    !raw ||
    !Array.isArray(raw.boards) ||
    !Array.isArray(raw.cards) ||
    !Array.isArray(raw.edges) ||
    !Array.isArray(raw.notes) ||
    !Array.isArray(raw.tasks)
  ) {
    throw new Error('Файл не похож на экспорт «Второго мозга»');
  }

  const settings = parseSettings(raw.settings);
  return {
    version: 1,
    exportedAt: typeof raw.exportedAt === 'number' ? raw.exportedAt : 0,
    boards: raw.boards,
    cards: raw.cards,
    edges: raw.edges,
    notes: raw.notes,
    tasks: raw.tasks,
    attachments: Array.isArray(raw.attachments) ? raw.attachments : [],
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    drawings: Array.isArray(raw.drawings) ? raw.drawings : [],
    settings,
  };
}

/**
 * Заменяет содержимое базы данными из файла. При сбое база не меняется,
 * а уже записанные вложения удаляются.
 */
export async function applyDump(dump: Dump): Promise<ApplyResult> {
  let restored: RestoredAttachments | null = null;
  try {
    restored = await restoreAttachments(dump.attachments);
    const notes = rewriteNoteAttachmentSources(dump.notes, restored.sources);
    await db.transaction(
      'rw',
      [
        db.boards,
        db.cards,
        db.edges,
        db.notes,
        db.tasks,
        db.attachments,
        db.tags,
        db.drawings,
        db.kv,
      ],
      async () => {
        await Promise.all([
          db.boards.clear(),
          db.cards.clear(),
          db.edges.clear(),
          db.notes.clear(),
          db.tasks.clear(),
          db.attachments.clear(),
          db.tags.clear(),
          db.drawings.clear(),
        ]);
        await db.boards.bulkAdd(dump.boards);
        await db.cards.bulkAdd(dump.cards);
        await db.edges.bulkAdd(dump.edges);
        await db.notes.bulkAdd(notes);
        await db.tasks.bulkAdd(dump.tasks);
        await db.attachments.bulkAdd(restored!.attachments);
        await db.tags.bulkAdd(dump.tags);
        await db.drawings.bulkAdd(dump.drawings);
        if (dump.settings) await db.kv.put({ key: 'app', value: dump.settings });
      },
    );
  } catch (error) {
    let cleanupWarning = '';
    if (restored) {
      try {
        const cleanupFailed = await cleanupRestoredAttachments(restored.writtenPaths);
        if (cleanupFailed) {
          cleanupWarning = ` Не удалось удалить ${cleanupFailed} новых файлов после сбоя.`;
        }
      } catch (cleanupError) {
        cleanupWarning = ` Не удалось очистить новые файлы: ${errorMessage(cleanupError)}.`;
      }
    }
    throw new Error(`${errorMessage(error)}.${cleanupWarning}`);
  }

  const warnings: string[] = [];
  if (restored.missingData) {
    warnings.push(
      `Содержимое ${restored.missingData} вложений отсутствовало в файле; восстановлены только метаданные.`,
    );
  }
  if (dump.settings && isTauri()) {
    try {
      await writeTauriSettings(dump.settings);
    } catch (error) {
      console.error('Не удалось восстановить настройки Tauri', error);
      warnings.push(
        'Данные импортированы, но настройки Tauri обновить не удалось. В IndexedDB они восстановлены.',
      );
    }
  }
  return { missingData: restored.missingData, warnings };
}

export async function importAll(): Promise<boolean> {
  try {
    const text = await openJsonFile();
    if (!text) return false;
    const dump = parseDump(text);
    const missingData = dump.attachments.filter(
      (attachment) => typeof attachment.dataUrl !== 'string' || !attachment.dataUrl,
    ).length;
    const legacyWarning = missingData
      ? `\nСодержимое ${missingData} вложений отсутствует в старом файле: будут восстановлены только их метаданные.`
      : '';
    if (
      !window.confirm(`Импорт заменит текущую базу содержимым файла. Продолжить?${legacyWarning}`)
    ) {
      return false;
    }

    const { warnings } = await applyDump(dump);
    window.alert(
      warnings.length
        ? `Импорт завершён с предупреждениями:\n${warnings.join('\n')}\nПриложение перезагрузится.`
        : 'Импорт завершён. Приложение перезагрузится.',
    );
    window.location.reload();
    return true;
  } catch (error) {
    console.error('Не удалось импортировать базу', error);
    window.alert(`Импорт отменён, база не изменена: ${errorMessage(error)}`);
    return false;
  }
}

/** Восстановление из автоматической копии — тот же путь, что и обычный импорт. */
export async function restoreFromDumpText(text: string, label: string): Promise<boolean> {
  try {
    const dump = parseDump(text);
    if (!window.confirm(`Восстановить базу из копии ${label}? Текущие данные будут заменены.`)) {
      return false;
    }
    const { warnings } = await applyDump(dump);
    window.alert(
      warnings.length
        ? `Копия восстановлена с предупреждениями:\n${warnings.join('\n')}\nПриложение перезагрузится.`
        : 'Копия восстановлена. Приложение перезагрузится.',
    );
    window.location.reload();
    return true;
  } catch (error) {
    console.error('Не удалось восстановить базу из копии', error);
    window.alert(`Восстановление отменено, база не изменена: ${errorMessage(error)}`);
    return false;
  }
}
