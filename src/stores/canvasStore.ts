import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type { CardNode, CardEdge, CardType, Drawing } from '../types';
import { db } from '../db';
import { useSettingsStore } from './settingsStore';
import { uid } from '../utils';

interface Snapshot {
  cards: CardNode[];
  edges: CardEdge[];
}

interface Clipboard {
  cards: CardNode[];
  edges: CardEdge[];
}

const DEFAULT_SIZE: Record<CardType, { width: number; height: number }> = {
  note: { width: 260, height: 160 },
  task: { width: 260, height: 190 },
  image: { width: 280, height: 220 },
  file: { width: 240, height: 110 },
  drawing: { width: 320, height: 240 },
  group: { width: 420, height: 320 },
};

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

let latestLoadRequestId = 0;

interface CanvasState {
  boardId: string | null;
  cards: CardNode[];
  edges: CardEdge[];
  selectedIds: string[];
  linking: boolean;
  linkSource: string | null;
  selectMode: boolean;
  clipboard: Clipboard | null;
  past: Snapshot[];
  future: Snapshot[];

  loadBoard(boardId: string): Promise<void>;
  /** Сохранить снимок перед изменением (для undo) */
  snapshot(): void;
  undo(): Promise<void>;
  redo(): Promise<void>;

  addCard(
    type: CardType,
    pos: { x: number; y: number },
    extra?: Partial<CardNode>,
  ): Promise<CardNode>;
  moveCardLive(id: string, x: number, y: number): void;
  commitCard(id: string): Promise<void>;
  updateCard(id: string, patch: Partial<CardNode>, withUndo?: boolean): Promise<void>;
  deleteCards(ids: string[]): Promise<void>;
  deleteSelected(): Promise<void>;

  addEdgeCard(source: string, target: string): Promise<void>;
  updateEdge(id: string, patch: Partial<CardEdge>): Promise<void>;
  deleteEdge(id: string): Promise<void>;

  setSelection(ids: string[]): void;
  selectOne(id: string, additive?: boolean): void;
  selectAll(): void;
  clearSelection(): void;
  copySelection(): void;
  paste(): Promise<void>;
  duplicateCard(id: string): Promise<void>;
  bringToFront(id: string): Promise<void>;
  sendToBack(id: string): Promise<void>;

  startLink(fromId?: string): void;
  cancelLink(): void;
  /** Клик по карточке в режиме связывания. Возвращает true, если связь создана. */
  clickForLink(id: string): Promise<boolean>;
  toggleSelectMode(): void;
}

async function persistBoard(boardId: string, snap: Snapshot): Promise<void> {
  await db.transaction('rw', [db.cards, db.edges], async () => {
    await db.cards.where('boardId').equals(boardId).delete();
    await db.edges.where('boardId').equals(boardId).delete();
    if (snap.cards.length) await db.cards.bulkAdd(clone(snap.cards));
    if (snap.edges.length) await db.edges.bulkAdd(clone(snap.edges));
  });
}

