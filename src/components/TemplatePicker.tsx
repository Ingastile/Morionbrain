// Окно создания доски: имя и шаблон. Один и тот же диалог на десктопе и на телефоне.
import { useState } from 'react';
import { Check, LayoutTemplate } from 'lucide-react';
import { Modal } from './ui';
import { TEMPLATE_LIST, type TemplateId } from '../templates';
import { useUiStore } from '../stores/uiStore';
import { useBoardsStore } from '../stores/boardsStore';
import { BOARD_COLORS } from '../utils';

const FALLBACK_NAME: Record<TemplateId, string> = {
  empty: 'Новая доска',
  project: 'План проекта',
  retro: 'Ретроспектива',
  diary: 'Дневник дня',
  study: 'Конспект',
};

export function TemplatePicker() {
  const open = useUiStore((s) => s.newBoardOpen);
  const setOpen = useUiStore((s) => s.setNewBoardOpen);
  const boards = useBoardsStore((s) => s.boards);
  const createBoardFromTemplate = useBoardsStore((s) => s.createBoardFromTemplate);

  const [name, setName] = useState('');
  const [template, setTemplate] = useState<TemplateId>('empty');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const close = () => {
    setOpen(false);
    setName('');
    setTemplate('empty');
  };

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const title = name.trim() || FALLBACK_NAME[template];
      const color = BOARD_COLORS[boards.length % BOARD_COLORS.length];
      await createBoardFromTemplate(title, color, template);
      useUiStore.getState().navigate('board');
      setBusy(false);
      close();
    } catch (error) {
      setBusy(false);
      console.error('Не удалось создать доску', error);
      window.alert('Не удалось создать доску. Попробуйте ещё раз.');
    }
  };

  return (
    <Modal title="Новая доска" onClose={close}>
      <div className="p-4 space-y-4">
        <label className="block">
          <span className="block text-xs text-dim mb-1">Название</span>
          <input
            className="input w-full"
            autoFocus
            value={name}
            placeholder={FALLBACK_NAME[template]}
            title="Название доски"
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void submit();
              }
            }}
          />
        </label>

        <div>
          <div className="flex items-center gap-1.5 text-xs text-dim mb-2">
            <LayoutTemplate size={14} />
            <span>Шаблон</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {TEMPLATE_LIST.map((t) => {
              const active = template === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  title={t.hint}
                  aria-pressed={active}
                  onClick={() => setTemplate(t.id)}
                  className={`text-left rounded-xl border p-3 transition-colors ${
                    active ? 'border-indigo-400 bg-accent-soft' : 'border-app hover:bg-soft'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <span className="text-sm font-medium flex-1">{t.name}</span>
                    {active && <Check size={14} className="text-accent shrink-0" />}
                  </span>
                  <span className="block text-[11px] text-dim mt-0.5">{t.hint}</span>
                  {t.cards > 0 && (
                    <span className="block text-[10px] text-dim mt-1">
                      {t.cards} {t.cards === 1 ? 'карточка' : t.cards < 5 ? 'карточки' : 'карточек'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn" title="Отменить создание" onClick={close}>
            Отмена
          </button>
          <button
            type="button"
            className="btn btn-active"
            title="Создать доску"
            disabled={busy}
            onClick={() => void submit()}
          >
            Создать
          </button>
        </div>
      </div>
    </Modal>
  );
}
