import type { Attachment, Note } from '../types';
import { blobToDataUrl, dataUrlToBlob, isTauri, uid } from '../utils';

export interface RestoredAttachments {
  attachments: Attachment[];
  sources: Map<string, string>;
  missingData: number;
  writtenPaths: string[];
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function embedAttachmentData(
  attachments: Attachment[],
  options: { tolerant?: boolean } = {},
): Promise<Attachment[]> {
  const readFile = isTauri() ? (await import('@tauri-apps/plugin-fs')).readFile : null;
  const out: Attachment[] = [];

  for (const att of attachments) {
    if (typeof att.dataUrl === 'string' && att.dataUrl) {
      out.push({ ...att });
      continue;
    }
    if (!readFile || !att.path) {
      throw new Error(`Содержимое вложения «${att.fileName}» отсутствует.`);
    }
    try {
      const bytes = await readFile(att.path);
      const blob = new Blob([bytes as unknown as BlobPart], {
        type: att.mime || 'application/octet-stream',
      });
      out.push({ ...att, dataUrl: await blobToDataUrl(blob) });
    } catch (error) {
      // Для снимка доски отсутствующая картинка не повод отменять весь экспорт
      if (options.tolerant) {
        out.push({ ...att });
        continue;
      }
      throw new Error(`Не удалось прочитать вложение «${att.fileName}»: ${errorMessage(error)}`);
    }
  }
  return out;
}

function storedFileName(fileName: string): string {
  const baseName = fileName.split(/[\\/]/).pop() ?? '';
  const extension = /^\.[A-Za-z0-9]{1,10}$/.exec(baseName.slice(baseName.lastIndexOf('.')));
  return `${uid()}${extension?.[0].toLowerCase() ?? ''}`;
}

async function decodeAttachment(att: Attachment): Promise<Uint8Array> {
  try {
    return new Uint8Array(await dataUrlToBlob(att.dataUrl!).arrayBuffer());
  } catch (error) {
    throw new Error(`Не удалось декодировать вложение «${att.fileName}»: ${errorMessage(error)}`);
  }
}

async function removeFiles(paths: string[]): Promise<number> {
  if (!paths.length || !isTauri()) return 0;
  const { remove } = await import('@tauri-apps/plugin-fs');
  let failed = 0;
  for (const path of paths) {
    try {
      await remove(path);
    } catch {
      failed += 1;
    }
  }
  return failed;
}

export async function cleanupRestoredAttachments(writtenPaths: string[]): Promise<number> {
  return removeFiles(writtenPaths);
}

export async function restoreAttachments(attachments: Attachment[]): Promise<RestoredAttachments> {
  const tauri = isTauri();
  const fs = tauri ? await import('@tauri-apps/plugin-fs') : null;
  const pathApi = tauri ? await import('@tauri-apps/api/path') : null;
  const core = tauri ? await import('@tauri-apps/api/core') : null;
  const prepared: Array<{ source: Attachment; bytes?: Uint8Array }> = [];

  for (const source of attachments) {
    const hasData = typeof source.dataUrl === 'string' && source.dataUrl.length > 0;
    prepared.push({
      source,
      bytes: tauri && hasData ? await decodeAttachment(source) : undefined,
    });
  }

  const restored: Attachment[] = [];
  const sources = new Map<string, string>();
  const writtenPaths: string[] = [];
  let missingData = 0;

  try {
    let dir: string | null = null;
    if (tauri && prepared.some((item) => item.bytes)) {
      dir = await pathApi!.join(await pathApi!.appDataDir(), 'attachments');
      await fs!.mkdir(dir, { recursive: true });
    }

    for (const { source, bytes } of prepared) {
      const oldPath = source.path;
      const next = { ...source };
      delete next.path;

      if (typeof source.dataUrl !== 'string' || !source.dataUrl) {
        delete next.dataUrl;
        restored.push(next);
        missingData += 1;
        continue;
      }

      let newSource: string;
      if (tauri) {
        const dest = await pathApi!.join(dir!, storedFileName(source.fileName));
        writtenPaths.push(dest);
        await fs!.writeFile(dest, bytes!);
        delete next.dataUrl;
        next.path = dest;
        next.size = bytes!.byteLength;
        newSource = core!.convertFileSrc(dest);
      } else {
        newSource = source.dataUrl;
      }

      restored.push(next);
      sources.set(source.id, newSource);
      if (oldPath) sources.set(oldPath, newSource);
    }
  } catch (error) {
    const cleanupFailed = await removeFiles(writtenPaths);
    const cleanupMessage = cleanupFailed
      ? ` Не удалось удалить ${cleanupFailed} новых файлов после сбоя.`
      : '';
    throw new Error(`${errorMessage(error)}${cleanupMessage}`);
  }

  return { attachments: restored, sources, missingData, writtenPaths };
}

function attachmentSource(src: string, sources: ReadonlyMap<string, string>): string | null {
  if (!/^(?:asset:|https?:\/\/asset\.localhost\/)/i.test(src)) return null;
  try {
    const url = new URL(src);
    const isAssetHost =
      (url.protocol === 'asset:' && (!url.hostname || url.hostname === 'localhost')) ||
      ((url.protocol === 'http:' || url.protocol === 'https:') &&
        url.hostname === 'asset.localhost');
    if (!isAssetHost) return null;

    const key = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
    return sources.get(key) ?? sources.get(`/${key}`) ?? null;
  } catch {
    return null;
  }
}

function rewriteHtml(html: string, sources: ReadonlyMap<string, string>): string {
  if (!sources.size || !/(?:asset:|asset\.localhost)/i.test(html)) return html;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  let changed = false;

  for (const element of doc.querySelectorAll('[src], [href]')) {
    for (const attribute of ['src', 'href'] as const) {
      const current = element.getAttribute(attribute);
      if (!current) continue;
      const replacement = attachmentSource(current, sources);
      if (replacement) {
        element.setAttribute(attribute, replacement);
        changed = true;
      }
    }
  }
  return changed ? doc.body.innerHTML : html;
}

export function rewriteNoteAttachmentSources(
  notes: Note[],
  sources: ReadonlyMap<string, string>,
): Note[] {
  return notes.map((note) => ({
    ...note,
    html: typeof note.html === 'string' ? rewriteHtml(note.html, sources) : note.html,
  }));
}
