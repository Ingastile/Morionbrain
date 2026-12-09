// ===== Файлы и вложения =====
// Tauri: файлы пишутся в appDataDir/attachments/ через plugin-fs,
// в IndexedDB остаются только метаданные и путь.
// Браузерный dev-режим: dataURL прямо в IndexedDB.
import type { Attachment } from '../types';
import { db } from '../db';
import { blobToDataUrl, isTauri, uid } from '../utils';
import { queueOcr } from './ocrQueue';

async function attachmentsDir(): Promise<string | null> {
  if (!isTauri()) return null;
  const { appDataDir, join } = await import('@tauri-apps/api/path');
  const { mkdir } = await import('@tauri-apps/plugin-fs');
  const dir = await join(await appDataDir(), 'attachments');
  await mkdir(dir, { recursive: true }).catch(() => undefined);
  return dir;
}

/** Выбрать файл(ы) системным диалогом и сохранить как вложение. */
export async function pickFiles(
  parentId: string,
  parentType: Attachment['parentType'],
  imagesOnly: boolean,
): Promise<Attachment[]> {
  if (isTauri()) {
    const { open } = await import('@tauri-apps/plugin-dialog');
    const { readFile } = await import('@tauri-apps/plugin-fs');
    const { join } = await import('@tauri-apps/api/path');
    const selected = await open({
      multiple: true,
      filters: imagesOnly
        ? [{ name: 'Изображения', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'] }]
        : undefined,
    });
    if (!selected) return [];
    const paths = (Array.isArray(selected) ? selected : [selected]).filter(
      (p): p is string => typeof p === 'string',
    );
    const dir = await attachmentsDir();
    const out: Attachment[] = [];
    for (const p of paths) {
      const bytes = await readFile(p);
      const fileName = p.split(/[\\/]/).pop() ?? 'file';
      const mime = guessMime(fileName);
      const storedName = `${uid()}-${fileName}`;
      let path: string | undefined;
      let dataUrl: string | undefined;
      if (dir) {
        const dest = await join(dir, storedName);
        const { writeFile } = await import('@tauri-apps/plugin-fs');
        await writeFile(dest, bytes);
        path = dest;
      } else {
        dataUrl = blobFromBytes(bytes, mime);
      }
      const att: Attachment = {
        id: uid(),
        parentId,
        parentType,
        fileName,
        mime,
        size: bytes.byteLength,
        path,
        dataUrl,
        createdAt: Date.now(),
      };
      await db.attachments.add(att);
      // Картинки сразу уходят в очередь распознавания текста
      void queueOcr(att);
      out.push(att);
    }
    return out;
  }
  // Браузерный fallback
  return pickFilesBrowser(parentId, parentType, imagesOnly);
}

function guessMime(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  const map: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    webp: 'image/webp',
    svg: 'image/svg+xml',
    pdf: 'application/pdf',
    txt: 'text/plain',
    md: 'text/markdown',
    json: 'application/json',
    zip: 'application/zip',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  };
  return map[ext] ?? 'application/octet-stream';
}

function blobFromBytes(bytes: Uint8Array, mime: string): string {
  const blob = new Blob([bytes as unknown as BlobPart], { type: mime });
  // Синхронно dataURL не получить — сохраняем позже. Здесь возвращаем пустую строку
  // и заполняем dataUrl асинхронно в вызывающем коде не требуется:
  // для Tauri-пути это не используется, для браузера — отдельная ветка ниже.
  void blob;
  return '';
}

function pickFilesBrowser(
  parentId: string,
  parentType: Attachment['parentType'],
  imagesOnly: boolean,
): Promise<Attachment[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    if (imagesOnly) input.accept = 'image/*';
    input.addEventListener('cancel', () => resolve([]), { once: true });
    input.onchange = async () => {
      const files = Array.from(input.files ?? []);
      const out: Attachment[] = [];
      for (const f of files) {
        const dataUrl = await blobToDataUrl(f);
        const att: Attachment = {
          id: uid(),
          parentId,
          parentType,
          fileName: f.name,
          mime: f.type || 'application/octet-stream',
          size: f.size,
          dataUrl,
          createdAt: Date.now(),
        };
        await db.attachments.add(att);
        void queueOcr(att);
        out.push(att);
      }
      resolve(out);
    };
    input.click();
  });
}

