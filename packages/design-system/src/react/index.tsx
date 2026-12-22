'use client';

import {
  createContext,
  useCallback,
  useContext,
  useId,
  useMemo,
  useRef,
  useState,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { ISOTIPO_BOX, ISOTIPO_PATHS } from '../isotipo';

type Variant = 'primary' | 'secondary' | 'ghost' | 'quiet' | 'danger';
type Size = 's' | 'm' | 'l';

const Arrow = () => (
  <svg className="shv-btn__arrow" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
    <path d="M1 7h11M8 3l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

interface CommonButtonProps {
  variant?: Variant;
  size?: Size;
  arrow?: boolean;
  loading?: boolean;
  children: ReactNode;
}

export function Button({ variant = 'primary', size = 'm', arrow, loading, children, disabled, ...rest }: CommonButtonProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className="shv-btn" data-variant={variant} data-size={size} aria-busy={loading || undefined} disabled={disabled || loading} {...rest}>
      <span className="shv-btn__face">
        {loading ? <span className="shv-spinner" aria-hidden="true" /> : null}
        {children}
        {arrow && !loading ? <Arrow /> : null}
      </span>
    </button>
  );
}

export function ButtonLink({ variant = 'primary', size = 'm', arrow, children, ...rest }: Omit<CommonButtonProps, 'loading'> & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a className="shv-btn" data-variant={variant} data-size={size} {...rest}>
      <span className="shv-btn__face">
        {children}
        {arrow ? <Arrow /> : null}
      </span>
    </a>
  );
}

export interface FieldControlProps {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
}

