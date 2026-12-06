import { useEffect, useState } from 'react';
import { db } from '../db';
import type { Attachment } from '../types';
import { attachmentSrc } from '../services/files';

/** Возвращает вложение и src для <img>. */
export function useAttachment(attachmentId?: string): { att: Attachment | null; src: string } {
  const [att, setAtt] = useState<Attachment | null>(null);
  const [src, setSrc] = useState('');

  useEffect(() => {
    let cancelled = false;
    if (!attachmentId) {
      setAtt(null);
      setSrc('');
      return;
    }
    void db.attachments.get(attachmentId).then(async (a) => {
      if (cancelled || !a) return;
      setAtt(a);
      setSrc(await attachmentSrc(a));
    });
    return () => {
      cancelled = true;
    };
  }, [attachmentId]);

  return { att, src };
}
