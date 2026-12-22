'use client';

import { useRef, type KeyboardEvent, type ReactNode } from 'react';

/**
 * A grid of times as one radio group: one tab stop, arrows and Home/End move the choice, as the
 * Segmented control does. Shared by the experiences that pick a time.
 */
export function SlotGrid({
  slots,
  value,
  onChange,
  label,
  format,
  className = 'lab-slots',
  itemClassName = 'lab-slot',
}: {
  slots: number[];
  value: number | null;
  onChange: (m: number) => void;
  label: string;
  format: (m: number) => ReactNode;
  className?: string;
  itemClassName?: string;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const current = value === null ? -1 : slots.indexOf(value);
  const tabbable = current >= 0 ? current : 0;
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const last = slots.length - 1;
    const next = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const k = Math.max(0, Math.min(last, next));
    onChange(slots[k]!);
    refs.current[k]?.focus();
  };
  return (
    <div className={className} role="radiogroup" aria-label={label}>
      {slots.map((m, i) => (
        <button
          key={m}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={m === value}
          tabIndex={i === tabbable ? 0 : -1}
          className={itemClassName}
          onClick={() => onChange(m)}
          onKeyDown={(e) => onKey(e, i)}
        >
          {format(m)}
        </button>
      ))}
    </div>
  );
}