export function Field({
  label,
  hint,
  error,
  optional,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  optional?: string;
  children: (props: FieldControlProps) => ReactNode;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  return (
    <div className="shv-field">
      <label className="shv-field__label" htmlFor={id}>
        <span>{label}</span>
        {optional ? <small>{optional}</small> : null}
      </label>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
      {hint ? <p className="shv-field__hint" id={hintId} style={{ margin: 0 }}>{hint}</p> : null}
      {error ? <p className="shv-field__error" id={errorId} role="alert" style={{ margin: 0 }}>{error}</p> : null}
    </div>
  );
}

/** Radiogroup with roving focus and arrow-key navigation. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<{ value: T; label: ReactNode }>;
  value: T;
  onChange: (v: T) => void;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const onKey = (e: KeyboardEvent, i: number) => {
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = (i + dir + options.length) % options.length;
    onChange(options[next]!.value);
    refs.current[next]?.focus();
  };
  return (
    <div className="shv-segmented" role="radiogroup" aria-label={label}>
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          className="shv-segmented__item"
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => onKey(e, i)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Chip({ pressed, onToggle, children, ...rest }: { pressed: boolean; onToggle: () => void; children: ReactNode } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'>) {
  return (
    <button type="button" className="shv-chip" aria-pressed={pressed} onClick={onToggle} {...rest}>
      <span className="shv-chip__mark" aria-hidden="true" />
      {children}
    </button>
  );
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="shv-switch" onClick={() => onChange(!checked)} disabled={disabled}>
      <span className="shv-switch__track" aria-hidden="true">
        <span className="shv-switch__thumb" />
      </span>
      <span>{label}</span>
    </button>
  );
}

/** The five delivery states mandated by the directive + project classification. */
export const DELIVERY_STATUS = {
  tested: { es: 'Implementado y probado', en: 'Implemented and tested', tone: 'success' },
  untested: { es: 'Implementado, pendiente de pruebas', en: 'Implemented, pending tests', tone: 'info' },
  in_progress: { es: 'En desarrollo', en: 'In development', tone: 'warning' },
  credentials: { es: 'Pendiente de credenciales', en: 'Pending credentials', tone: 'warning' },
  planned: { es: 'Planificado', en: 'Planned', tone: 'neutral' },
  real: { es: 'Proyecto real', en: 'Real project', tone: 'success' },
  prototype: { es: 'Prototipo', en: 'Prototype', tone: 'info' },
  concept: { es: 'Concepto', en: 'Concept', tone: 'neutral' },
} as const;
export type DeliveryStatus = keyof typeof DELIVERY_STATUS;

export function StatusBadge({ status, lang = 'es', label }: { status: DeliveryStatus; lang?: 'es' | 'en'; label?: string }) {
  const s = DELIVERY_STATUS[status];
  return (
    <span className="shv-status" data-tone={s.tone}>
      {label ?? s[lang]}
    </span>
  );
}

export function Tone({ tone, wrap, children }: { tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral'; wrap?: boolean; children: ReactNode }) {
  return (
    <span className="shv-status" data-tone={tone} data-wrap={wrap || undefined}>
      {children}
    </span>
  );
}

export function IndexList({ items }: { items: Array<{ href: string; label: ReactNode; primary?: boolean; external?: boolean }> }) {
  return (
    <ol className="shv-index">
      {items.map((it, i) => (
        <li key={i} className="shv-index__item" data-primary={it.primary || undefined}>
          <a className="shv-index__link" href={it.href} {...(it.external ? { target: '_blank', rel: 'noreferrer' } : {})}>
            <span className="shv-index__num">{String(i + 1).padStart(2, '0')}</span>
            <span className="shv-index__label">{it.label}</span>
            <span className="shv-index__arrow" aria-hidden="true">→</span>
          </a>
        </li>
      ))}
    </ol>
  );
}

export function PhoneFrame({ width = 300, children, label }: { width?: number; children: ReactNode; label?: string }) {
  return (
    <figure className="shv-phone" style={{ '--w': `${width}px`, margin: 0 } as CSSProperties} aria-label={label}>
      <div className="shv-phone__screen">
        <span className="shv-phone__camera" aria-hidden="true" />
        {children}
      </div>
    </figure>
  );
}

export function LaptopFrame({ children, label, width }: { children: ReactNode; label?: string; width?: number }) {
  return (
    <figure className="shv-laptop" style={{ margin: 0, ...(width ? ({ '--w': `${width}px` } as CSSProperties) : {}) }} aria-label={label}>
      <div className="shv-laptop__lid">
        <div className="shv-laptop__screen">{children}</div>
      </div>
      <div className="shv-laptop__base" aria-hidden="true" />
    </figure>
  );
}

export function BeforeAfter({ before, after, labels = ['Antes', 'Después'], label = 'Comparación antes y después' }: { before: ReactNode; after: ReactNode; labels?: [string, string]; label?: string }) {
  const [pos, setPos] = useState(50);
  return (
    <div className="shv-compare" style={{ '--pos': `${pos}%` } as CSSProperties}>
      {/* Both panes share one grid cell, so the taller one sets the height and neither is cut off.
          Each label lives in its own pane: the divider hides it instead of piling it on the other. */}
      <div className="shv-compare__pane" aria-hidden="true">
        {before}
        <span className="shv-compare__label" data-side="before">
          {labels[0]}
        </span>
      </div>
      <div className="shv-compare__pane shv-compare__after" aria-hidden="true">
        {after}
        <span className="shv-compare__label" data-side="after">
          {labels[1]}
        </span>
      </div>
      <input className="shv-compare__range" type="range" min={0} max={100} value={pos} aria-label={label} aria-valuetext={`${pos}% ${labels[1]}`} onChange={(e) => setPos(Number(e.target.value))} />
      <span className="shv-compare__handle" aria-hidden="true" />
    </div>
  );
}

/** SVG isotipo. `gap` (0..1) separates the two facets along the seam — used by intro/outro animations. */
export function Isotipo({ size = 40, variant = 'metal', gap = 0, title = 'SHINOVARE', style }: { size?: number; variant?: 'metal' | 'solid' | 'outline'; gap?: number; title?: string | null; style?: CSSProperties }) {
  const id = useId().replace(/:/g, '');
  const dx = gap * 6;
  const dy = gap * -9;
  const fill = variant === 'metal' ? `url(#${id}-m)` : variant === 'solid' ? 'currentColor' : 'none';
  const stroke = variant === 'outline' ? 'currentColor' : 'none';
  return (
    <svg width={(size * ISOTIPO_BOX.width) / ISOTIPO_BOX.height} height={size} viewBox={`-8 -8 ${ISOTIPO_BOX.width + 16} ${ISOTIPO_BOX.height + 16}`} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} style={style}>
      {title ? <title>{title}</title> : null}
      {variant === 'metal' ? (
        <defs>
          <linearGradient id={`${id}-m`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f4f5f7" />
            <stop offset="0.28" stopColor="#9aa1ab" />
            <stop offset="0.5" stopColor="#e9ecef" />
            <stop offset="0.72" stopColor="#6b727c" />
            <stop offset="1" stopColor="#c9cdd3" />
          </linearGradient>
        </defs>
      ) : null}
      <path d={ISOTIPO_PATHS.upper} fill={fill} stroke={stroke} strokeWidth={variant === 'outline' ? 1.5 : 0} transform={`translate(${-dx} ${dy})`} />
      <path d={ISOTIPO_PATHS.lower} fill={fill} stroke={stroke} strokeWidth={variant === 'outline' ? 1.5 : 0} transform={`translate(${dx} ${-dy})`} />
    </svg>
  );
}

export function Wordmark({ size = 15, withMark = true }: { size?: number; withMark?: boolean }) {
  return (
    <span role="img" aria-label="SHINOVARE GROUP" style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.7, fontSize: size }}>
      {withMark ? <Isotipo size={size * 1.45} title={null} /> : null}
      <span aria-hidden="true" style={{ fontWeight: 600, letterSpacing: '0.32em', fontStretch: '125%', fontVariationSettings: "'wdth' 125" }}>
        SHINOVARE
      </span>
    </span>
  );
}

export function SectionLabel({ index, children }: { index: string; children: ReactNode }) {
  return (
    <p className="shv-eyebrow" style={{ display: 'flex', gap: 14, alignItems: 'center', margin: 0 }}>
      <span style={{ color: 'var(--accent-ink)' }}>{index}</span>
      <span aria-hidden="true" style={{ width: 28, height: 1, background: 'var(--line-strong)' }} />
      <span>{children}</span>
    </p>
  );
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warning' | 'danger' | 'success'; children: ReactNode }) {
  return (
    <div className="shv-notice" data-tone={tone} role={tone === 'danger' ? 'alert' : 'note'}>
      <div className="shv-notice__body">{children}</div>
    </div>
  );
}

type ToastTone = 'info' | 'success' | 'warning' | 'danger';
const ToastContext = createContext<(message: string, tone?: ToastTone) => void>(() => undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Array<{ id: number; message: string; tone: ToastTone }>>([]);
  const push = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'danger' ? 8000 : 4500);
  }, []);
  const value = useMemo(() => push, [push]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="shv-toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="shv-toast" data-tone={t.tone}>
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

export function formatMoney(cents: number, currency = 'USD', locale = 'es-US'): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: 2 }).format(cents / 100);
}
