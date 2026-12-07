// ===== Автоматические резервные копии =====
// Копия — это тот же JSON, что и «Сохранить копию в файл», но он пишется сам
// в папку данных приложения и хранится по кругу (последние N штук).
// Файлы лежат рядом с базой: их можно забрать через «Сохранить копию в файл»
// или через файловый менеджер на десктопе.
import { useSettingsStore } from '../stores/settingsStore';
import { isTauri } from '../utils';
import { embedAttachmentData } from './backupAttachments';
import { snapshotAll } from './storage';

const BACKUP_DIR = 'backups';
const FILE_PREFIX = 'second-brain-';
const CHECK_EVERY_MS = 15 * 60 * 1000;

export interface BackupEntry {
  name: string;
  path: string;
  /** Когда сделана копия */
  createdAt: number;
  size: number;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function backupDir(): Promise<string | null> {
  if (!isTauri()) return null;
  const { appDataDir, join } = await import('@tauri-apps/api/path');
  const { mkdir } = await import('@tauri-apps/plugin-fs');
  const dir = await join(await appDataDir(), BACKUP_DIR);
  await mkdir(dir, { recursive: true }).catch(() => undefined);
  return dir;
}

function stamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}-${pad(date.getMinutes())}`;
}

/** Список копий, новые сверху. */
export async function listBackups(): Promise<BackupEntry[]> {
  const dir = await backupDir();
  if (!dir) return [];
  const { readDir, stat } = await import('@tauri-apps/plugin-fs');
  const { join } = await import('@tauri-apps/api/path');
  let entries: { name: string }[] = [];
  try {
    entries = await readDir(dir);
  } catch {
    return [];
  }
  const out: BackupEntry[] = [];
  for (const entry of entries) {
    if (!entry.name.startsWith(FILE_PREFIX) || !entry.name.endsWith('.json')) continue;
    const path = await join(dir, entry.name);
    try {
      const info = await stat(path);
      out.push({
        name: entry.name,
        path,
        createdAt: info.mtime ? info.mtime.getTime() : 0,
        size: info.size,
      });
    } catch {
      // Файл успели удалить — просто пропускаем
    }
  }
  return out.sort((a, b) => b.createdAt - a.createdAt);
}

/** Делает копию и удаляет лишние по настройке «сколько хранить». */
export async function makeBackup(): Promise<BackupEntry | null> {
  const dir = await backupDir();
  if (!dir) throw new Error('Резервные копии доступны только в приложении');

  const { writeTextFile } = await import('@tauri-apps/plugin-fs');
  const { join } = await import('@tauri-apps/api/path');

  const snapshot = await snapshotAll();
  const dump = { ...snapshot, attachments: await embedAttachmentData(snapshot.attachments) };
  const name = `${FILE_PREFIX}${stamp(new Date())}.json`;
  const path = await join(dir, name);
  const json = JSON.stringify(dump);
  await writeTextFile(path, json);

  const keep = Math.max(1, useSettingsStore.getState().backupKeep);
  await pruneBackups(keep);
  await useSettingsStore.getState().update({ lastBackupAt: Date.now() });

  return { name, path, createdAt: Date.now(), size: json.length };
}

/** Оставляет только `keep` самых свежих копий. */
export async function pruneBackups(keep: number): Promise<void> {
  const backups = await listBackups();
  if (backups.length <= keep) return;
  const { remove } = await import('@tauri-apps/plugin-fs');
  for (const extra of backups.slice(keep)) {
    try {
      await remove(extra.path);
    } catch (error) {
      console.warn('Не удалось удалить старую копию', error);
    }
  }
}

/** Читает копию с диска. */
export async function readBackup(entry: BackupEntry): Promise<string> {
  const { readTextFile } = await import('@tauri-apps/plugin-fs');
  return readTextFile(entry.path);
}

export async function deleteBackup(entry: BackupEntry): Promise<void> {
  const { remove } = await import('@tauri-apps/plugin-fs');
  await remove(entry.path);
}

/** Делает копию, если включено и с последней прошло достаточно времени. */
export async function runAutoBackupIfDue(): Promise<void> {
  const settings = useSettingsStore.getState();
  if (!settings.autoBackup || !isTauri()) return;
  const intervalMs = Math.max(1, settings.backupEveryHours) * 3600 * 1000;
  if (Date.now() - settings.lastBackupAt < intervalMs) return;
  try {
    await makeBackup();
  } catch (error) {
    console.warn('Автоматическая копия не удалась', errorMessage(error));
  }
}

/** Проверка «не пора ли» каждые 15 минут, пока приложение открыто. */
export function startAutoBackupLoop(): () => void {
  if (!isTauri()) return () => undefined;
  const timer = window.setInterval(() => void runAutoBackupIfDue(), CHECK_EVERY_MS);
  return () => window.clearInterval(timer);
}

/** Сколько места занимают все копии. */
export function backupsSize(backups: BackupEntry[]): number {
  return backups.reduce((sum, b) => sum + b.size, 0);
}
