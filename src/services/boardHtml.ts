// ===== HTML-снимок доски =====
// Один автономный файл, который открывается в любом браузере без приложения:
// карточки, связи, картинки внутри. Никаких внешних запросов — ни шрифтов,
// ни картинок по ссылке: снимок живёт в почте и на флешке так же, как на диске.
//
// Логика чистая (без DOM и IndexedDB), чтобы её можно было проверить тестом:
// данные приходят готовыми, наружу уходит строка HTML.
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import type { Attachment, CardEdge, CardNode, Drawing, Note, Priority, Task } from '../types';
import { bytesToSize } from '../utils';

/** Картинку больше этого не вшиваем: файл станет неподъёмным. */
export const MAX_EMBED_IMAGE_BYTES = 8 * 1024 * 1024;

/** Сколько символов текста заметки попадает на карточку снимка. */
const NOTE_PREVIEW_CHARS = 700;

const PRIORITY_LABEL: Record<Priority, string> = {
  high: 'Высокий',
  medium: 'Средний',
  low: 'Низкий',
};

const STATUS_LABEL: Record<Task['status'], string> = {
  todo: 'Сделать',
  doing: 'В работе',
  done: 'Готово',
};

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Экранирование текста и значений атрибутов. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => ESCAPES[ch] ?? ch);
}

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&amp;/gi, '&')
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)));
}

