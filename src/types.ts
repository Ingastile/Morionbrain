// ===== Доменные типы приложения =====

export type CardType = 'note' | 'task' | 'image' | 'file' | 'drawing' | 'group';

export interface Board {
  id: string;
  name: string;
  color: string; // hex
  createdAt: number;
}

/** Карточка на канвасе доски */
export interface CardNode {
  id: string;
  boardId: string;
  type: CardType;
  x: number;
  y: number;
  width: number;
  height: number;
  z: number;
  // ссылки на сущности в зависимости от типа
  noteId?: string;
  taskId?: string;
  attachmentId?: string;
  drawingId?: string;
  // для группы — произвольная подпись, для прочих — дублирует заголовок
  title?: string;
  color?: string; // цвет стикера/группы
}

/** Направленная связь между карточками */
export interface CardEdge {
  id: string;
  boardId: string;
  source: string; // id карточки
  target: string;
  label?: string;
  style: 'solid' | 'dashed';
}

export interface Note {
  id: string;
  title: string;
  html: string; // TipTap HTML
  tags: string[];
  createdAt: number;
  updatedAt: number;
}

export type Priority = 'low' | 'medium' | 'high';
export type TaskStatus = 'todo' | 'doing' | 'done';
export type RepeatRule = 'daily' | 'weekly' | 'monthly';

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  deadline?: number; // timestamp
  priority: Priority;
  status: TaskStatus;
  checklist: ChecklistItem[];
  tags: string[];
  repeat?: RepeatRule;
  remindMinutes?: number; // перекрывает глобальную настройку
  createdAt: number;
}

export interface Attachment {
  id: string;
  parentId: string; // id заметки/задачи/карточки
  parentType: 'note' | 'task' | 'card';
  fileName: string;
  mime: string;
  size: number;
  /** Путь в appDataDir/attachments (Tauri) */
  path?: string;
  /** dataURL — fallback для браузерного dev-режима */
  dataUrl?: string;
  createdAt: number;

  // --- Распознавание текста на картинке (только для image/*) ---
  /** Что удалось прочитать. Пусто — ещё не распознавали или текста нет */
  ocrText?: string;
  /** Состояние распознавания; undefined у не-картинок */
  ocrStatus?: OcrStatus;
  /** Чем закончилось распознавание: сообщение об ошибке, если ocrStatus === 'failed' */
  ocrError?: string;
  /** Когда закончили (0/undefined — ещё нет) */
  ocrAt?: number;
  /** Языки распознавания, с которыми получен текст (например, 'rus+eng') */
  ocrLangs?: string;
}

export type OcrStatus = 'pending' | 'running' | 'done' | 'failed';

export interface Tag {
  id: string;
  name: string;
  color: string;
}

export interface Drawing {
  id: string;
  /** Снапшот tldraw store (JSON) */
  snapshot?: unknown;
  /** Превью PNG в виде dataURL */
  png: string;
  updatedAt: number;
}

export interface Settings {
  userName: string;
  /** Аватарка как data URL; пусто — показываем логотип приложения */
  userAvatar: string;
  /** Тумблер «Открыть ленту для друзей» — задел на будущее */
  feedOpenForFriends: boolean;
  /** Статус как в соцсетях — одна строка, без ограничения длины */
  userStatus: string;
  /** Описание/био профиля — свободный текст, без ограничения длины */
  userBio: string;
  theme: 'light' | 'dark' | 'system';
  weekStart: 0 | 1; // 0 = воскресенье, 1 = понедельник
  remindMinutes: number; // за сколько минут напоминать о дедлайне
  onboarded: boolean;

  // --- Настройки приложения: внешний вид ---
  fontScale: number; // 1 = обычный
  boardBackground: 'dots' | 'lines' | 'none';

  // --- Настройки приложения: доска ---
  gridSize: number;
  snapToGrid: boolean;
  defaultEdgeStyle: 'solid' | 'dashed';

  // --- Настройки приложения: планшет и перо ---
  stylusPressure: boolean;
  stylusSmoothing: number; // 0..1

  // --- Настройки приложения: уведомления ---
  notifyType: 'off' | 'system';

  // --- Настройки приложения: поиск ---
  /** Читать текст с картинок-вложений и искать по нему */
  ocrEnabled: boolean;

  // --- Настройки приложения: плагины ---
  telegramEnabled: boolean;

  // --- Профиль: автоматические резервные копии ---
  autoBackup: boolean;
  /** Как часто делать копию, в часах */
  backupEveryHours: number;
  /** Сколько последних копий хранить */
  backupKeep: number;
  /** Когда последний раз делали копию (0 — ещё ни разу) */
  lastBackupAt: number;
}

export const DEFAULT_SETTINGS: Settings = {
  userName: 'Пользователь',
  userAvatar: '',
  userStatus: '',
  userBio: '',
  feedOpenForFriends: false,
  fontScale: 1,
  boardBackground: 'dots',
  gridSize: 16,
  snapToGrid: true,
  defaultEdgeStyle: 'solid',
  stylusPressure: true,
  stylusSmoothing: 0.5,
  notifyType: 'system',
  telegramEnabled: false,
  ocrEnabled: true,
  theme: 'system',
  weekStart: 1,
  remindMinutes: 15,
  onboarded: false,
  autoBackup: true,
  backupEveryHours: 24,
  backupKeep: 10,
  lastBackupAt: 0,
};

/** Запись в личной ленте профиля. Длина не ограничена. */
/** Кому видна запись. Сейчас используется только «только я». */
export type PostVisibility = 'me' | 'friends' | 'all';

export interface Post {
  id: string;
  text: string;
  /** Картинки записи в виде data URL (уменьшенные) */
  images: string[];
  /** Поле сразу под будущих друзей и публичную ленту */
  visibility: PostVisibility;
  createdAt: number;
  updatedAt: number;
}
