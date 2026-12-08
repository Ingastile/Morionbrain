// Поле, которое растёт под текст: без внутреннего скролла и без лимита символов.
import { useEffect, useRef } from 'react';

export function AutoTextarea({
  value,
  onChange,
  placeholder,
  className = '',
  minHeight = 44,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  minHeight?: number;
  autoFocus?: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, minHeight)}px`;
  }, [value, minHeight]);

  return (
    <textarea
      ref={ref}
      value={value}
      aria-label={placeholder ?? 'Текст'}
      placeholder={placeholder}
      autoFocus={autoFocus}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full resize-none bg-transparent outline-none ${className}`}
      style={{ minHeight }}
    />
  );
}
