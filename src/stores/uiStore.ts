import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';

export type View =
  | 'board'
  | 'inbox'
  | 'tasks'
  | 'calendar'
  | 'files'
  | 'tags'
  | 'search'
  | 'settings'
  | 'more';

interface UiState {
  view: View;
  history: View[];
  editingNoteId: string | null;
  drawingCardId: string | null;
  paletteOpen: boolean;
  aboutOpen: boolean;
  detailsOpen: boolean;
  searchQuery: string;
  isMobile: boolean;

  navigate(view: View): void;
  back(): void;
  openNote(id: string): void;
  closeNote(): void;
  openDrawing(cardId: string): void;
  closeDrawing(): void;
  setPaletteOpen(v: boolean): void;
  setAboutOpen(v: boolean): void;
  setDetailsOpen(v: boolean): void;
  setSearchQuery(q: string): void;
  setMobile(v: boolean): void;
}

export const useUiStore = create<UiState>()(
  immer((set) => ({
    view: 'board',
    history: [],
    editingNoteId: null,
    drawingCardId: null,
    paletteOpen: false,
    aboutOpen: false,
    detailsOpen: false,
    searchQuery: '',
    isMobile: typeof window !== 'undefined' ? window.innerWidth < 768 : false,

    navigate(view) {
      set((st) => {
        if (st.view !== view) st.history.push(st.view);
        st.view = view;
      });
    },
    back() {
      set((st) => {
        const prev = st.history.pop();
        if (prev) st.view = prev;
        else st.view = 'board';
      });
    },
    openNote(id) {
      set((st) => {
        st.editingNoteId = id;
      });
    },
    closeNote() {
      set((st) => {
        st.editingNoteId = null;
      });
    },
    openDrawing(cardId) {
      set((st) => {
        st.drawingCardId = cardId;
      });
    },
    closeDrawing() {
      set((st) => {
        st.drawingCardId = null;
      });
    },
    setPaletteOpen(v) {
      set((st) => {
        st.paletteOpen = v;
      });
    },
    setAboutOpen(v) {
      set((st) => {
        st.aboutOpen = v;
      });
    },
    setDetailsOpen(v) {
      set((st) => {
        st.detailsOpen = v;
      });
    },
    setSearchQuery(q) {
      set((st) => {
        st.searchQuery = q;
      });
    },
    setMobile(v) {
      set((st) => {
        st.isMobile = v;
      });
    },
  })),
);
