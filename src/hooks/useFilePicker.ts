import { useCallback } from 'react';
import type { Attachment } from '../types';
import { pickFiles } from '../services/files';

/** Кнопки «Добавить картинку» / «Добавить файл» — системный диалог выбора. */
export function useFilePicker() {
  const pickImages = useCallback(
    (parentId: string, parentType: Attachment['parentType']) => pickFiles(parentId, parentType, true),
    [],
  );
  const pickAnyFiles = useCallback(
    (parentId: string, parentType: Attachment['parentType']) => pickFiles(parentId, parentType, false),
    [],
  );
  return { pickImages, pickAnyFiles };
}
