// ===== Напоминания о дедлайнах =====
// Проверка каждые 30 секунд: если до дедлайна осталось меньше N минут —
// системное уведомление (Linux: notify-send через plugin-notification,
// Android: шторка). Без вечных таймеров на каждую задачу.
import type { Task } from '../types';

let timer: ReturnType<typeof setInterval> | null = null;
const pending = new Set<string>();
const notifiedKey = 'sb-notified';

function loadNotified(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(notifiedKey) ?? '{}');
  } catch {
    return {};
  }
}
function markNotified(taskId: string, deadline: number) {
  const m = loadNotified();
  m[`${taskId}:${deadline}`] = Date.now();
  localStorage.setItem(notifiedKey, JSON.stringify(m));
}
function wasNotified(taskId: string, deadline: number): boolean {
  return Boolean(loadNotified()[`${taskId}:${deadline}`]);
}

async function notify(title: string, body: string, requestPermission = false): Promise<boolean> {
  try {
    if ('__TAURI_INTERNALS__' in window) {
      const n = await import('@tauri-apps/plugin-notification');
      let granted = await n.isPermissionGranted();
      if (!granted && requestPermission) granted = (await n.requestPermission()) === 'granted';
      if (!granted) return false;
      n.sendNotification({ title, body });
      return true;
    }
  } catch (e) {
    console.warn('tauri notification failed', e);
  }
  // Браузерный fallback
  if (!('Notification' in window)) return false;
  try {
    let permission = Notification.permission;
    if (permission === 'default' && requestPermission)
      permission = await Notification.requestPermission();
    if (permission !== 'granted') return false;
    new Notification(title, { body });
    return true;
  } catch (e) {
    console.warn('browser notification failed', e);
    return false;
  }
}

export function startReminderLoop(getTasks: () => Task[], getRemindDefault: () => number): void {
  if (timer) return;
  const check = () => {
    const now = Date.now();
    for (const t of getTasks()) {
      if (t.status === 'done' || !t.deadline) continue;
      const remind = t.remindMinutes ?? getRemindDefault();
      const fireAt = t.deadline - remind * 60_000;
      if (now >= fireAt && now <= t.deadline + 60_000 && !wasNotified(t.id, t.deadline)) {
        const key = `${t.id}:${t.deadline}`;
        if (pending.has(key)) continue;
        pending.add(key);
        void notify('Напоминание о задаче', t.title)
          .then((sent) => {
            if (sent) markNotified(t.id, t.deadline!);
          })
          .catch((e) => console.warn('notification failed', e))
          .finally(() => pending.delete(key));
      }
    }
  };
  check();
  timer = setInterval(check, 30_000);
}

export async function testNotification(): Promise<void> {
  await notify('Второй мозг', 'Уведомления работают!', true);
}