export const useCanvasStore = create<CanvasState>()(
  immer((set, get) => ({
    boardId: null,
    cards: [],
    edges: [],
    selectedIds: [],
    linking: false,
    linkSource: null,
    selectMode: false,
    clipboard: null,
    past: [],
    future: [],

    async loadBoard(boardId) {
      const previousBoardId = get().boardId;
      const requestId = ++latestLoadRequestId;
      const [cards, edges] = await db.transaction('r', [db.cards, db.edges], () =>
        Promise.all([
          db.cards.where('boardId').equals(boardId).toArray(),
          db.edges.where('boardId').equals(boardId).toArray(),
        ]),
      );
      const currentBoardId = get().boardId;
      if (
        requestId !== latestLoadRequestId ||
        (currentBoardId !== previousBoardId && currentBoardId !== boardId)
      ) {
        return;
      }
      set((st) => {
        st.boardId = boardId;
        st.cards = cards;
        st.edges = edges;
        st.selectedIds = [];
        st.linking = false;
        st.linkSource = null;
        st.past = [];
        st.future = [];
      });
    },

    snapshot() {
      set((st) => {
        st.past.push({ cards: clone(st.cards), edges: clone(st.edges) });
        if (st.past.length > 60) st.past.shift();
        st.future = [];
      });
    },

    async undo() {
      const { past, boardId } = get();
      if (!boardId || past.length === 0) return;
      const prev = past[past.length - 1];
      set((st) => {
        st.future.push({ cards: clone(st.cards), edges: clone(st.edges) });
        st.past.pop();
        st.cards = clone(prev.cards);
        st.edges = clone(prev.edges);
        st.selectedIds = [];
      });
      await persistBoard(boardId, prev);
    },

    async redo() {
      const { future, boardId } = get();
      if (!boardId || future.length === 0) return;
      const next = future[future.length - 1];
      set((st) => {
        st.past.push({ cards: clone(st.cards), edges: clone(st.edges) });
        st.future.pop();
        st.cards = clone(next.cards);
        st.edges = clone(next.edges);
        st.selectedIds = [];
      });
      await persistBoard(boardId, next);
    },

    async addCard(type, pos, extra = {}) {
      const boardId = get().boardId;
      get().snapshot();
      const size = DEFAULT_SIZE[type];
      const card: CardNode = {
        id: uid(),
        boardId: boardId ?? '',
        type,
        x: pos.x - size.width / 2,
        y: pos.y - size.height / 2,
        width: size.width,
        height: size.height,
        z: type === 'group' ? -1 : get().cards.length,
        ...extra,
      };
      await db.cards.add(clone(card));
      if (get().boardId !== boardId) return card;
      set((st) => {
        st.cards.push(card);
        st.selectedIds = [card.id];
      });
      return card;
    },

    moveCardLive(id, x, y) {
      set((st) => {
        const c = st.cards.find((k) => k.id === id);
        if (c) {
          c.x = x;
          c.y = y;
        }
      });
    },

    async commitCard(id) {
      const c = get().cards.find((k) => k.id === id);
      if (c) await db.cards.put(clone(c));
    },

    async updateCard(id, patch, withUndo = true) {
      if (withUndo) get().snapshot();
      await db.cards.update(id, patch);
      set((st) => {
        const c = st.cards.find((k) => k.id === id);
        if (c) Object.assign(c, patch);
      });
    },

    async deleteCards(ids) {
      if (ids.length === 0) return;
      get().snapshot();
      const edgeIds = get()
        .edges.filter((e) => ids.includes(e.source) || ids.includes(e.target))
        .map((e) => e.id);
      await db.transaction('rw', [db.cards, db.edges], async () => {
        await db.cards.bulkDelete(ids);
        if (edgeIds.length) await db.edges.bulkDelete(edgeIds);
      });
      set((st) => {
        st.cards = st.cards.filter((c) => !ids.includes(c.id));
        st.edges = st.edges.filter((e) => !edgeIds.includes(e.id));
        st.selectedIds = [];
      });
    },

    async deleteSelected() {
      await get().deleteCards([...get().selectedIds]);
    },

    async addEdgeCard(source, target) {
      if (source === target) return;
      const boardId = get().boardId;
      const exists = get().edges.some((e) => e.source === source && e.target === target);
      if (exists) return;
      get().snapshot();
      const style = useSettingsStore.getState().defaultEdgeStyle;
      const edge: CardEdge = { id: uid(), boardId: boardId ?? '', source, target, style };
      await db.edges.add(clone(edge));
      if (get().boardId !== boardId) return;
      set((st) => {
        st.edges.push(edge);
      });
    },

    async updateEdge(id, patch) {
      get().snapshot();
      await db.edges.update(id, patch);
      set((st) => {
        const e = st.edges.find((x) => x.id === id);
        if (e) Object.assign(e, patch);
      });
    },

    async deleteEdge(id) {
      get().snapshot();
      await db.edges.delete(id);
      set((st) => {
        st.edges = st.edges.filter((e) => e.id !== id);
      });
    },

    setSelection(ids) {
      set((st) => {
        st.selectedIds = ids;
      });
    },
    selectOne(id, additive = false) {
      set((st) => {
        if (additive) {
          if (!st.selectedIds.includes(id)) st.selectedIds.push(id);
        } else {
          st.selectedIds = [id];
        }
      });
    },
    selectAll() {
      set((st) => {
        st.selectedIds = st.cards.map((c) => c.id);
      });
    },
    clearSelection() {
      set((st) => {
        st.selectedIds = [];
      });
    },

    copySelection() {
      const { cards, edges, selectedIds } = get();
      if (selectedIds.length === 0) return;
      const idSet = new Set(selectedIds);
      set((st) => {
        st.clipboard = {
          cards: clone(cards.filter((c) => idSet.has(c.id))),
          edges: clone(edges.filter((e) => idSet.has(e.source) && idSet.has(e.target))),
        };
      });
    },

    async paste() {
      const { clipboard, boardId } = get();
      if (!clipboard || !boardId || clipboard.cards.length === 0) return;
      get().snapshot();
      const idMap = new Map<string, string>();
      const newCards = clipboard.cards.map((c) => {
        const nid = uid();
        idMap.set(c.id, nid);
        return { ...clone(c), id: nid, boardId, x: c.x + 32, y: c.y + 32 };
      });
      const newEdges = clipboard.edges.map((e) => ({
        ...clone(e),
        id: uid(),
        boardId,
        source: idMap.get(e.source)!,
        target: idMap.get(e.target)!,
      }));
      await db.transaction('rw', [db.cards, db.edges, db.drawings], async () => {
        const drawingCopies: Drawing[] = [];
        for (const [index, originalCard] of clipboard.cards.entries()) {
          if (originalCard.type !== 'drawing' || !originalCard.drawingId) continue;
          const drawing = await db.drawings.get(originalCard.drawingId);
          if (!drawing) continue;
          const drawingId = uid();
          newCards[index].drawingId = drawingId;
          drawingCopies.push({ ...clone(drawing), id: drawingId, updatedAt: Date.now() });
        }
        if (drawingCopies.length) await db.drawings.bulkAdd(clone(drawingCopies));
        await db.cards.bulkAdd(clone(newCards));
        if (newEdges.length) await db.edges.bulkAdd(clone(newEdges));
      });
      if (get().boardId !== boardId) return;
      set((st) => {
        st.cards.push(...newCards);
        st.edges.push(...newEdges);
        st.selectedIds = newCards.map((c) => c.id);
      });
    },

    async duplicateCard(id) {
      const boardId = get().boardId;
      const c = get().cards.find((k) => k.id === id);
      if (!c) return;
      get().snapshot();
      const copy: CardNode = { ...clone(c), id: uid(), x: c.x + 32, y: c.y + 32 };
      await db.transaction('rw', [db.cards, db.drawings], async () => {
        if (copy.type === 'drawing' && copy.drawingId) {
          const drawing = await db.drawings.get(copy.drawingId);
          if (drawing) {
            const drawingId = uid();
            copy.drawingId = drawingId;
            await db.drawings.add({ ...clone(drawing), id: drawingId, updatedAt: Date.now() });
          }
        }
        await db.cards.add(clone(copy));
      });
      if (get().boardId !== boardId) return;
      set((st) => {
        st.cards.push(copy);
        st.selectedIds = [copy.id];
      });
    },

    async bringToFront(id) {
      const maxZ = Math.max(0, ...get().cards.map((c) => c.z));
      await get().updateCard(id, { z: maxZ + 1 }, false);
    },
    async sendToBack(id) {
      const minZ = Math.min(0, ...get().cards.map((c) => c.z));
      await get().updateCard(id, { z: minZ - 1 }, false);
    },

    startLink(fromId) {
      set((st) => {
        st.linking = true;
        st.linkSource = fromId ?? null;
      });
    },
    cancelLink() {
      set((st) => {
        st.linking = false;
        st.linkSource = null;
      });
    },
    async clickForLink(id) {
      const { linkSource } = get();
      if (!linkSource) {
        set((st) => {
          st.linkSource = id;
        });
        return false;
      }
      if (linkSource === id) return false;
      await get().addEdgeCard(linkSource, id);
      set((st) => {
        st.linking = false;
        st.linkSource = null;
      });
      return true;
    },
    toggleSelectMode() {
      set((st) => {
        st.selectMode = !st.selectMode;
      });
    },
  })),
);