/** Текст заметки без разметки — без DOM, чтобы работало и в тестах. */
export function plainTextFromHtml(html: string): string {
  const spaced = html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|blockquote|tr|td|th|section|article|ul|ol)>/gi, '$& ');
  return decodeEntities(spaced.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Имя файла снимка: пробелы и слэши не должны ломать путь в диалоге сохранения. */
export function htmlSnapshotFileName(boardName: string): string {
  const safe = boardName
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .slice(0, 60);
  return `board-${safe || 'без-названия'}.html`;
}

export interface BoardSnapshotInput {
  board: { name: string };
  cards: CardNode[];
  edges: CardEdge[];
  notes: Note[];
  tasks: Task[];
  drawings: Drawing[];
  attachments: Attachment[];
  exportedAt: number;
}

interface Placed {
  card: CardNode;
  html: string;
}

function imageMarkup(att: Attachment | undefined, alt: string): string {
  const dataUrl = att?.dataUrl;
  if (!dataUrl) return '<div class="ph">картинка не вшита</div>';
  if (dataUrl.length > MAX_EMBED_IMAGE_BYTES * 1.4)
    return '<div class="ph">картинка слишком большая</div>';
  return `<img src="${escapeHtml(dataUrl)}" alt="${escapeHtml(alt)}" />`;
}

function cardBody(card: CardNode, input: BoardSnapshotInput): string {
  const notes = input.notes.find((n) => n.id === card.noteId);
  const task = input.tasks.find((t) => t.id === card.taskId);
  const att = input.attachments.find((a) => a.id === card.attachmentId);
  const drawing = input.drawings.find((d) => d.id === card.drawingId);

  if (card.type === 'note') {
    const text = notes ? plainTextFromHtml(notes.html) : '';
    const preview =
      text.length > NOTE_PREVIEW_CHARS ? `${text.slice(0, NOTE_PREVIEW_CHARS)}…` : text;
    return `<div class="ttl">${escapeHtml(notes?.title ?? 'Заметка')}</div><div class="txt">${escapeHtml(preview)}</div>`;
  }
  if (card.type === 'task' && task) {
    const deadline = task.deadline ? format(task.deadline, 'dd.MM.yyyy', { locale: ru }) : '';
    return `<div class="bar" data-status="${task.status}"></div>
      <div class="ttl">${escapeHtml(task.title)}</div>
      <div class="meta">${escapeHtml(STATUS_LABEL[task.status])}${deadline ? ` · ${escapeHtml(deadline)}` : ''} · ${escapeHtml(PRIORITY_LABEL[task.priority])}</div>`;
  }
  if (card.type === 'image') {
    return `${imageMarkup(att, att?.fileName ?? 'картинка')}<div class="cap">${escapeHtml(att?.fileName ?? 'картинка')}</div>`;
  }
  if (card.type === 'file') {
    return `<div class="file"><div class="fname">${escapeHtml(att?.fileName ?? 'Файл')}</div><div class="meta">${escapeHtml(att ? bytesToSize(att.size) : '—')}</div></div>`;
  }
  if (card.type === 'drawing') {
    return drawing?.png
      ? `<img src="${escapeHtml(drawing.png)}" alt="Рисунок" />`
      : '<div class="ph">рисунок недоступен</div>';
  }
  return '';
}

interface Point {
  x: number;
  y: number;
}

/** Точка привязки связи — центр карточки. */
function cardCenter(card: CardNode, dx: number, dy: number): Point {
  return { x: dx + card.x + card.width / 2, y: dy + card.y + card.height / 2 };
}

/**
 * Точка на границе карточки в сторону другой карточки: линия и стрелка
 * должны упираться в край, а не прятаться под самой карточкой.
 */
export function borderPoint(card: CardNode, dx: number, dy: number, toward: Point, gap = 4): Point {
  const center = cardCenter(card, dx, dy);
  const vx = toward.x - center.x;
  const vy = toward.y - center.y;
  const len = Math.hypot(vx, vy);
  if (len === 0) return center;
  // Насколько далеко можно уйти от центра, пока не упрёмся в бок или в верх
  const halfW = card.width / 2;
  const halfH = card.height / 2;
  const tx = vx === 0 ? Number.POSITIVE_INFINITY : halfW / Math.abs(vx);
  const ty = vy === 0 ? Number.POSITIVE_INFINITY : halfH / Math.abs(vy);
  const t = Math.min(tx, ty);
  return {
    x: center.x + vx * t + (vx / len) * gap,
    y: center.y + vy * t + (vy / len) * gap,
  };
}

export function buildBoardHtml(input: BoardSnapshotInput): string {
  const { cards } = input;
  const pad = 60;
  const minX = Math.min(0, ...cards.map((c) => c.x));
  const minY = Math.min(0, ...cards.map((c) => c.y));
  const maxX = Math.max(600, ...cards.map((c) => c.x + c.width));
  const maxY = Math.max(400, ...cards.map((c) => c.y + c.height));
  const dx = pad - minX;
  const dy = pad - minY;
  const width = Math.round(maxX - minX + pad * 2);
  const height = Math.round(maxY - minY + pad * 2);

  const byId = new Map(cards.map((c) => [c.id, c]));
  const lines = input.edges
    .map((edge) => {
      const from = byId.get(edge.source);
      const to = byId.get(edge.target);
      if (!from || !to) return '';
      const fromCenter = cardCenter(from, dx, dy);
      const toCenter = cardCenter(to, dx, dy);
      const a = borderPoint(from, dx, dy, toCenter);
      const b = borderPoint(to, dx, dy, fromCenter);
      const label = edge.label ? escapeHtml(edge.label) : '';
      const dashed = edge.style === 'dashed' ? ' stroke-dasharray="6 5"' : '';
      const mid = `x="${Math.round((a.x + b.x) / 2)}" y="${Math.round((a.y + b.y) / 2) - 6}"`;
      return `<line x1="${Math.round(a.x)}" y1="${Math.round(a.y)}" x2="${Math.round(b.x)}" y2="${Math.round(b.y)}" marker-end="url(#arrow)"${dashed} />
        ${label ? `<text ${mid}>${label}</text>` : ''}`;
    })
    .filter(Boolean)
    .join('');

  const placed: Placed[] = [...cards]
    .sort((a, b) => a.z - b.z || a.y - b.y)
    .map((card) => {
      const style = [
        `left:${Math.round(card.x + dx)}px`,
        `top:${Math.round(card.y + dy)}px`,
        `width:${Math.round(card.width)}px`,
        `height:${Math.round(card.height)}px`,
        card.type === 'note' && card.color ? `background:${escapeHtml(card.color)}` : '',
        card.type === 'group' && card.color ? `border-color:${escapeHtml(card.color)}` : '',
      ]
        .filter(Boolean)
        .join(';');
      const title =
        card.type === 'group'
          ? `<div class="gtitle">${escapeHtml(card.title ?? 'Группа')}</div>`
          : cardBody(card, input);
      return { card, html: `<div class="card ${card.type}" style="${style}">${title}</div>` };
    });

  const exported = format(input.exportedAt, 'd MMMM yyyy, HH:mm', { locale: ru });

  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Доска «${escapeHtml(input.board.name)}»</title>
<style>
  :root { --bg:#f6f7fb; --panel:#fff; --border:#e3e6ef; --text:#1f2333; --dim:#6b7280; --accent:#6366f1; }
  @media (prefers-color-scheme: dark) {
    :root { --bg:#14161f; --panel:#1d2030; --border:#2c3145; --text:#e8eaf2; --dim:#9aa1b5; }
  }
  * { box-sizing: border-box; }
  html, body { height: 100%; margin: 0; }
  body { display: flex; flex-direction: column; background: var(--bg); color: var(--text);
    font: 14px/1.45 -apple-system, "Segoe UI", Roboto, "Inter", sans-serif; }
  header { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap;
    padding: 12px 16px; border-bottom: 1px solid var(--border); background: var(--panel); }
  h1 { font-size: 16px; margin: 0; }
  .meta { color: var(--dim); font-size: 12px; }
  .tools { margin-left: auto; display: flex; gap: 6px; }
  .tools button { font: inherit; padding: 4px 10px; border-radius: 8px; cursor: pointer;
    background: var(--panel); color: var(--text); border: 1px solid var(--border); }
  .tools button:hover { border-color: var(--accent); color: var(--accent); }
  #stage { position: relative; flex: 1; overflow: hidden; cursor: grab;
    background-image: radial-gradient(var(--border) 1px, transparent 1px); background-size: 24px 24px; }
  #stage:active { cursor: grabbing; }
  #canvas { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
  .card { position: absolute; background: var(--panel); border: 1px solid var(--border);
    border-radius: 16px; padding: 10px 12px; overflow: hidden;
    box-shadow: 0 2px 10px rgba(20, 22, 31, .08); }
  .card.group { background: transparent; border: 2px dashed var(--accent); box-shadow: none; }
  .card img { width: 100%; height: 100%; object-fit: cover; display: block; border-radius: 12px; }
  .card.image { padding: 0; }
  .card.image .cap, .card.drawing .cap { position: absolute; left: 0; right: 0; bottom: 0;
    padding: 3px 8px; font-size: 10px; color: #fff; background: rgba(0, 0, 0, .45); }
  .ttl { font-weight: 600; font-size: 12.5px; margin-bottom: 4px; }
  .txt { font-size: 12px; color: var(--dim); white-space: pre-wrap; }
  .meta { font-size: 10.5px; color: var(--dim); margin-top: 6px; }
  .bar { height: 4px; margin: -10px -12px 8px; background: var(--accent); }
  .bar[data-status="done"] { opacity: .35; }
  .file { display: flex; flex-direction: column; gap: 4px; padding-top: 6px; }
  .fname { font-size: 12.5px; font-weight: 600; word-break: break-word; }
  .ph { display: flex; align-items: center; justify-content: center; height: 100%;
    color: var(--dim); font-size: 11px; border: 1px dashed var(--border); border-radius: 12px; }
  .gtitle { font-size: 12px; font-weight: 600; color: var(--accent); }
  svg { position: absolute; left: 0; top: 0; overflow: visible; }
  svg line { stroke: #8b93a7; stroke-width: 1.6; }
  svg text { font-size: 11px; fill: var(--dim); text-anchor: middle;
    paint-order: stroke; stroke: var(--bg); stroke-width: 3px; }
  .hint { position: fixed; left: 16px; bottom: 14px; color: var(--dim); font-size: 11.5px;
    background: var(--panel); border: 1px solid var(--border); border-radius: 999px; padding: 4px 10px; }
</style>
</head>
<body>
<header>
  <h1>Доска «${escapeHtml(input.board.name)}»</h1>
  <div class="meta">снимок от ${escapeHtml(exported)} · карточек: ${cards.length} · связей: ${input.edges.length}</div>
  <div class="tools">
    <button type="button" id="zoom-out" title="Отдалить">−</button>
    <button type="button" id="zoom-in" title="Приблизить">+</button>
    <button type="button" id="fit" title="Уместить">Уместить</button>
  </div>
</header>
<div id="stage">
  <div id="canvas" style="width:${width}px;height:${height}px">
    <svg width="${width}" height="${height}" aria-hidden="true">
      <defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M 0 0 L 10 5 L 0 10 z" fill="#8b93a7" /></marker></defs>
      ${lines}
    </svg>
    ${placed.map((p) => p.html).join('\n    ')}
  </div>
</div>
<div class="hint">колесо — масштаб · перетаскивание — сдвиг</div>
<script>
(function () {
  var W = ${width}, H = ${height};
  var stage = document.getElementById('stage');
  var canvas = document.getElementById('canvas');
  var scale = 1, x = 0, y = 0, drag = null;

  function apply() {
    canvas.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
  }

  function fit() {
    var rect = stage.getBoundingClientRect();
    scale = Math.min(rect.width / W, rect.height / H, 1);
    x = (rect.width - W * scale) / 2;
    y = (rect.height - H * scale) / 2;
    apply();
  }

  function zoomAt(px, py, factor) {
    var next = Math.min(4, Math.max(0.15, scale * factor));
    x = px - (px - x) * (next / scale);
    y = py - (py - y) * (next / scale);
    scale = next;
    apply();
  }

  stage.addEventListener('wheel', function (event) {
    event.preventDefault();
    var rect = stage.getBoundingClientRect();
    var factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
    zoomAt(event.clientX - rect.left, event.clientY - rect.top, factor);
  }, { passive: false });

  stage.addEventListener('pointerdown', function (event) {
    drag = { x: event.clientX, y: event.clientY };
    if (stage.setPointerCapture) stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', function (event) {
    if (!drag) return;
    x += event.clientX - drag.x;
    y += event.clientY - drag.y;
    drag = { x: event.clientX, y: event.clientY };
    apply();
  });
  stage.addEventListener('pointerup', function () { drag = null; });
  stage.addEventListener('pointercancel', function () { drag = null; });

  document.getElementById('zoom-in').addEventListener('click', function () {
    var rect = stage.getBoundingClientRect();
    zoomAt(rect.width / 2, rect.height / 2, 1.2);
  });
  document.getElementById('zoom-out').addEventListener('click', function () {
    var rect = stage.getBoundingClientRect();
    zoomAt(rect.width / 2, rect.height / 2, 1 / 1.2);
  });
  document.getElementById('fit').addEventListener('click', fit);
  window.addEventListener('resize', fit);
  fit();
})();
</script>
</body>
</html>`;
}
