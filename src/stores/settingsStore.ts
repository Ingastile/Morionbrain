import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { DEFAULT_SETTINGS, type Settings } from '../types';
import { db } from '../db';
import { isTauri } from '../utils';

const STORE_FILE = 'settings.json';
const KEY = 'app';

async function readSettings(): Promise<Settings> {
  if (isTauri()) {
    try {
      const { load } = await import('@tauri-apps/plugin-store');
      const store = await load(STORE_FILE, { autoSave: true, defaults: {} });
      const v = (await store.get<Settings>(KEY)) ?? null;
      if (v) return { ...DEFAULT_SETTINGS, ...v };
    } catch (e) {
      console.warn('plugin-store недоступен, читаю из IndexedDB', e);
    }
  }
  const row = await db.kv.get(KEY);
  return { ...DEFAULT_SETTINGS, ...((row?.value as Partial<Settings>) ?? {}) };
}

async function writeSettings(s: Settings): Promise<void> {
  await db.kv.put({ key: KEY, value: s });
  if (isTauri()) {
    try {
      const { load } = await import('@tauri-apps/plugin-store');
      const store = await load(STORE_FILE, { autoSave: true, defaults: {} });
      await store.set(KEY, s);
      await store.save();
    } catch (e) {
      console.warn('plugin-store недоступен', e);
    }
  }
}

let settingsWriteQueue: Promise<void> = Promise.resolve();
let settingsRevision = 0;

function enqueueSettingsWrite(s: Settings): Promise<void> {
  const revision = ++settingsRevision;
  settingsWriteQueue = settingsWriteQueue.then(async () => {
    if (revision !== settingsRevision) return;
    try {
      await writeSettings(s);
    } catch (e) {
      console.warn('Не удалось сохранить настройки', e);
    }
  });
  return settingsWriteQueue;
}

interface SettingsState extends Settings {
  loaded: boolean;
  load(): Promise<void>;
  update(patch: Partial<Settings>): Promise<void>;
}

export const useSettingsStore = create<SettingsState>()(
  immer((set, get) => ({
    ...DEFAULT_SETTINGS,
    loaded: false,
    async load() {
      const s = await readSettings();
      set((st) => {
        Object.assign(st, s, { loaded: true });
      });
    },
    async update(patch) {
      set((st) => {
        Object.assign(st, patch);
      });
      const s = get();
      await enqueueSettingsWrite({
        userName: s.userName,
        userAvatar: s.userAvatar,
        userStatus: s.userStatus,
        userBio: s.userBio,
        feedOpenForFriends: s.feedOpenForFriends,
        theme: s.theme,
        weekStart: s.weekStart,
        remindMinutes: s.remindMinutes,
        onboarded: s.onboarded,
        fontScale: s.fontScale,
        boardBackground: s.boardBackground,
        gridSize: s.gridSize,
        snapToGrid: s.snapToGrid,
        defaultEdgeStyle: s.defaultEdgeStyle,
        stylusPressure: s.stylusPressure,
        stylusSmoothing: s.stylusSmoothing,
        notifyType: s.notifyType,
        telegramEnabled: s.telegramEnabled,
        ocrEnabled: s.ocrEnabled,
        autoBackup: s.autoBackup,
        backupEveryHours: s.backupEveryHours,
        backupKeep: s.backupKeep,
        lastBackupAt: s.lastBackupAt,
      });
    },
  })),
);