/** Сохранить произвольный Blob как вложение (например, PNG рисунка). */
export async function storeBlob(
  blob: Blob,
  fileName: string,
  parentId: string,
  parentType: Attachment['parentType'],
): Promise<Attachment> {
  const att: Attachment = {
    id: uid(),
    parentId,
    parentType,
    fileName,
    mime: blob.type || 'application/octet-stream',
    size: blob.size,
    createdAt: Date.now(),
  };
  const dir = await attachmentsDir();
  if (dir && isTauri()) {
    const { join } = await import('@tauri-apps/api/path');
    const { writeFile } = await import('@tauri-apps/plugin-fs');
    const buf = new Uint8Array(await blob.arrayBuffer());
    const dest = await join(dir, `${uid()}-${fileName}`);
    await writeFile(dest, buf);
    att.path = dest;
  } else {
    att.dataUrl = await blobToDataUrl(blob);
  }
  await db.attachments.add(att);
  void queueOcr(att);
  return att;
}

/** Источник для <img>: asset-протокол Tauri либо dataURL. */
export async function attachmentSrc(att: Attachment): Promise<string> {
  if (att.path && isTauri()) {
    const { convertFileSrc } = await import('@tauri-apps/api/core');
    return convertFileSrc(att.path);
  }
  return att.dataUrl ?? '';
}

/** Открыть файл вложения. В Tauri — скачивание копии через диалог сохранения. */
export async function openAttachment(att: Attachment): Promise<void> {
  if (isTauri() && att.path) {
    const { save } = await import('@tauri-apps/plugin-dialog');
    const { readFile, writeFile } = await import('@tauri-apps/plugin-fs');
    const dest = await save({ defaultPath: att.fileName });
    if (!dest) return;
    const bytes = await readFile(att.path);
    await writeFile(dest, bytes);
    return;
  }
  if (att.dataUrl) {
    const a = document.createElement('a');
    a.href = att.dataUrl;
    a.download = att.fileName;
    a.click();
  }
}

/** Диалог сохранения JSON (или скачивание в браузере). */
export async function saveJsonFile(fileName: string, json: string): Promise<boolean> {
  if (isTauri()) {
    const { save } = await import('@tauri-apps/plugin-dialog');
    const { writeTextFile } = await import('@tauri-apps/plugin-fs');
    const dest = await save({
      defaultPath: fileName,
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (!dest) return false;
    await writeTextFile(dest, json);
    return true;
  }
  const a = document.createElement('a');
  a.href = 'data:application/json;charset=utf-8,' + encodeURIComponent(json);
  a.download = fileName;
  a.click();
  return true;
}

/** Диалог сохранения HTML (или скачивание в браузере). */
export async function saveHtmlFile(fileName: string, html: string): Promise<boolean> {
  if (isTauri()) {
    const { save } = await import('@tauri-apps/plugin-dialog');
    const { writeTextFile } = await import('@tauri-apps/plugin-fs');
    const dest = await save({
      defaultPath: fileName,
      filters: [{ name: 'HTML', extensions: ['html'] }],
    });
    if (!dest) return false;
    await writeTextFile(dest, html);
    return true;
  }
  const a = document.createElement('a');
  a.href = 'data:text/html;charset=utf-8,' + encodeURIComponent(html);
  a.download = fileName;
  a.click();
  return true;
}

/** Диалог открытия JSON (или <input type=file> в браузере). */
export async function openJsonFile(): Promise<string | null> {
  if (isTauri()) {
    const { open } = await import('@tauri-apps/plugin-dialog');
    const { readTextFile } = await import('@tauri-apps/plugin-fs');
    const p = await open({ filters: [{ name: 'JSON', extensions: ['json'] }] });
    if (!p || typeof p !== 'string') return null;
    return readTextFile(p);
  }
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.addEventListener('cancel', () => resolve(null), { once: true });
    input.onchange = async () => {
      const f = input.files?.[0];
      resolve(f ? await f.text() : null);
    };
    input.click();
  });
}
