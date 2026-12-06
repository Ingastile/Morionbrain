// Модалка рисования на tldraw. Сохранение — кнопкой «Сохранить рисунок»:
// снапшот уходит в IndexedDB, PNG-превью — на карточку доски.
import { useEffect, useRef, useState } from 'react';
import {
  Tldraw,
  getSnapshot,
  loadSnapshot,
  exportToBlob,
  DefaultDashStyle,
  DefaultSizeStyle,
  type Editor,
  type TLDefaultDashStyle,
  type TLDefaultSizeStyle,
} from 'tldraw';
import 'tldraw/tldraw.css';
import { Save } from 'lucide-react';
import { Modal } from './ui';
import { useUiStore } from '../stores/uiStore';
import { useCanvasStore } from '../stores/canvasStore';
import { db } from '../db';
import { blobToDataUrl } from '../utils';
import { useLiveQuery } from 'dexie-react-hooks';

type BrushId = 'pen' | 'pencil' | 'liner' | 'marker' | 'watercolor' | 'highlighter';

type BrushDefinition = {
  id: BrushId;
  label: string;
  hint: string;
  tool: 'draw' | 'highlight';
  dash: TLDefaultDashStyle;
  size: TLDefaultSizeStyle;
  opacity: number;
  previewWidth: number;
  previewOpacity: number;
  previewDash?: string;
};

const BRUSHES: BrushDefinition[] = [
  {
    id: 'pen',
    label: 'Перо',
    hint: 'Плавная линия, толщина которой зависит от нажима.',
    tool: 'draw',
    dash: 'draw',
    size: 'm',
    opacity: 1,
    previewWidth: 2.5,
    previewOpacity: 1,
  },
  {
    id: 'pencil',
    label: 'Карандаш',
    hint: 'Тонкая полупрозрачная линия с естественным нажимом.',
    tool: 'draw',
    dash: 'draw',
    size: 's',
    opacity: 0.65,
    previewWidth: 1.5,
    previewOpacity: 0.65,
    previewDash: '1 0.7',
  },
  {
    id: 'liner',
    label: 'Линер',
    hint: 'Ровная чёткая линия без изменения толщины.',
    tool: 'draw',
    dash: 'solid',
    size: 's',
    opacity: 1,
    previewWidth: 1.8,
    previewOpacity: 1,
  },
  {
    id: 'marker',
    label: 'Маркер',
    hint: 'Широкая полупрозрачная линия с ровным краем.',
    tool: 'draw',
    dash: 'solid',
    size: 'xl',
    opacity: 0.82,
    previewWidth: 6,
    previewOpacity: 0.82,
  },
  {
    id: 'watercolor',
    label: 'Акварель',
    hint: 'Широкий прозрачный мазок; слои можно накладывать друг на друга.',
    tool: 'draw',
    dash: 'draw',
    size: 'xl',
    opacity: 0.3,
    previewWidth: 8,
    previewOpacity: 0.3,
  },
  {
    id: 'highlighter',
    label: 'Выделитель',
    hint: 'Полупрозрачная подсветка для важных мест на рисунке.',
    tool: 'highlight',
    dash: 'draw',
    size: 'l',
    opacity: 1,
    previewWidth: 7,
    previewOpacity: 0.35,
  },
];

function getBrush(id: BrushId) {
  return BRUSHES.find((brush) => brush.id === id) ?? BRUSHES[0];
}

function applyBrush(editor: Editor, brush: BrushDefinition) {
  editor.setCurrentTool(brush.tool);
  editor.setStyleForNextShapes(DefaultSizeStyle, brush.size);
  editor.setOpacityForNextShapes(brush.opacity);
  if (brush.tool === 'draw') {
    editor.setStyleForNextShapes(DefaultDashStyle, brush.dash);
  }
}

function BrushPreview({ brush }: { brush: BrushDefinition }) {
  const path = 'M 3 15 C 8 5, 13 18, 20 9 S 28 3, 33 5';
  return (
    <svg viewBox="0 0 36 20" className="h-5 w-9 shrink-0" aria-hidden="true">
      {brush.id === 'watercolor' && (
        <path
          d={path}
          fill="none"
          stroke="currentColor"
          strokeWidth="12"
          strokeOpacity="0.12"
          strokeLinecap="round"
        />
      )}
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth={brush.previewWidth}
        strokeOpacity={brush.previewOpacity}
        strokeDasharray={brush.previewDash}
        strokeLinecap={brush.id === 'marker' || brush.id === 'highlighter' ? 'butt' : 'round'}
      />
    </svg>
  );
}

export function DrawingModal() {
  const drawingCardId = useUiStore((s) => s.drawingCardId);
  const closeDrawing = useUiStore((s) => s.closeDrawing);
  if (!drawingCardId) return null;
  return <DrawingInner key={drawingCardId} cardId={drawingCardId} onClose={closeDrawing} />;
}

