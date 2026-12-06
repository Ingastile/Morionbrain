// Бесконечный канвас доски на React Flow.
// ВАЖНО: никаких горячих клавиш — deleteKeyCode и прочие отключены явно.
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ReactFlow, Background, BackgroundVariant, MiniMap, MarkerType,
  type NodeChange, type EdgeChange, type Connection, type Node, type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Minus, Plus, Maximize, Link2 } from 'lucide-react';
import { useCanvasStore } from '../stores/canvasStore';
import { useBoardsStore } from '../stores/boardsStore';
import { useUiStore } from '../stores/uiStore';
import { canvasApi } from '../canvasApi';
import type { CardNode } from '../types';
import { NoteCard } from './cards/NoteCard';
import { TaskCardNode } from './cards/TaskCardNode';
import { ImageCard } from './cards/ImageCard';
import { FileCard } from './cards/FileCard';
import { DrawingCard } from './cards/DrawingCard';
import { GroupCard } from './cards/GroupCard';
import { LabeledEdge } from './cards/LabeledEdge';
import { CanvasContextMenu, type CtxMenuState } from './CanvasContextMenu';

const nodeTypes = {
  note: NoteCard,
  task: TaskCardNode,
  image: ImageCard,
  file: FileCard,
  drawing: DrawingCard,
  group: GroupCard,
};
const edgeTypes = { labeled: LabeledEdge };

