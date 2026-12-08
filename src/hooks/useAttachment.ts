import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import type { Attachment } from '../types';
import { attachmentSrc } from '../services/files';

/**
 * Возвращает вложение и src для <img>.
 * Живой запрос: когда распознавание дописывает статус и текст, карточка
 * обновляется сама, без перезагрузки.
 */
export function useAttachment(attachmentId?: string): { att: Attachment | null; src: string } {
  const att = useLiveQuery(
    async () => (attachmentId ? ((await db.attachments.get(attachmentId)) ?? null) : null),
    [attachmentId],
    null,
  );
  const [src, setSrc] = useState('');

  useEffect(() => {
    let cancelled = false;
    if (!att) {
      setSrc('');
      return;
    }
    void attachmentSrc(att).then((s) => {
      if (!cancelled) setSrc(s);
    });
    return () => {
      cancelled = true;
    };
  }, [att]);

  return { att: att ?? null, src };
}
