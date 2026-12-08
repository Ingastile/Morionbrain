// ===== Распознавание текста на картинках (Tesseract.js) =====
// Всё локально: движок и языковые модели лежат внутри приложения
// (public/tesseract и public/tessdata), сеть не нужна.
//
// Один воркер на всё приложение: запуск тяжёлый (ядро ~7 МБ + модели),
// поэтому держим его живым, а задачи выполняем по одной.
import type { Attachment } from '../types';
import { isTauri } from '../utils';
import { normalizeOcrText } from './ocrText';

/** Русский и английский — остальное в MVP не нужно. */
export const OCR_LANGS = 'rus+eng';

export interface OcrProgress {
  /** Сырой статус Tesseract: 'loading tesseract core', 'recognizing text', … */
  status: string;
  /** 0..1 */
  progress: number;
}

const progressListeners = new Set<(p: OcrProgress) => void>();

/** Подписка на прогресс распознавания. Возвращает функцию отписки. */
export function onOcrProgress(cb: (p: OcrProgress) => void): () => void {
  progressListeners.add(cb);
  return () => progressListeners.delete(cb);
}

function emitProgress(p: OcrProgress) {
  for (const cb of progressListeners) cb(p);
}

/** Есть ли в среде всё нужное для распознавания. */
export function ocrSupported(): boolean {
  return typeof WebAssembly === 'object' && typeof Worker !== 'undefined';
}

/** Базовый путь ассетов с учётом base из vite. */
function assetBase(): string {
  const base = import.meta.env.BASE_URL || '/';
  return base.endsWith('/') ? base : `${base}/`;
}

type TessWorker = Awaited<ReturnType<(typeof import('tesseract.js'))['createWorker']>>;

let workerPromise: Promise<TessWorker> | null = null;

async function createOcrWorker(): Promise<TessWorker> {
  const { createWorker } = await import('tesseract.js');
  const { simd } = await import('wasm-feature-detect');
  const base = assetBase();

  // Ядро выбираем сами: в сборку попадают два варианта (с SIMD и без),
  // потому что стандартный выбор tesseract.js умеет только «каталог».
  const simdOk = await simd().catch(() => false);
  const core = `${base}tesseract/${simdOk ? 'tesseract-core-simd-lstm' : 'tesseract-core-lstm'}.wasm.js`;

  return createWorker(OCR_LANGS, 1, {
    workerPath: `${base}tesseract/worker.min.js`,
    corePath: core,
    langPath: `${base}tessdata`,
    cachePath: 'ocr',
    logger: (m: { status: string; progress: number }) => {
      emitProgress({ status: m.status, progress: m.progress });
    },
  });
}

/** Готовый воркер (создаётся при первом обращении). */
async function getWorker(): Promise<TessWorker> {
  if (!ocrSupported())
    throw new Error('В этом окружении нет WebAssembly — распознавание недоступно');
  if (!workerPromise) {
    workerPromise = createOcrWorker().catch((e) => {
      workerPromise = null;
      throw e;
    });
  }
  return workerPromise;
}

/** Выгрузить воркер из памяти (например, после ошибки). */
export async function disposeOcrWorker(): Promise<void> {
  const pending = workerPromise;
  workerPromise = null;
  if (!pending) return;
  try {
    await (await pending).terminate();
  } catch {
    // воркер мог не успеть создаться — это не ошибка
  }
}

/**
 * Разбирает dataURL в Blob сами, без fetch: под CSP Tauri запрос к `data:`
 * из connect-src запрещён, а декодирование base64 никого не спрашивает.
 */
function dataUrlToBlob(dataUrl: string): Blob | null {
  const comma = dataUrl.indexOf(',');
  if (comma < 0) return null;
  const meta = dataUrl.slice(0, comma);
  const payload = dataUrl.slice(comma + 1);
  const mime = /data:([^;,]+)/.exec(meta)?.[1] ?? 'application/octet-stream';
  try {
    if (!/;base64/i.test(meta)) {
      return new Blob([decodeURIComponent(payload)], { type: mime });
    }
    const binary = atob(payload);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

/** Достаёт байты картинки вложения: dataURL в браузере, файл в Tauri. */
export async function attachmentBlob(att: Attachment): Promise<Blob> {
  if (att.dataUrl) {
    const blob = dataUrlToBlob(att.dataUrl);
    if (blob) return blob;
  }
  if (att.path && isTauri()) {
    const { readFile } = await import('@tauri-apps/plugin-fs');
    const bytes = await readFile(att.path);
    return new Blob([bytes as unknown as BlobPart], { type: att.mime || 'image/png' });
  }
  throw new Error('Файл картинки не найден');
}

/**
 * Прочитать текст с картинки. Возвращает уже почищенный текст
 * (может быть пустым, если текста на картинке нет).
 */
export async function recognizeImage(blob: Blob): Promise<string> {
  const worker = await getWorker();
  try {
    const { data } = await worker.recognize(blob);
    return normalizeOcrText(String(data.text ?? ''));
  } catch (e) {
    // Воркер после сбоя лучше пересоздать: у Tesseract это обычное дело
    await disposeOcrWorker();
    throw e;
  }
}

/** Прочитать текст с картинки-вложения. */
export async function recognizeAttachment(att: Attachment): Promise<string> {
  return recognizeImage(await attachmentBlob(att));
}