export function Canvas() {
  const currentBoardId = useBoardsStore((s) => s.currentBoardId);
  const canvas = useCanvasStore();
  const openNote = useUiStore((s) => s.openNote);
  const openDrawing = useUiStore((s) => s.openDrawing);
  const setDetailsOpen = useUiStore((s) => s.setDetailsOpen);
  const [menu, setMenu] = useState<CtxMenuState | null>(null);

  useEffect(() => {
    if (currentBoardId) void useCanvasStore.getState().loadBoard(currentBoardId);
  }, [currentBoardId]);

  const nodes: Node[] = useMemo(
    () =>
      canvas.cards.map((c) => ({
        id: c.id,
        type: c.type,
        position: { x: c.x, y: c.y },
        data: { card: c },
        measured: { width: c.width, height: c.height },
        selected: canvas.selectedIds.includes(c.id),
        style: { width: c.width, height: c.height, zIndex: c.z },
      })),
    [canvas.cards, canvas.selectedIds],
  );

  const edges: Edge[] = useMemo(
    () =>
      canvas.edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        type: 'labeled',
        data: { label: e.label, style: e.style },
        markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18, color: 'var(--edge)' },
      })),
    [canvas.edges],
  );

  const onNodesChange = useCallback((changes: NodeChange[]) => {
    const st = useCanvasStore.getState();
    const selectedIds = new Set(st.selectedIds);
    let selectionChanged = false;
    for (const ch of changes) {
      if (ch.type === 'position') {
        if (ch.dragging && ch.position) st.moveCardLive(ch.id, ch.position.x, ch.position.y);
        if (!ch.dragging) void st.commitCard(ch.id);
      } else if (ch.type === 'select') {
        if (ch.selected) selectedIds.add(ch.id);
        else selectedIds.delete(ch.id);
        selectionChanged = true;
      }
    }
    if (selectionChanged) st.setSelection([...selectedIds]);
  }, []);

  const onEdgesChange = useCallback((_changes: EdgeChange[]) => {
    // Удаление/выбор связей — только через контекстное меню (без клавиатуры)
  }, []);

  const onConnect = useCallback((conn: Connection) => {
    if (conn.source && conn.target) void useCanvasStore.getState().addEdgeCard(conn.source, conn.target);
  }, []);

  const onNodeClick = useCallback(
    (e: React.MouseEvent, node: Node) => {
      const st = useCanvasStore.getState();
      if (st.linking) {
        void st.clickForLink(node.id);
        return;
      }
      const additive = e.shiftKey || e.metaKey || e.ctrlKey;
      if (!st.selectMode || !additive) st.selectOne(node.id, additive);
      setDetailsOpen(true);
    },
    [setDetailsOpen],
  );

  const onNodeDoubleClick = useCallback(
    (_e: React.MouseEvent, node: Node) => {
      const card = (node.data as { card: CardNode }).card;
      if (card.type === 'note' && card.noteId) openNote(card.noteId);
      if (card.type === 'drawing') openDrawing(card.id);
    },
    [openNote, openDrawing],
  );

  const onPaneContextMenu = useCallback((e: MouseEvent | React.MouseEvent) => {
    e.preventDefault();
    setMenu({ kind: 'pane', x: e.clientX, y: e.clientY });
  }, []);

  const onNodeContextMenu = useCallback((e: React.MouseEvent, node: Node) => {
    e.preventDefault();
    setMenu({ kind: 'node', x: e.clientX, y: e.clientY, id: node.id });
  }, []);

  const onEdgeContextMenu = useCallback((e: React.MouseEvent, edge: Edge) => {
    e.preventDefault();
    setMenu({ kind: 'edge', x: e.clientX, y: e.clientY, id: edge.id });
  }, []);

  return (
    <div className="w-full h-full relative">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeClick={onNodeClick}
        onNodeDoubleClick={onNodeDoubleClick}
        onNodeDragStart={(event, node) => {
          const st = useCanvasStore.getState();
          st.snapshot();
          if (!st.selectedIds.includes(node.id)) {
            st.selectOne(node.id, event.shiftKey || event.metaKey || event.ctrlKey);
          }
        }}
        onPaneClick={() => {
          useCanvasStore.getState().clearSelection();
          useCanvasStore.getState().cancelLink();
          setDetailsOpen(false);
        }}
        onPaneContextMenu={onPaneContextMenu}
        onNodeContextMenu={onNodeContextMenu}
        onEdgeContextMenu={onEdgeContextMenu}
        onInit={(inst) => canvasApi.set(inst)}
        onMoveEnd={() => undefined}
        // --- Горячие клавиши команд отключены ---
        deleteKeyCode={null}
        selectionKeyCode={null}
        multiSelectionKeyCode={['Shift', 'Control', 'Meta']}
        elementsSelectable={canvas.selectMode}
        zoomActivationKeyCode={null}
        // --- Поведение мыши/тача ---
        panOnDrag={!canvas.selectMode}
        selectionOnDrag={canvas.selectMode}
        snapToGrid
        snapGrid={[16, 16]}
        fitView
        minZoom={0.1}
        maxZoom={2.5}
        className="bg-app"
      >
        <Background variant={BackgroundVariant.Dots} gap={24} size={1.5} color="var(--border)" />
        <MiniMap
          position="bottom-right"
          pannable
          zoomable
          className="!w-36 !h-24"
          maskColor="rgba(0,0,0,0.12)"
          nodeColor={(n) => ((n.data as { card?: CardNode })?.card?.color ?? '#a5b4fc')}
        />
      </ReactFlow>

      {/* Зум-панель в углу — только кнопки */}
      <div className="absolute bottom-3 left-3 flex flex-col gap-1 card-panel p-1 z-10">
        <button type="button" className="btn !p-2 justify-center" title="Приблизить" aria-label="Приблизить" onClick={() => canvasApi.zoomIn()}>
          <Plus size={15} />
        </button>
        <button type="button" className="btn !p-2 justify-center" title="Отдалить" aria-label="Отдалить" onClick={() => canvasApi.zoomOut()}>
          <Minus size={15} />
        </button>
        <button type="button" className="btn !p-2 justify-center" title="Уместить на экране" aria-label="Уместить на экране" onClick={() => canvasApi.fit()}>
          <Maximize size={15} />
        </button>
      </div>

      {/* Баннер режима связывания */}
      {canvas.linking && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 card-panel px-4 py-2 flex items-center gap-2 text-sm">
          <Link2 size={15} className="text-accent" />
          {canvas.linkSource
            ? 'Теперь кликните вторую карточку, чтобы создать связь'
            : 'Кликните первую карточку'}
          <button type="button" className="btn btn-active !text-xs" title="Выйти из режима связывания" onClick={() => canvas.cancelLink()}>
            Отмена
          </button>
        </div>
      )}

      {canvas.cards.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center text-dim">
            <div className="text-lg font-medium mb-1">Доска пуста</div>
            <div className="text-sm">Создайте первую карточку кнопками в тулбаре выше</div>
          </div>
        </div>
      )}

      {menu && <CanvasContextMenu menu={menu} onClose={() => setMenu(null)} />}
    </div>
  );
}
