import { useEffect, useId, useRef, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/** Кнопка тулбара: иконка + подпись (подпись скрывается только на узких окнах, tooltip — всегда). */
export function ToolButton({
  icon: Icon,
  label,
  onClick,
  active,
  disabled,
  danger,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={`btn ${active ? 'btn-active' : ''} ${danger ? 'hover:!bg-red-500/10' : ''}`}
      style={danger ? { color: 'var(--danger)' } : undefined}
    >
      <Icon size={16} />
      <span className="hidden lg:inline whitespace-nowrap">{label}</span>
    </button>
  );
}

export function Divider() {
  return <div className="w-px self-stretch my-1 mx-1" style={{ background: 'var(--border)' }} />;
}

/** Модальное окно поверх всего. */
export function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const getFocusable = () =>
      Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (element) =>
          element.tabIndex >= 0 &&
          !element.hasAttribute('hidden') &&
          element.getAttribute('aria-hidden') !== 'true',
      );

    if (!dialog.contains(document.activeElement)) {
      (getFocusable()[0] ?? dialog).focus();
    }

    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const focusable = getFocusable();
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const active = document.activeElement;
      if (!dialog.contains(active) || active === dialog) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', trapFocus);
    return () => {
      document.removeEventListener('keydown', trapFocus);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-center justify-center p-3"
        style={{ background: 'rgba(0,0,0,0.45)' }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          className={`card-panel flex flex-col max-h-full ${wide ? 'w-full h-full md:w-[92vw] md:h-[88vh]' : 'w-full max-w-lg'}`}
          initial={{ scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.96, opacity: 0 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-app">
            <h2 id={titleId} className="font-semibold text-sm truncate">
              {title}
            </h2>
            <button
              type="button"
              title="Закрыть"
              aria-label="Закрыть"
              onClick={onClose}
              className="btn"
            >
              <X size={16} />
              <span className="hidden sm:inline">Закрыть</span>
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-auto">{children}</div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

/** Сегментированный переключатель (например, виды задач). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="inline-flex rounded-xl p-0.5 gap-0.5 bg-soft border border-app">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          title={o.label}
          onClick={() => onChange(o.value)}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
            value === o.value ? 'bg-panel shadow-soft text-accent' : 'text-dim hover:text-app'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