function DrawingInner({ cardId, onClose }: { cardId: string; onClose: () => void }) {
  const card = useCanvasStore((s) => s.cards.find((c) => c.id === cardId));
  const drawing = useLiveQuery(
    () => (card?.drawingId ? db.drawings.get(card.drawingId) : undefined),
    [card?.drawingId],
  );
  const editorRef = useRef<Editor | null>(null);
  const unlistenRef = useRef<(() => void) | null>(null);
  const mountedRef = useRef(false);
  const savingRef = useRef(false);
  const dirtyRef = useRef(false);
  const changesDuringSaveRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [brushId, setBrushId] = useState<BrushId>('pen');
  const selectedBrush = getBrush(brushId);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      unlistenRef.current?.();
      unlistenRef.current = null;
      editorRef.current = null;
    };
  }, []);

  const chooseBrush = (id: BrushId) => {
    if (savingRef.current) return;
    const brush = getBrush(id);
    setBrushId(id);
    if (editorRef.current) applyBrush(editorRef.current, brush);
  };

  const requestClose = () => {
    if (savingRef.current) return;
    if (
      dirtyRef.current &&
      !window.confirm('В рисунке есть несохранённые изменения. Закрыть без сохранения?')
    ) {
      return;
    }
    onClose();
  };

  const save = async () => {
    const editor = editorRef.current;
    const drawingId = card?.drawingId;
    if (!editor || !drawingId || savingRef.current) return;

    const wasReadonly = editor.getIsReadonly();
    savingRef.current = true;
    changesDuringSaveRef.current = false;
    setSaving(true);
    editor.updateInstanceState({ isReadonly: true });

    try {
      const snapshot = getSnapshot(editor.store);
      const ids = [...editor.getCurrentPageShapeIds()];
      let png = '';
      if (ids.length > 0) {
        const blob = await exportToBlob({
          editor,
          ids,
          format: 'png',
          opts: { background: true, padding: 24, scale: 1, pixelRatio: 2 },
        });
        png = await blobToDataUrl(blob);
      }
      await db.drawings.update(drawingId, { snapshot, png, updatedAt: Date.now() });

      const hasChangesDuringSave = changesDuringSaveRef.current;
      dirtyRef.current = hasChangesDuringSave;
      setDirty(hasChangesDuringSave);
      if (
        !hasChangesDuringSave &&
        mountedRef.current &&
        useUiStore.getState().drawingCardId === cardId
      ) {
        onClose();
      }
    } catch (e) {
      console.error('Не удалось сохранить рисунок', e);
      window.alert('Не удалось сохранить рисунок. Попробуйте ещё раз.');
    } finally {
      if (mountedRef.current) {
        savingRef.current = false;
        setSaving(false);
        editor.updateInstanceState({ isReadonly: wasReadonly });
      }
    }
  };

  return (
    <Modal title="Рисунок от руки" onClose={requestClose} wide>
      <div className="flex flex-col h-full">
        <div className="border-b border-app">
          <div className="flex flex-wrap items-center gap-2 px-3 pt-2 pb-1">
            <button
              type="button"
              className="btn-primary"
              title="Сохранить рисунок на карточку"
              disabled={saving}
              onClick={() => void save()}
            >
              <Save size={15} /> {saving ? 'Сохранение…' : 'Сохранить рисунок'}
            </button>
            <span className="min-w-0 flex-1 text-xs text-dim">
              {selectedBrush.hint} Мышь и касание тоже поддерживаются.
            </span>
            <span className="shrink-0 text-xs text-dim" role="status" aria-live="polite">
              {saving
                ? 'Сохранение…'
                : dirty
                  ? 'Есть несохранённые изменения'
                  : 'Нет несохранённых изменений'}
            </span>
          </div>
          <div
            className="flex gap-1.5 overflow-x-auto px-3 pb-2"
            role="group"
            aria-label="Выбор кисти"
          >
            {BRUSHES.map((brush) => (
              <button
                key={brush.id}
                type="button"
                title={brush.hint}
                aria-label={brush.label}
                aria-pressed={brush.id === brushId}
                disabled={saving}
                onClick={() => chooseBrush(brush.id)}
                className={`flex min-w-[82px] flex-col items-center gap-0.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  brush.id === brushId
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-app text-dim hover:bg-soft hover:text-app'
                }`}
              >
                <BrushPreview brush={brush} />
                <span>{brush.label}</span>
              </button>
            ))}
          </div>
        </div>
        <div
          className={`relative flex-1 min-h-[50vh] ${saving ? 'pointer-events-none' : ''}`}
          aria-busy={saving}
        >
          {drawing !== undefined && (
            <Tldraw
              inferDarkMode
              onMount={(editor) => {
                editorRef.current = editor;
                unlistenRef.current?.();
                dirtyRef.current = false;
                setDirty(false);
                applyBrush(editor, selectedBrush);
                if (drawing?.snapshot) {
                  try {
                    loadSnapshot(editor.store, drawing.snapshot as ReturnType<typeof getSnapshot>);
                  } catch (e) {
                    console.warn('Снапшот рисунка повреждён, открываю пустой холст', e);
                  }
                }
                unlistenRef.current = editor.store.listen(
                  () => {
                    if (savingRef.current) changesDuringSaveRef.current = true;
                    dirtyRef.current = true;
                    setDirty(true);
                  },
                  { source: 'user', scope: 'document' },
                );
              }}
            />
          )}
        </div>
      </div>
    </Modal>
  );
}
