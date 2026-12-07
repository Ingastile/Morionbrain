// Горячие клавиши доски — как приятный бонус, а не единственный способ.
// Всё то же самое доступно кнопками в тулбаре и контекстном меню.
// Когда фокус в поле ввода/редакторе — клавиши не перехватываются (кроме Esc).
import { useEffect } from 'react';
import { useCanvasStore } from '../stores/canvasStore';
import { useUiStore } from '../stores/uiStore';

const TYPING_SELECTOR = 'input, textarea, [contenteditable="true"], .ProseMirror';

export function useCanvasShortcuts(active: boolean) {
  useEffect(() => {
    if (!active) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const ui = useUiStore.getState();
      const st = useCanvasStore.getState();

      // Внутри набора текста вмешиваемся только по Esc
      if (target?.closest(TYPING_SELECTOR)) {
        if (e.key === 'Escape' && ui.editingCardId) {
          e.preventDefault();
          ui.stopCardEdit();
        }
        return;
      }

      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      if (key === 'escape') {
        if (ui.editingCardId) ui.stopCardEdit();
        else if (st.linking) st.cancelLink();
        else st.clearSelection();
        return;
      }

      if (mod && key === 'c') {
        e.preventDefault();
        st.copySelection();
        return;
      }
      if (mod && key === 'x') {
        e.preventDefault();
        st.copySelection();
        void st.deleteSelected();
        return;
      }
      if (mod && key === 'v') {
        e.preventDefault();
        void st.paste();
        return;
      }
      if (mod && key === 'd') {
        e.preventDefault();
        st.copySelection();
        void st.paste();
        return;
      }
      if (mod && key === 'a') {
        e.preventDefault();
        st.selectAll();
        return;
      }
      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) void st.redo();
        else void st.undo();
        return;
      }
      if (mod && key === 'y') {
        e.preventDefault();
        void st.redo();
        return;
      }
      if (mod && key === 'f') {
        e.preventDefault();
        ui.setPaletteOpen(true);
        return;
      }
      if ((key === 'delete' || key === 'backspace') && st.selectedIds.length > 0) {
        e.preventDefault();
        void st.deleteSelected();
        return;
      }
      // Enter по выбранной заметке — сразу писать
      if (key === 'enter' && st.selectedIds.length === 1) {
        const card = st.cards.find((c) => c.id === st.selectedIds[0]);
        if (card?.type === 'note') {
          e.preventDefault();
          ui.startCardEdit(card.id);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active]);
}
