// ===== Очередь распознавания текста =====
// Tesseract тяжёлый, поэтому задачи идут строго по одной: карточку за карточкой,
// сколько бы картинок ни загрузили разом. Результат складывается в само вложение
// (ocrText/ocrStatus), поэтому распознаём каждую картинку ровно один раз.
import { db } from '../db';
import type { Attachment } from '../types';
import { useSettingsStore } from '../stores/settingsStore';
import { hasMeaningfulOcrText, isOcrCandidate, normalizeOcrText } from './ocrText';
import { disposeOcrWorker, OCR_LANGS, recognizeAttachment } from './ocr';

let running = false;
let stopped = false;

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

/**
 * Поставить картинку в очередь распознавания.
 * Не-картинки и слишком большие файлы молча пропускаем.
 */
export async function queueOcr(att: Pick<Attachment, 'id' | 'mime' | 'size'>): Promise<void> {
  if (!isOcrCandidate(att)) return;
  if (!useSettingsStore.getState().ocrEnabled) return;
  await db.attachments.update(att.id, { ocrStatus: 'pending', ocrError: undefined });
  void pumpOcr();
}

/** Перезапустить распознавание вложения вручную — даже если авто-режим выключен. */
export async function retryOcr(attId: string): Promise<void> {
  const att = await db.attachments.get(attId);
  if (!att || !isOcrCandidate(att)) return;
  await db.attachments.update(attId, {
    ocrStatus: 'pending',
    ocrError: undefined,
    ocrText: undefined,
  });
  void pumpOcr(true);
}

/** Забыть результат распознавания (текст, статус). */
export async function forgetOcr(attId: string): Promise<void> {
  await db.attachments.update(attId, {
    ocrStatus: undefined,
    ocrText: undefined,
    ocrError: undefined,
    ocrAt: undefined,
  });
}

/** Взять следующую задачу из очереди. */
async function nextPending(): Promise<Attachment | undefined> {
  const items = await db.attachments.where('ocrStatus').equals('pending').toArray();
  return items.sort((a, b) => a.createdAt - b.createdAt)[0];
}

/**
 * Крутит очередь, пока она не опустеет. Параллельные вызовы схлопываются
 * в один проход — второй просто ничего не делает.
 */
export async function pumpOcr(force = false): Promise<void> {
  if (running || stopped) return;
  running = true;
  try {
    for (;;) {
      if (stopped) break;
      if (!force && !useSettingsStore.getState().ocrEnabled) break;
      const att = await nextPending();
      if (!att) break;

      await db.attachments.update(att.id, { ocrStatus: 'running', ocrError: undefined });
      try {
        const raw = await recognizeAttachment(att);
        const text = normalizeOcrText(raw);
        await db.attachments.update(att.id, {
          ocrStatus: 'done',
          ocrText: hasMeaningfulOcrText(text) ? text : '',
          ocrError: undefined,
          ocrAt: Date.now(),
          ocrLangs: OCR_LANGS,
        });
      } catch (e) {
        console.warn('Распознавание текста не удалось', e);
        await db.attachments.update(att.id, {
          ocrStatus: 'failed',
          ocrError: errorMessage(e).slice(0, 300),
        });
      }
      // Даём интерфейсу дорисоваться между картинками
      await new Promise((r) => setTimeout(r, 50));
    }
  } finally {
    running = false;
  }
}

/**
 * Запуск при старте приложения: подбираем то, что осталось с прошлого раза
 * (в том числе «зависшие» в running после закрытия приложения), и крутим очередь.
 */
export function startOcrLoop(): () => void {
  stopped = false;
  void (async () => {
    try {
      const stuck = await db.attachments.where('ocrStatus').equals('running').toArray();
      for (const att of stuck) await db.attachments.update(att.id, { ocrStatus: 'pending' });
    } catch (e) {
      console.warn('Не удалось восстановить очередь распознавания', e);
    }
    void pumpOcr();
  })();
  return () => {
    stopped = true;
    void disposeOcrWorker();
  };
}

/** Сколько картинок ждёт распознавания (для подписи в настройках). */
export async function pendingOcrCount(): Promise<number> {
  return db.attachments.where('ocrStatus').equals('pending').count();
}

/**
 * Поставить в очередь все картинки, которые ещё не распознавали.
 * Нужно для тех, кто добавил картинки до появления этой версии.
 */
export async function queueAllImages(): Promise<number> {
  const all = await db.attachments.toArray();
  let queued = 0;
  for (const att of all) {
    if (!isOcrCandidate(att)) continue;
    if (att.ocrStatus === 'done' || att.ocrStatus === 'pending' || att.ocrStatus === 'running') {
      continue;
    }
    await db.attachments.update(att.id, { ocrStatus: 'pending', ocrError: undefined });
    queued += 1;
  }
  if (queued > 0) void pumpOcr(true);
  return queued;
}
