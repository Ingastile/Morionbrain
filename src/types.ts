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
}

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
  /** Статус как в соцсетях — одна строка, без ограничения длины */
  userStatus: string;
  /** Описание/био профиля — свободный текст, без ограничения длины */
  userBio: string;
  theme: 'light' | 'dark' | 'system';
  weekStart: 0 | 1; // 0 = воскресенье, 1 = понедельник
  remindMinutes: number; // за сколько минут напоминать о дедлайне
  onboarded: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  userName: 'Пользователь',
  userStatus: '',
  userBio: '',
  theme: 'system',
  weekStart: 1,
  remindMinutes: 15,
  onboarded: false,
};

/** Запись в личной ленте профиля. Длина не ограничена. */
export interface Post {
  id: string;
  text: string;
  createdAt: number;
  updatedAt: number;
}
