import { useEffect } from 'react';
import { startReminderLoop } from '../services/notifications';
import { useTasksStore } from '../stores/tasksStore';
import { useSettingsStore } from '../stores/settingsStore';

/** Запускает цикл напоминаний о дедлайнах. */
export function useNotify(): void {
  useEffect(() => {
    startReminderLoop(
      () => useTasksStore.getState().tasks,
      () => useSettingsStore.getState().remindMinutes,
    );
  }, []);
}
