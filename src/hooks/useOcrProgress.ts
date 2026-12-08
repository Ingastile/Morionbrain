import { useEffect, useState } from 'react';
import { onOcrProgress, type OcrProgress } from '../services/ocr';

/** Последний прогресс распознавания. null — сейчас ничего не происходит. */
export function useOcrProgress(): OcrProgress | null {
  const [progress, setProgress] = useState<OcrProgress | null>(null);
  useEffect(() => onOcrProgress(setProgress), []);
  return progress;
}
