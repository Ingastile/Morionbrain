import { Brain } from 'lucide-react';
import { Modal } from './ui';
import { useUiStore } from '../stores/uiStore';

export function AboutModal() {
  const open = useUiStore((s) => s.aboutOpen);
  const setOpen = useUiStore((s) => s.setAboutOpen);
  if (!open) return null;
  return (
    <Modal title="О приложении" onClose={() => setOpen(false)}>
      <div className="p-6 text-center">
        <div className="w-14 h-14 rounded-2xl bg-accent mx-auto flex items-center justify-center text-white mb-3">
          <Brain size={26} />
        </div>
        <div className="font-bold">Второй мозг</div>
        <div className="text-xs text-dim mb-4">Версия 0.1.0 (MVP)</div>
        <p className="text-sm text-dim">
          Личный второй мозг: бесконечная доска с карточками, заметки, задачи,
          календарь, рисование от руки и вложения. Все данные хранятся локально
          на вашем устройстве и работают офлайн.
        </p>
        <p className="text-xs text-dim mt-3">
          Все действия доступны кнопками и меню — горячие клавиши не используются.
        </p>
      </div>
    </Modal>
  );
}
